export const runtime = "nodejs";

export async function POST(request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json({ error: "Gemini API key is not configured. Add GEMINI_API_KEY in Vercel Project Settings → Environment Variables." }, { status: 500 });
    }

    const body = await request.json();
    const mode = body.mode === "image" ? "image" : "chat";

    if (mode === "image") {
      const prompt = String(body.prompt || "").trim().slice(0, 4000);
      if (!prompt) return Response.json({ error: "Describe the image you want to create." }, { status: 400 });

      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: "Generate an image based on this description. Return an actual image, not only a written description. Image description: " + prompt }] }],
            generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
          })
        }
      );

      const data = await response.json();
      if (!response.ok) {
        return Response.json({ error: data?.error?.message || "Gemini could not generate the image." }, { status: response.status });
      }
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const imagePart = parts.find((part) => part.inlineData?.data);
      const reply = parts.map((part) => part.text || "").filter(Boolean).join("\n").trim();
      if (!imagePart) return Response.json({ error: reply || "Gemini did not return an image. Please try a different prompt." }, { status: 502 });
      return Response.json({ reply: reply || "Your image is ready.", image: { mimeType: imagePart.inlineData.mimeType || "image/png", data: imagePart.inlineData.data } });
    }

    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (!messages.length) return Response.json({ error: "Please enter a message." }, { status: 400 });
    const contents = messages.slice(-30).map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: String(message.content || "").slice(0, 12000) }]
    }));

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({ contents, generationConfig: { temperature: 0.7, maxOutputTokens: 2048 } })
      }
    );
    const data = await response.json();
    if (!response.ok) return Response.json({ error: data?.error?.message || "Gemini could not complete the request." }, { status: response.status });
    const reply = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
    if (!reply) return Response.json({ error: "Nova AI did not receive a text response. Please try again." }, { status: 502 });
    return Response.json({ reply });
  } catch (error) {
    return Response.json({ error: "The server could not process your request. Please try again." }, { status: 500 });
  }
}
