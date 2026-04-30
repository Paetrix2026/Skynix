# Project: Med-Triage
# Tech Stack: Next.js (App Router, Tailwind CSS), Python FastAPI, Firebase, Groq (Whisper + Llama-3), Twilio.
# Core Concept: A rural health app for ASHA workers. 
# Key Feature: "Graceful Degradation." If internet latency is < 200ms, use live WebRTC Video. If latency is > 200ms or offline, switch to an Audio Voice Note interface that caches offline and syncs to Firebase when online. 
# AI Architecture: Audio voice notes are sent to a FastAPI backend -> Groq Whisper translates to English -> Groq Llama-3 converts text to a structured JSON Medical Risk Card.