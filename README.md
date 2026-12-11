# Nova AI

A personal AI assistant built with Next.js and Google Gemini.

## Local development

1. Install Node.js 20 or later.
2. Run `npm install`.
3. Add your Gemini API key to `.env.local`:

```env
GEMINI_API_KEY=your_key_here
```

4. Run `npm run dev` and open http://localhost:3000.

## Deploy on Vercel

Import this repository into Vercel, then add `GEMINI_API_KEY` under Project Settings → Environment Variables. Redeploy after adding the key.

The API key is used only by the server route and is never included in browser code.

Built by Shehryar Rai.
