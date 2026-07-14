# Business Card Scanner → Go High Level

Minimal web app to scan business cards with high-accuracy OCR and send contacts to GHL via webhook.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy `.env.example` to `.env.local` and fill in:

- `OPENAI_API_KEY` — for GPT-4o vision OCR
- `GHL_WEBHOOK_URL` — your GHL inbound webhook URL

3. Run locally:

```bash
npm run dev
```

## GHL Webhook

Create an inbound webhook trigger in Go High Level (Workflows → Add Trigger → Inbound Webhook). Copy the URL into `GHL_WEBHOOK_URL`.

The app sends JSON with keys like `first_name`, `last_name`, `email`, `phone`, `company`, `title`, `website`, `address`, etc. Map these in your GHL workflow trigger.

## Deploy to Vercel

```bash
npx vercel
```

Add the same environment variables in the Vercel project settings.
