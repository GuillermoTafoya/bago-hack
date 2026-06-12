# Product Thesis Stress Test - Bago Hackathon

Minimal Next.js app for participants to evaluate a GenAI product thesis during a hackathon talk.

## Local Setup

```bash
npm install
cp .env.example .env.local
# edit .env.local and add OPENAI_API_KEY
npm run dev
```

Open http://localhost:3000.

## Environment

Create a local env file from `.env.example`.

```env
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4.1-mini
EVENT_CODE=hackaton2026
```

`EVENT_CODE` is optional. If it is set, the frontend sends it from a QR URL query parameter like `?code=hackaton2026` as the `x-event-code` request header.

## Deploy To Vercel

1. Push this folder to GitHub.
2. Import the repo in Vercel.
3. Add Environment Variables in the Vercel project settings:
   - `OPENAI_API_KEY`
   - `OPENAI_MODEL` (optional, default: `gpt-4.1-mini`)
   - `EVENT_CODE` (optional)
4. Deploy.
5. Use the production URL as the QR destination.

## How It Works

- The frontend page at `app/page.tsx` collects the product canvas and never reads `OPENAI_API_KEY`.
- The server route at `app/api/evaluate/route.ts` calls the OpenAI Responses API using `process.env.OPENAI_API_KEY`.
- The route uses Structured Outputs with Zod, `store: false`, and `max_output_tokens`.
- Inputs are whitespace-normalized and capped at 900 characters per field before the model call.
- If the LLM call fails, the UI shows a deterministic local fallback evaluation.

## Safety

Do not enter personal, patient, clinical, confidential, or proprietary data. The evaluator only judges product design and must not provide medical advice.
