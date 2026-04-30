# FRONTEND-BACKEND CONTRACT

This document outlines the strict API and Database contract between the Next.js Frontend and the Python FastAPI / Firebase Backend. It defines the exact endpoints, payloads, responses, and database schemas expected by the UI.

## 1. Expected FastAPI Endpoints

### A. Audio Voice Note Triage
**Endpoint:** `POST /api/triage/audio`
**Description:** Receives the offline-captured or live voice note from the citizen, runs it through Groq Whisper for translation, and Groq Llama-3 for generating a structured Medical Risk Card.

**Request Payload:**
- **Content-Type:** `multipart/form-data`
- **Body:**
  - `audioBlob`: A file object containing the voice recording (MIME type: `audio/webm`).

**Expected Response:**
The frontend expects a structured JSON response so it can verify the process or update local states (if not relying entirely on Firebase real-time sync).

```json
{
  "status": "success",
  "data": {
    "patient_summary": "62-year-old male with chest tightness...",
    "suspected_risk_level": "HIGH",
    "symptoms": ["Chest pain", "Sweating", "Dizziness"]
  }
}
```

### B. WebRTC Signaling (Optional / Future)
**Endpoint:** `POST /api/signaling` or `WebSocket /ws/signaling`
**Description:** The video consult interface requires WebRTC signaling. While this may be handled via Firebase Realtime Database or WebSockets, if handled via FastAPI, the frontend will need routes to exchange SDP offers/answers and ICE candidates.

---

## 2. Database Read Requirements (Firebase Collections)

The ASHA Dashboard (`/asha/dashboard`) reads directly from Firebase collections. To ensure the UI does not break, the Python backend (when writing to Firebase) must adhere to the exact field names and data types listed below.

### A. Collection: `patients` (or `triage_queue`)
Each document in this collection represents a triaged patient card on the dashboard.

**Expected Fields & Data Types:**
- `patient_summary` **(String)**: A brief, English-translated summary of the patient's condition.
- `suspected_risk_level` **(String)**: The triage severity. **Must be strictly one of:** `"HIGH"`, `"MEDIUM"`, or `"LOW"`.
- `symptoms` **(Array of Strings)**: A list of symptoms extracted by the AI (e.g., `["Dry cough", "Sore throat", "Weakness"]`).

### B. Collection: `pharmacy_inventory`
Each document represents a local pharmacy and its current stock of essential medicines.

**Expected Fields & Data Types:**
- `name` **(String)**: The name of the pharmacy (e.g., "City Care Pharmacy").
- `stock_paracetamol` **(Boolean)**: `true` if in stock, `false` if out of stock.
- `stock_amoxicillin` **(Boolean)**: `true` if in stock, `false` if out of stock.

*(Note: If additional medicines are added in the future, they should follow the `stock_<medicine_name>` naming convention with a boolean value, and the frontend will need to be updated to map them).*
