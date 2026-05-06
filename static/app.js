const recordBtn = document.getElementById('record-btn');
const finishBtn = document.getElementById('finish-btn');
const chatLog = document.getElementById('chat-log');
const statusIndicator = document.getElementById('status-indicator');
const briefContent = document.getElementById('brief-content');
const briefStatus = document.getElementById('brief-status');

// State
let isRecording = false;
let isSessionActive = false;
let chatHistory = [];
let recognition;
let currentSynth = null;

// Initialize Web Speech APIs
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

if (!SpeechRecognition) {
    statusIndicator.innerHTML = '<span style="color:#ef4444">Error: Web Speech API is not supported in this browser. Please use Chrome or Edge.</span>';
    recordBtn.disabled = true;
} else {
    recognition = new SpeechRecognition();
    recognition.continuous = false; // We process per utterance
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
        isRecording = true;
        updateUIState();
    };

    recognition.onresult = async (event) => {
        const transcript = event.results[0][0].transcript;
        addMessage(transcript, 'user');
        
        // Stop recording when we get a final result to send it off
        recognition.stop();
        
        // Send to backend
        await processTurn(transcript);
    };

    recognition.onerror = (event) => {
        console.error("Speech recognition error", event.error);
        isRecording = false;
        
        if (event.error === 'no-speech') {
             // Restart listening if we still want to record but user didn't speak
             if(isSessionActive) {
                // recognition.start(); // Let user click button manually instead of loop to prevent spam
             }
        }
        updateUIState();
    };

    recognition.onend = () => {
        isRecording = false;
        updateUIState();
    };
}

function updateUIState() {
    if (isRecording) {
        recordBtn.querySelector('span').textContent = "Listening...";
        statusIndicator.innerHTML = '<span class="recording-pulse"></span> Mic Active';
        recordBtn.classList.add('recording');
    } else {
        recordBtn.querySelector('span').textContent = isSessionActive ? "Push to Speak" : "Start Session";
        statusIndicator.innerHTML = isSessionActive ? 'Waiting for your input...' : 'Session idle';
        recordBtn.classList.remove('recording');
    }
}

function addMessage(text, role) {
    const div = document.createElement('div');
    div.className = `message ${role}-message`;
    div.textContent = text;
    chatLog.appendChild(div);
    chatLog.scrollTop = chatLog.scrollHeight;
}

async function startSession() {
    // Initial call to let the agent start the conversation
    chatHistory = [];
    isSessionActive = true;
    chatLog.innerHTML = '';
    
    finishBtn.disabled = false;
    statusIndicator.textContent = "Agent is thinking...";
    
    // Process an empty turn to get the greeting
    await processTurn("");
}

async function processTurn(userText) {
    if(!isSessionActive) return;
    
    // Stop any current agent speech
    if (currentSynth) {
        window.speechSynthesis.cancel();
    }
    
    statusIndicator.innerHTML = 'Agent is thinking...';
    recordBtn.disabled = true;

    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: userText, history: chatHistory })
        });
        
        const data = await response.json();
        
        if (data.error) throw new Error(data.error);

        // Record history
        if (userText) chatHistory.push({ role: 'user', content: userText });
        chatHistory.push({ role: 'model', content: data.response });

        addMessage(data.response, 'model');
        
        // Speak response
        speak(data.response);
        
    } catch (e) {
        console.error(e);
        statusIndicator.innerHTML = `<span style="color:#ef4444">Error connecting to server. Is it running?</span>`;
    } finally {
        recordBtn.disabled = false;
    }
}

function speak(text) {
    if (!window.speechSynthesis) return;
    
    const utterance = new SpeechSynthesisUtterance(text);
    currentSynth = utterance;
    
    utterance.onstart = () => {
        statusIndicator.innerHTML = 'Agent is speaking...';
        recordBtn.disabled = true; // prevent overlap
    };
    
    utterance.onend = () => {
        statusIndicator.innerHTML = 'Waiting for your response...';
        recordBtn.disabled = false;
        currentSynth = null;
    };
    
    window.speechSynthesis.speak(utterance);
}

async function finishSession() {
    isSessionActive = false;
    isRecording = false;
    
    if (recognition) recognition.stop();
    if (currentSynth) window.speechSynthesis.cancel();
    
    updateUIState();
    recordBtn.disabled = true;
    finishBtn.disabled = true;
    
    briefStatus.textContent = "Generating...";
    briefStatus.style.background = "rgba(234, 179, 8, 0.2)";
    briefStatus.style.color = "#fef08a";
    
    briefContent.innerHTML = '<div class="empty-state">Analyzing conversation and generating clinical brief...</div>';
    
    try {
        const response = await fetch('/api/generate_brief', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ history: chatHistory })
        });
        
        const data = await response.json();
        if (data.error) throw new Error(data.error);
        
        // Render Markdown
        briefContent.innerHTML = marked.parse(data.brief);
        
        briefStatus.textContent = "Completed";
        briefStatus.style.background = "rgba(34, 197, 94, 0.2)";
        briefStatus.style.color = "#86efac";
        
    } catch (e) {
        console.error(e);
        briefContent.innerHTML = `<div class="empty-state" style="color:#ef4444">Failed to generate brief: ${e.message}</div>`;
        briefStatus.textContent = "Error";
    }
}

// Event Listeners
recordBtn.addEventListener('click', () => {
    if (!isSessionActive) {
        startSession();
    } else {
        if (!isRecording) {
            recognition.start();
        } else {
            recognition.stop();
        }
    }
});

finishBtn.addEventListener('click', finishSession);
