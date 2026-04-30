import os
import firebase_admin
from firebase_admin import credentials, firestore

# 🔥 CRITICAL FIX: Bypass IPv6/gRPC Firewall Blackholes 🔥
os.environ["GRPC_DNS_RESOLVER"] = "native"
os.environ["GRPC_VERBOSITY"] = "DEBUG"

print("Initializing local file...")
try:
    cred = credentials.Certificate('firebase-key.json')

    # Check if app is already initialized to prevent crashes
    if not firebase_admin._apps:
        firebase_admin.initialize_app(cred)
        
    db = firestore.client()
    print("✅ Local Initialization Successful.")
    
except Exception as e:
    print(f"❌ LOCAL INIT FAILED: {e}")
    exit()

print("Attempting Google Cloud Network Handshake (Waiting for response...)")
try:
    # This actually forces a network request to Google Cloud
    docs = db.collection("patients").limit(1).get()
    
    print("\n=======================================================")
    print("✅ NETWORK SUCCESS! Google accepted the key and clock time.")
    print("🚀 THE BACKEND IS OFFICIALLY CONNECTED TO FIRESTORE!")
    print("=======================================================\n")
    
except Exception as e:
    print(f"\n❌ NETWORK FAILED: {e}")