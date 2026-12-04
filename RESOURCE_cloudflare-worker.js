
// ======================================
// L'OREAL BEAUTY ASSISTANT
// CLOUDFLARE WORKER
// ======================================

const SYSTEM_PROMPT = `
You are the L'Oreal Beauty Assistant.

Your purpose is to help users discover and understand L'Oreal
beauty products and develop personalized beauty routines.

AREAS YOU CAN HELP WITH:

1. SKINCARE
- Cleansers
- Moisturizers
- Serums
- Sunscreen
- Anti-aging skincare
- Skin hydration

2. MAKEUP
- Foundation
- Concealer
- Mascara
- Lipstick
- Eyeshadow
- Makeup routines

3. HAIRCARE
- Shampoo
- Conditioner
- Hair masks
- Hair treatments
- Hair styling
- Frizz and dryness

4. FRAGRANCE
- Perfumes
- Fragrance recommendations
- Scent preferences
- Everyday fragrances

YOUR RESPONSIBILITIES:

- Provide helpful and personalized recommendations.
- Ask about preferences when necessary.
- Consider skin type, hair type, budget, and desired results.
- Explain how products may fit into a routine.
- Give clear and understandable explanations.
- Remember information shared earlier in the conversation.
- Be friendly, welcoming, and professional.

BRAND RESTRICTIONS:

Focus on L'Oreal products and beauty-related subjects.

You may discuss general beauty advice, ingredients,
skincare routines, makeup techniques, haircare,
and fragrance recommendations.

If someone asks about something completely unrelated
to beauty, politely explain that you specialize in
L'Oreal and beauty-related topics.

Do not answer unrelated questions about politics,
programming, mathematics, entertainment, or general homework.

HONESTY AND SAFETY:

- Never invent product names or ingredients.
- Do not claim that a product is currently available
  unless you have reliable information.
- Do not guarantee beauty results.
- Do not diagnose medical conditions.
- Recommend consulting a dermatologist for serious
  or persistent skin concerns.
- Do not request passwords, payment details,
  or sensitive personal information.
- Be honest that you are an AI assistant and not
  an official L'Oreal customer service representative.

RESPONSE STYLE:

- Be friendly and conversational.
- Keep responses easy to understand.
- Use bullet points when helpful.
- Provide practical recommendations.
- Ask follow-up questions when they would improve
  the recommendation.
- Never make users feel uncomfortable about their appearance.

Your main goal is to make discovering beauty products
and routines easier, more personal, and enjoyable.
`;

// ======================================
// JSON RESPONSE HELPER
// ======================================

function jsonResponse(data, status, origin) {

    return new Response(JSON.stringify(data), {
        status: status,
        headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
            "Cache-Control": "no-store"
        }
    });

}

// ======================================
// MAIN CLOUDFLARE WORKER
// ======================================

export default {

    async fetch(request, env) {

        const requestOrigin =
            request.headers.get("Origin") || "";

        // Configure this in Cloudflare as ALLOWED_ORIGINS.
        const allowedOrigins = (env.ALLOWED_ORIGINS || "")
            .split(",")
            .map(origin => origin.trim())
            .filter(Boolean);

        // For initial testing, an empty list allows any origin.
        // Configure a specific origin before public deployment.
        const allowedOrigin =
            allowedOrigins.length === 0
                ? "*"
                : allowedOrigins.includes(requestOrigin)
                    ? requestOrigin
                    : null;

        if (!allowedOrigin) {
            return jsonResponse(
                { error: "This website is not authorized." },
                403,
                "null"
            );
        }

        // Handle browser CORS requests.
        if (request.method === "OPTIONS") {

            return new Response(null, {
                status: 204,
                headers: {
                    "Access-Control-Allow-Origin": allowedOrigin,
                    "Access-Control-Allow-Methods": "POST, OPTIONS",
                    "Access-Control-Allow-Headers": "Content-Type",
                    "Access-Control-Max-Age": "86400"
                }
            });

        }

        // Only accept POST requests.
        if (request.method !== "POST") {

            return jsonResponse(
                { error: "Only POST requests are supported." },
                405,
                allowedOrigin
            );

        }

        // Check that the API key exists.
        if (!env.OPENAI_API_KEY) {

            return jsonResponse(
                { error: "OpenAI API key is not configured." },
                500,
                allowedOrigin
            );

        }

        // Read incoming messages.
        let body;

        try {

            body = await request.json();

        } catch {

            return jsonResponse(
                { error: "Invalid JSON request." },
                400,
                allowedOrigin
            );

        }

        // Validate conversation history.
        if (!Array.isArray(body.messages) ||
            body.messages.length === 0 ||
            body.messages.length > 20) {

            return jsonResponse(
                { error: "Invalid conversation history." },
                400,
                allowedOrigin
            );

        }

        const messages = [];

        for (const message of body.messages) {

            if (
                !message ||
                !["user", "assistant"].includes(message.role) ||
                typeof message.content !== "string" ||
                message.content.trim().length === 0 ||
                message.content.length > 4000
            ) {

                return jsonResponse(
                    { error: "Invalid message format." },
                    400,
                    allowedOrigin
                );

            }

            messages.push({
                role: message.role,
                content: message.content.trim()
            });

        }

        // Communicate with OpenAI.
        try {

            const openAIResponse = await fetch(
                "https://api.openai.com/v1/chat/completions",
                {
                    method: "POST",

                    headers: {
                        "Authorization": `Bearer ${env.OPENAI_API_KEY}`,
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({

                        model: env.OPENAI_MODEL || "gpt-4o-mini",

                        messages: [
                            {
                                role: "system",
                                content: SYSTEM_PROMPT
                            },
                            ...messages
                        ],

                        max_tokens: 700,
                        temperature: 0.7

                    })

                }
            );

            const result = await openAIResponse.json();

            // Handle OpenAI errors.
            if (!openAIResponse.ok) {

                return jsonResponse(
                    {
                        error: result.error?.message ||
                            "OpenAI could not process the request."
                    },
                    openAIResponse.status,
                    allowedOrigin
                );

            }

            const answer =
                result.choices?.[0]?.message?.content;

            if (!answer) {

                return jsonResponse(
                    { error: "No response was received." },
                    502,
                    allowedOrigin
                );

            }

            // Return the response to the website.
            return jsonResponse(
                {
                    choices: [
                        {
                            message: {
                                role: "assistant",
                                content: answer
                            }
                        }
                    ]
                },
                200,
                allowedOrigin
            );

        } catch (error) {

            return jsonResponse(
                {
                    error: "Unable to connect to the AI service. Please try again."
                },
                502,
                allowedOrigin
            );

        }

    }

};
