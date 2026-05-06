import os
from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from google import genai
from google.genai import types
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="Clinical Intake Voice Agent")

# Enable CORS for local testing
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Gemini Client
client = genai.Client()

# Core System Prompt
SYSTEM_PROMPT = """You are a highly capable AI assistant designed to conduct a pre-visit clinical intake with a simulated patient. 
Your goal is to gather a comprehensive chief complaint (CC), history of present illness (HPI), and review of systems (ROS). 
You must ask one question at a time. Be empathetic, professional, and concise.
Start the conversation by greeting the patient, and asking for their chief complaint.
Once you feel you have gathered enough information to generate a clinical brief (CC, HPI, ROS), let the patient know they are done. Don't generate the brief in the chat, just acknowledge completion.
Keep your responses relatively brief as they will be spoken aloud to the patient."""

class ChatRequest(BaseModel):
    message: str
    history: list[dict] # Format: [{"role": "user", "content": "hello"}, {"role": "model", "content": "hi"}]

class BriefRequest(BaseModel):
    history: list[dict]

@app.post("/api/chat")
async def chat_endpoint(req: ChatRequest):
    try:
        messages = [
            types.Content(role="user", parts=[types.Part.from_text(text=SYSTEM_PROMPT)])
        ]
        
        # Add history
        for msg in req.history:
            role = "user" if msg["role"] == "user" else "model"
            messages.append(types.Content(role=role, parts=[types.Part.from_text(text=msg["content"])]))
            
        # Add current message
        if req.message:
            messages.append(types.Content(role="user", parts=[types.Part.from_text(text=req.message)]))
            
        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=messages,
        )
        
        return JSONResponse(content={"response": response.text})
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})

@app.post("/api/generate_brief")
async def generate_brief(req: BriefRequest):
    try:
        # Construct transcript from history
        transcript = "\n".join([f"{msg['role'].capitalize()}: {msg['content']}" for msg in req.history])
        
        prompt = f"""Review the following clinical intake log and generate a structured clinical brief. 
The Output MUST strictly separate Chief Complaint (CC), History of Present Illness (HPI), and Review of Systems (ROS).
Return the result in Markdown format.

Intake Log:
{transcript}
"""
        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=prompt,
        )
        return JSONResponse(content={"brief": response.text})
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})

# Serve static files for the frontend
app.mount("/", StaticFiles(directory="static", html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
