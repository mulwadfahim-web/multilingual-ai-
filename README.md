# DOOM AI

**One AI. Every Language. Endless Possibilities.**

DOOM AI is a production-ready multilingual AI chatbot powered by the official Google Gemini API (`@google/genai`), featuring an obsidian orbital command UI, automatic language detection, 20+ supported languages with proper Unicode and RTL rendering (including Urdu and Arabic), browser-based Read Aloud with speed & playback controls, and Web Speech API voice input.

---

## Key Features

- **Multilingual Intelligence**: Automatic language detection, manual language selection, real-time language switching, cross-language translation, and understanding of mixed-language or informal messages.
- **RTL & Unicode Support**: Native right-to-left rendering for Urdu, Arabic, and other RTL scripts, alongside Devanagari, Kannada, Tamil, Telugu, Malayalam, Bengali, Marathi, CJK, Cyrillic, and Latin scripts.
- **Read Aloud (Text-to-Speech)**: Speaker button on every AI response with Play, Pause, Resume, Stop, Replay, speed controls (`0.75x`, `1x`, `1.25x`, `1.5x`), automatic language voice matching, long-text chunking so lengthy responses play completely, active message highlighting, and graceful fallback notices when a browser lacks a language voice.
- **Voice Input (Speech-to-Text)**: Microphone toggle using the browser Web Speech API, converting speech into editable text in the active language with permission and unsupported-browser handling.
- **Serverless Backend Security**: All Gemini API requests run server-side through `/api/chat` (Vercel) and `/netlify/functions/chat` (Netlify), sharing `lib/polyglotServer.ts`. `GEMINI_API_KEY` is never exposed to the browser.
- **Privacy-Conscious Storage**: Conversations and preferences can be persisted in `localStorage` with one-click export/deletion and an option to disable local history storage. Microphone recordings and API secrets are never stored in `localStorage`.

---

## Project Structure

```text
├── api/                     # Vercel serverless functions (/api/chat, /api/health)
├── netlify/functions/       # Netlify serverless functions (chat, health)
├── lib/polyglotServer.ts    # Shared Gemini SDK & validation layer
├── src/
│   ├── components/          # Modular React UI components
│   ├── hooks/               # SpeechSynthesis, SpeechRecognition, theme & storage hooks
│   ├── services/            # Frontend API client
│   ├── types/               # TypeScript definitions & supported languages catalog
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── server.ts                # Local dev server (Vite middleware + serverless route bridge)
├── vercel.json              # Vercel build & SPA/API routing config
├── netlify.toml             # Netlify build, esbuild functions & redirect config
└── .env.example             # Environment variable template (no secrets)
```

---

## Local Development

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Create a `.env` file in the project root based on `.env.example`:

   ```env
   GEMINI_API_KEY="your_real_gemini_api_key_here"
   ```

3. **Start the development server**

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`.

4. **Type-check and build for production**

   ```bash
   npm run lint
   npm run build
   ```

---

## Deploying to GitHub

```bash
git init
git add .
git commit -m "Initial Polyglot AI application"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## Deploying to Vercel

Vercel automatically detects `vercel.json` and the `/api` directory:

1. Push your repository to GitHub.
2. Import the repository in the [Vercel Dashboard](https://vercel.com/new).
3. Keep the detected settings:
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Open **Project Settings → Environment Variables** and add:
   - Name: `GEMINI_API_KEY`
   - Value: your Google Gemini API key
5. Deploy. All `/api/*` requests execute via `/api/chat.ts` and `/api/health.ts`, and all frontend routes rewrite to `/index.html`.

---

## Deploying to Netlify

Netlify automatically reads `netlify.toml`:

1. Push your repository to GitHub.
2. Select **Add new site → Import an existing project** in the [Netlify Dashboard](https://app.netlify.com/).
3. Verify the build settings (loaded from `netlify.toml`):
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
   - **Functions directory**: `netlify/functions`
4. Open **Site configuration → Environment variables** and add:
   - Key: `GEMINI_API_KEY`
   - Value: your Google Gemini API key
5. Deploy. Requests to `/api/*` are transparently proxied (`status = 200`) to `/.netlify/functions/*`, and SPA routes fall back to `/index.html`.

---

## Browser Speech Notes

- **Read Aloud** uses the browser's `window.speechSynthesis` API. Available voices depend on your operating system and browser. If a specific language voice (for example Kannada or Urdu) is not installed on your device, Polyglot AI notifies you clearly and uses the closest available system fallback.
- **Voice Input** uses the browser's Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`), supported in Chrome, Edge, and Safari. Unsupported browsers display a clear notice without pretending voice input is available.
