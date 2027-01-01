<<<<<<< HEAD
# smart-agriculture-agri-ai
this is complete smart agriculture project with hardware and software. agri ai help to recommend crops and everything related to agriculture. 
=======
# Agri AI – Smart Agriculture Platform

Modern React + TypeScript + Vite + Tailwind CSS + Supabase Smart Agriculture dashboard for ESP32 (DHT11 + Capacitive Soil Moisture) monitoring, dynamic field visuals, crop advisory, soil health, knowledge hub, and AI chat.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env.local` (see `.env.example`):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - Server-side AI key (never prefix with `VITE_`):
     - `GROQ_API_KEY` (free developer tier available at console.groq.com), **or**
     - `OPENAI_API_KEY` (from platform.openai.com)
3. Start the dev server:
   ```bash
   npm run dev
   ```

## Cloudflare Pages Deployment

- Build command: `npm run build`
- Build output directory: `dist`
- The `/api/chat` endpoint in `functions/api/chat.ts` runs as a Cloudflare Pages Function.
- Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and your secret `GROQ_API_KEY` or `OPENAI_API_KEY` in Cloudflare Pages Environment Variables.
>>>>>>> a35b398 (Initial project upload)
