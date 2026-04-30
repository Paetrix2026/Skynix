import os
import requests
import firebase_admin
from firebase_admin import credentials, firestore
import json

# Initialize Firebase
print("Initializing Firebase...")
os.environ["GRPC_DNS_RESOLVER"] = "native"
os.environ["GRPC_VERBOSITY"] = "DEBUG"
cred = credentials.Certificate('firebase-key.json')
if not firebase_admin._apps:
    firebase_admin.initialize_app(cred)
db = firestore.client()

# Add demo medicines to a known pharmacy name
pharmacy_name = "Nabha Central Pharmacy" # Hardcode a nice name

print("Injecting into Firestore...")
medicines = ["Augmentin", "Omeprazole", "Paracetamol", "Amoxicillin"]

for med in medicines:
    db.collection("inventory").add({
        "pharmacy_name": pharmacy_name,
        "medicine_name": med,
        "in_stock": True
    })
    print(f"Injected {med} for {pharmacy_name}!")

print("Done!")
