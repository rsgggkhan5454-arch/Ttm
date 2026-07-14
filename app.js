// ====== ELEMENT REFERENCES ======
const micBtn = document.getElementById("micBtn");
const statusEl = document.getElementById("status");
const conversationEl = document.getElementById("conversation");
const fileInput = document.getElementById("fileInput");
const uploadBtn = document.getElementById("uploadBtn");

// Keep a running history so Claude has context across turns
let history = [];

// ====== 1. HEARING: Speech Recognition ======
// This is a browser built-in — no library needed, no cost.
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isListening = false;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.interimResults = false; // only final transcript
  recognition.continuous = false;      // stop automatically after a pause

  recognition.onstart = () => {
    isListening = true;
    micBtn.classList.add("listening");
    setStatus("Listening...");
  };

  recognition.onend = () => {
    isListening = false;
    micBtn.classList.remove("listening");
  };

  recognition.onerror = (e) => {
    setStatus("Mic error: " + e.error);
    isListening = false;
    micBtn.classList.remove("listening");
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    handleUserInput(transcript);
  };
} else {
  setStatus("Speech recognition not supported in this browser");
}

micBtn.addEventListener("click", () => {
  if (!recognition) return;
  if (isListening) {
    recognition.stop();
  } else {
    recognition.start();
  }
});

// ====== 2. TALKING: Speech Synthesis ======
function speak(text) {
  // Cancel anything currently being spoken first
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.onstart = () => setStatus("Speaking...");
  utterance.onend = () => setStatus("Ready");
  window.speechSynthesis.speak(utterance);
}

// ====== 3. THINKING: Call Claude via our Netlify function ======
async function askClaude(message) {
  setStatus("Thinking...");
  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history }),
    });
    const data = await res.json();
    return data.reply || "Something went wrong.";
  } catch (err) {
    return "I couldn't reach the server. Check your connection.";
  }
}

// ====== 4. ORCHESTRATION: tie hearing -> thinking -> talking together ======
async function handleUserInput(text) {
  addMessage(text, "user");
  history.push({ role: "user", content: text });

  // Check for file-related voice commands before hitting the API
  if (/^upload/i.test(text)) {
    fileInput.click();
    setStatus("Ready");
    return;
  }

  const reply = await askClaude(text);
  history.push({ role: "assistant", content: reply });

  addMessage(reply, "assistant");
  speak(reply);
}

// ====== 5. CONVERSATION UI ======
function addMessage(text, who) {
  const div = document.createElement("div");
  div.className = `msg ${who}`;
  div.textContent = text;
  conversationEl.appendChild(div);
  conversationEl.scrollTop = conversationEl.scrollHeight;
}

function setStatus(text) {
  statusEl.textContent = text;
}

// ====== 6. FILE UPLOAD ======
uploadBtn.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", () => {
  const file = fileInput.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    addMessage(`Uploaded: ${file.name}`, "user");
    // reader.result now holds the file contents (text or base64 depending on read method)
    // You can send this to Claude as document/image content blocks if needed
    setStatus("File loaded: " + file.name);
  };

  if (file.type.startsWith("image/") || file.type === "application/pdf") {
    reader.readAsDataURL(file); // base64, needed for Claude's image/document blocks
  } else {
    reader.readAsText(file);
  }
});

// ====== 7. FILE DOWNLOAD (example helper you can call from anywhere) ======
function downloadFile(filename, content, mimeType = "text/plain") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ====== 8. REGISTER SERVICE WORKER (for installability + offline shell) ======
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(console.error);
  });
}
