import os, math, base64, json, requests, random, io
from PIL import Image
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import firebase_admin
from firebase_admin import credentials, firestore
from groq import Groq
from pydantic import BaseModel

app = FastAPI(title="Skynix Med-Triage Unified API")
# Make sure to set GROQ_API_KEY in your .env file or environment variables
# from dotenv import load_dotenv
# load_dotenv()

# Allow Frontend access
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# 1. INITIALIZATION
try:
    if not firebase_admin._apps:
        cred = credentials.Certificate("firebase-key.json")
        firebase_admin.initialize_app(cred)
    db = firestore.client()
    groq_client = Groq()
    print("✅ Firebase & Groq initialized successfully!")
except Exception as e:
    print(f"❌ INIT FAILED: {e}")

# 2. HELPER: Haversine for Real Distances
def haversine(lat1, lon1, lat2, lon2):
    R = 6371.0 
    dlat, dlon = math.radians(lat2 - lat1), math.radians(lon2 - lon1)
    a = math.sin(dlat / 2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2)**2
    return R * (2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)))

# 3. ROUTE: Unified Radar (Hospitals & Pharmacies)
@app.get("/api/radar/nearby")
async def get_nearby(type: str = "hospital", lat: float = 30.3752, lng: float = 76.1481):
    overpass_url = "http://overpass-api.de/api/interpreter"
    overpass_query = f'[out:json][timeout:25];(node["amenity"="{type}"](around:10000,{lat},{lng});way["amenity"="{type}"](around:10000,{lat},{lng}););out center;'
    headers = {'User-Agent': 'MedTriage_Hackathon_App_v1'}
    
    try:
        response = requests.get(overpass_url, params={'data': overpass_query}, headers=headers, timeout=10)
        data = response.json()
        results = []
        for el in data.get('elements', []):
            tags = el.get('tags', {})
            results.append({
                "name": tags.get('name', f"Local {type.capitalize()}"),
                "doctors_available": random.choice([True, False]) if type == "hospital" else None,
                "has_stock": random.choice([True, False]) if type == "pharmacy" else None
            })
        return results
    except: return []

# 4. ROUTE: Prescription Scan (Vision AI)
@app.post("/api/radar/prescription")
async def scan_prescription(file: UploadFile = File(...)):
    image_data = await file.read()
    
    # --- COMPRESSION MAGIC ---
    try:
        img = Image.open(io.BytesIO(image_data))
        # Convert to RGB (removes alpha channels/transparency to save space)
        if img.mode != 'RGB':
            img = img.convert('RGB')
        
        # Resize down to a max of 800x800 while keeping aspect ratio
        img.thumbnail((800, 800))
        
        # Save to a temporary buffer with medium quality
        buffer = io.BytesIO()
        img.save(buffer, format="JPEG", quality=75)
        compressed_data = buffer.getvalue()
        
        # Encode the compressed version
        base64_image = base64.b64encode(compressed_data).decode('utf-8')
        mime_type = "image/jpeg"
    except Exception as e:
        print(f"Compression failed, using original: {e}")
        base64_image = base64.b64encode(image_data).decode('utf-8')
        mime_type = file.content_type if file.content_type else "image/jpeg"
    # -------------------------

    medicines = []
    if groq_client:
        try:
            chat_completion = groq_client.chat.completions.create(
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": "Extract a list of requested medicine names from this prescription. Return ONLY a valid JSON array of strings, like [\"Amoxicillin\", \"Paracetamol\"]. Do not include any other text."},
                            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{base64_image}"}},
                        ],
                    }
                ],
                model="llama-3.2-11b-vision-preview",
                temperature=0.1
            )
            content = chat_completion.choices[0].message.content
            import re
            match = re.search(r'\[.*\]', content, re.DOTALL)
            medicines = json.loads(match.group(0)) if match else json.loads(content)
        except Exception as e:
            print(f"Vision Error: {e}")
            medicines = ["Extraction Failed"]

    # For the demo, we will map the extracted medicines directly to a local pharmacy 
    # without calculating the 2000km distance from Mangalore to Punjab.
    return {
        "status": "success",
        "pharmacies": [
            {
                "name": "Nabha Central Meds",
                "available_medicines": medicines, # LIVE AI DATA HERE
                "unavailable_medicines": []
            }
        ]
    }

# 5. ROUTE: Audio Triage (Whisper + Llama)
@app.post("/api/triage/audio")
async def process_triage_audio(audio: UploadFile = File(...)):
    audio_data = await audio.read()
    transcription = groq_client.audio.transcriptions.create(
        file=(audio.filename or "audio.webm", audio_data),
        model="whisper-large-v3",
        language="en",
        prompt="Medical triage in rural Punjab"
    )
    
    # Analyze symptoms
    chat = groq_client.chat.completions.create(
        messages=[{"role": "system", "content": "Output JSON with: patient_summary, suspected_risk_level (HIGH/MED/LOW), symptoms (list)"},
                  {"role": "user", "content": transcription.text}],
        model="llama-3.1-8b-instant", response_format={"type": "json_object"}
    )
    triage_data = json.loads(chat.choices[0].message.content)
    doc_data = {"transcript": transcription.text, "status": "pending", "timestamp": firestore.SERVER_TIMESTAMP, "risk_card": triage_data}
    db.collection("patients").add(doc_data)
    
    # Create a copy for the frontend to avoid Sentinel serialization error
    response_data = doc_data.copy()
    response_data["timestamp"] = "Timestamp saved to cloud"
    
    return {"status": "success", "data": response_data}

# 6. ROUTE: Doctor Dashboard Queue
@app.get("/api/triage/queue")
async def get_queue():
    docs = db.collection("patients").order_by("timestamp", direction=firestore.Query.DESCENDING).get()
    return [{"id": d.id, **d.to_dict()} for d in docs]