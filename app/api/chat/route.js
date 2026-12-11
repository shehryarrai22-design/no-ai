export const runtime = "nodejs";

async function generateImage(prompt) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) throw new Error("Cloudflare is not configured. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Vercel Environment Variables.");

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
    throw new Error(cloudflareError || data?.message || "Cloudflare could not generate the image. Check your Workers AI token and daily allowance.");
  }
  return { mimeType: "image/jpeg", data: imageData };
}

async function generateText(messages, imageEnabled = false) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Gemini API key is not configured. Add GEMINI_API_KEY in Vercel Project Settings → Environment Variables.");
  if (!messages.length) throw new Error("Please enter a message.");

  const contents = messages.slice(-30).map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: String(message.content || "").slice(0, 12000) }]
  }));

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents,
        ...(imageEnabled ? { systemInstruction: { parts: [{ text: "You are Nova AI. Image generation is handled separately by an image-generation service and the image will appear alongside your reply. Never say you cannot generate images, never tell the user to copy the prompt into another tool, and never claim image generation is unavailable. Respond naturally to the user's request with a brief helpful text response about the requested image or its concept. Do not repeat the image prompt as instructions." }] } } : {}),
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
      })
    }
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || "Gemini could not complete the request.");
  const reply = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
  if (!reply) throw new Error("Nova AI did not receive a text response. Please try again.");
  return reply;
}

export async function POST(request) {
  try {
    const body = await request.json();
    const requestedMode = body.mode || "auto";
    const imageRequest = /\\b(generate|create|make|draw|design|render|paint|illustrate)\\b.{0,80}\\b(image|picture|photo|art|artwork|illustration|logo|wallpaper|poster|banner|icon)\\b|\\b(image|picture|photo|artwork|illustration|logo|wallpaper|poster|banner)\\b.{0,80}\\b(generate|create|make|draw|design|render)\\b/i.test(String(body.prompt || ""));
    const mode = requestedMode === "combined" || (requestedMode === "auto" && imageRequest) ? "combined" : "chat";
    const prompt = String(body.prompt || "").trim().slice(0, 2048);
    const messages = Array.isArray(body.messages) ? body.messages : [];

    if (!prompt) return Response.json({ error: "Please enter a message." }, { status: 400 });

    if (mode === "combined") {
      const [textResult, imageResult] = await Promise.allSettled([
        generateText(messages, true),
        generateImage(prompt)
      ]);
      const reply = textResult.status === "fulfilled" ? textResult.value : "";
      const image = imageResult.status === "fulfilled" ? imageResult.value : null;

      if (!reply && !image) {
        const reason = textResult.reason?.message || imageResult.reason?.message || "Nova AI could not complete your request.";
        return Response.json({ error: reason }, { status: 502 });
      }

      return Response.json({
        reply: reply || "I couldn't generate a text response this time.",
        image,
        imageError: imageResult.status === "rejected" ? imageResult.reason?.message : null
      });
    }

    const reply = await generateText(messages);
    return Response.json({ reply });
  } catch (error) {
    return Response.json({ error: error.message || "The server could not process your request. Please try again." }, { status: 500 });
  }
}
