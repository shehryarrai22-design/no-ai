export const runtime = "nodejs";

export async function POST(request) {
  try {
    const body = await request.json();
    const mode = body.mode === "image" ? "image" : "chat";

    if (mode === "image") {
      const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
      const apiToken = process.env.CLOUDFLARE_API_TOKEN;
      if (!accountId || !apiToken) {
        return Response.json({ error: "Cloudflare is not configured. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Vercel Environment Variables." }, { status: 500 });
      }

      const prompt = String(body.prompt || "").trim().slice(0, 2048);
      if (!prompt) return Response.json({ error: "Describe the image you want to create." }, { status: 400 });

      const response = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${apiToken}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ prompt, steps: 4 })
        }
      );

      const data = await response.json();
      const imageData = data?.result?.image;
      if (!response.ok || !imageData) {
        const cloudflareError = data?.errors?.map((item) => item.message).filter(Boolean).join("; ");
        return Response.json(
          { error: cloudflareError || data?.message || "Cloudflare could not generate the image. Check your Workers AI token and daily allowance." },
          { status: response.ok ? 502 : response.status }
        );
      }

      return Response.json({
        reply: "Your image is ready.",
        image: { mimeType: "image/jpeg", data: imageData }
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json({ error: "Gemini API key is not configured. Add GEMINI_API_KEY in Vercel Project Settings → Environment Variables." }, { status: 500 });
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
