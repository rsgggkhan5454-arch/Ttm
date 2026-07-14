// netlify/functions/ask.js
//
// This runs on Netlify's server, NOT in the browser.
// The API key lives here (as an environment variable), so it's never exposed.

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const { message, history } = JSON.parse(event.body);

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        system:
          "You are Jarvis, a concise, helpful voice assistant. Keep replies short and conversational since they will be read aloud.",
        messages: [...(history || []), { role: "user", content: message }],
      }),
    });

    const data = await response.json();
    const reply = data?.content?.[0]?.text || "Sorry, I didn't catch that.";

    return {
      statusCode: 200,
      body: JSON.stringify({ reply }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
