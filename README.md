# Clinical Voice Agent

A local voice-based AI agent that conducts a pre-visit clinical intake with a simulated patient. It leverages the browser's native Web Speech API for zero-latency speech recognition (STT) and synthesis (TTS), interacting with a FastAPI backend equipped with Google's Gemini Flash Large Language Model to drive the logic and extraction.

## Features
- **Real-time Voice Conversation:** Talk to the AI naturally.
- **Clinical Prompts:** Driven to ask one question at a time to determine your Chief Complaint, History of Present Illness, and Review of Systems.
- **Automatic Brief Generation:** Generates a structured Markdown clinical brief once the intake session concludes.
- **Modern UI:** Glassmorphism UI with gradient styling.

## Prerequisites
- Python 3.9+
- A Google Gemini API Key (`genai` package)
- Google Chrome or Microsoft Edge (Required for `webkitSpeechRecognition` API)

## Setup Instructions

1. **Configure Environment Variables**
   Open the `.env` file in the root directory and add your Gemini API Key:
   ```env
   GEMINI_API_KEY=your_actual_api_key_here
   ```

2. **Install Dependencies**
   Install the necessary Python packages using pip:
   ```bash
   pip install -r requirements.txt
   ```

3. **Run the Application**
   Start the FastAPI server via Uvicorn:
   ```bash
   python -m uvicorn main:app --reload
   ```

4. **Open the Application**
   Open your browser (Chrome or Edge recommended) and navigate to:
   ```
   http://localhost:8000
   ```

5. **Using the App**
   - Click **Start Session**. The assistant will greet you and speak aloud.
   - Click **Push to Speak** (or grant microphone permission if prompted) to reply. Speak clearly into your microphone.
   - Wait for the Agent to process and respond.
   - When finished, click **Finish Intake**. A structured summary will be generated on the right panel.
