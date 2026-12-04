
// ======================================
// L'OREAL BEAUTY ASSISTANT
// ======================================

// Replace this with your actual Cloudflare Worker URL.
const WORKER_URL = "https://YOUR-WORKER-NAME.YOUR-SUBDOMAIN.workers.dev";

// Store conversation history.
let conversationHistory = [];

// Get HTML elements.
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const chatWindow = document.getElementById("chatWindow");
const sendButton = document.getElementById("sendButton");
const chatStatus = document.getElementById("chatStatus");
const latestQuestion = document.getElementById("latestQuestion");
const clearChat = document.getElementById("clearChat");

// ======================================
// DISPLAY CHAT MESSAGES
// ======================================

function displayMessage(role, content) {

    const messageRow = document.createElement("div");

    messageRow.className =
        role === "user"
            ? "message user-message"
            : "message assistant-message";

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = role === "user" ? "Y" : "L";

    const messageContent = document.createElement("div");
    messageContent.className = "message-content";

    const sender = document.createElement("span");
    sender.className = "sender";
    sender.textContent =
        role === "user" ? "YOU" : "BEAUTY ASSISTANT";

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = content;

    messageContent.appendChild(sender);
    messageContent.appendChild(bubble);

    messageRow.appendChild(avatar);
    messageRow.appendChild(messageContent);

    chatWindow.appendChild(messageRow);

    // Automatically scroll to the newest message.
    chatWindow.scrollTop = chatWindow.scrollHeight;
}

// ======================================
// SEND MESSAGE TO CLOUDFLARE
// ======================================

async function sendMessage(message) {

    if (!WORKER_URL.startsWith("https://") ||
        WORKER_URL.includes("YOUR-WORKER-NAME")) {

        throw new Error(
            "Please configure your Cloudflare Worker URL in script.js."
        );
    }

    const response = await fetch(WORKER_URL, {
        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify({
            messages: [
                ...conversationHistory,
                {
                    role: "user",
                    content: message
                }
            ]
        })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.error || "Something went wrong. Please try again."
        );
    }

    const answer = data.choices?.[0]?.message?.content;

    if (!answer) {
        throw new Error("The assistant returned an empty response.");
    }

    return answer;
}

// ======================================
// HANDLE USER QUESTIONS
// ======================================

async function handleUserMessage(message) {

    if (!message.trim()) return;

    // Display user's latest question.
    latestQuestion.textContent = message;

    // Display user's message.
    displayMessage("user", message);

    // Clear the input field.
    userInput.value = "";

    // Disable the button while waiting.
    sendButton.disabled = true;
    chatStatus.textContent = "Your beauty assistant is thinking...";

    try {

        // Request an AI response.
        const answer = await sendMessage(message);

        // Save both messages to conversation history.
        conversationHistory.push({
            role: "user",
            content: message
        });

        conversationHistory.push({
            role: "assistant",
            content: answer
        });

        // Keep the latest 20 messages for context.
        conversationHistory = conversationHistory.slice(-20);

        // Display AI response.
        displayMessage("assistant", answer);

        chatStatus.textContent = "";

    } catch (error) {

        console.error("Chatbot error:", error);

        displayMessage(
            "assistant",
            "I'm sorry, but I couldn't connect right now. " +
            error.message +
            " Please check your connection and try again."
        );

        chatStatus.textContent = "Unable to complete your request.";

    } finally {

        sendButton.disabled = false;
        userInput.focus();

    }
}

// ======================================
// SUBMIT CHAT FORM
// ======================================

chatForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const message = userInput.value.trim();

    if (!message) return;

    await handleUserMessage(message);

});

// ======================================
// SUGGESTED PROMPT BUTTONS
// ======================================

const promptButtons = document.querySelectorAll(".prompt-button");

promptButtons.forEach(function(button) {

    button.addEventListener("click", function() {

        const prompt = button.dataset.prompt;

        if (prompt && !sendButton.disabled) {
            handleUserMessage(prompt);
        }

    });

});

// ======================================
// START A NEW CONVERSATION
// ======================================

clearChat.addEventListener("click", function() {

    // Reset conversation history.
    conversationHistory = [];

    // Reset latest question.
    latestQuestion.textContent =
        "Your question will appear here.";

    // Remove previous messages.
    chatWindow.innerHTML = "";

    // Restore welcome message.
    displayMessage(
        "assistant",
        "Hello! Welcome back to your L'Oréal Beauty Assistant. " +
        "What would you like to explore today?"
    );

    chatStatus.textContent = "";

    userInput.value = "";
    userInput.focus();

});
