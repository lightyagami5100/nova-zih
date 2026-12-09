# NOVA — Local-First AI, Study & Wealth Studio

**NOVA** is a privacy-first, offline-capable AI assistant, study workspace, and conversational personal finance studio powered by **Ollama** and **Next.js**. Designed with a dual-theme **Apple Liquid Glass** interface (**Obsidian Glass** dark mode & **Daylight Frosted** light mode), NOVA runs 100% locally on your hardware with zero external cloud calls or telemetry leakage.

---

## Core Capabilities

### 1. Chat Studio & Native Ollama `/api/chat` Engine
- **True Multi-Turn Conversations**: Streams structured NDJSON events (`thinking`, `token`, `meta`) over Ollama's native `/api/chat` endpoint with abort cancellation and real-time `tok/s` speed telemetry.
- **Reasoning Traces**: Collapsible **Thought process** accordion supporting both Ollama `message.thinking` streams and inline `<think>...</think>` blocks.
- **Liquid Glass Controls**: Searchable model switcher with VRAM & capability badges (`Vision`, `Reasoning`), 12-step Creativity (Temperature) bar, persona presets, and advanced inference tuning (`num_ctx`, `num_predict`, `top_p`, `repeat_penalty`).
- **Multimodal & Document Attachments**: Drag-and-drop or paste images for vision models, upload PDFs (server-side text extraction up to 50 MB / 100 pages), or attach Markdown/code/text files.
- **Voice & Productivity**: Built-in speech recognition, text-to-speech playback, Spotlight Search (`Cmd/Ctrl + K`), slash prompt templates (`/`), and one-click Markdown study report export.

### 2. Conversational Wealth & Cash Flow Intelligence
- **Modify Dashboard Directly from Chat**: Tell NOVA *"I spent \$14.50 on campus lunch and \$9 on Uber"*, *"Set my Dining budget to \$200"*, *"Add savings goal New Laptop 1400"*, or *"Put \$50 toward Emergency Fund goal"*.
  - Executes via hybrid LLM tool tags + deterministic natural-language parsing (works even when Ollama is offline).
  - Renders tinted **Action Receipt** cards inside the chat with one-click **Undo** support.
- **Bento Financial Dashboard**:
  - **Net Balance & Macro Tiles**: Income, Expenses, Net Saved, and Savings Rate in tinted Liquid Glass cards.
  - **Financial Health Score (0–100 + Grade)** & **Safe-to-Spend Daily Allowance** calculated across savings rate, budget discipline, expense balance, and goal momentum.
  - **Interactive Cash Flow Growth Chart**: Smooth SVG balance curve with hover crosshair inspection.
  - **Monthly Category Budgets & Savings Goals**: Color-coded progress meters, inline creation, quick goal contributions, and CSV import/export.

### 3. On-Device BM25 Knowledge Base & Study Studio
- **100% Local RAG**: Index lecture PDFs, Markdown files, or pasted study notes directly in your browser using overlapping chunking and BM25 ranking—no external vector database required.
- **Live Retrieval Simulator**: Test queries against your indexed chunks and inspect match percentages before chatting.
- **Student Study Studio**: One-click actions (*5-Question Quiz*, *Flashcards*, *Formulas & Key Terms*, *Intuitive Summary*) paired with the **Study Tutor** persona and expandable **Grounded Source Citations** inside replies.

### 4. Models Hub & Neural Telemetry Inspector
- **Models Hub**: Monitor Ollama health, view models currently loaded in VRAM (`/api/ps`), install new models with real-time streaming progress bars (`/api/pull`), inspect modelfiles/templates, or delete unused models.
- **Neural Telemetry Drawer**: Inspect TTFT (`ms`), generation throughput (`tok/s`), context window budget gauge, RAG chunk counts, and a live zero-trust local loopback proof.
- **1-Click College Demo Mode**: Instantly populate realistic student transactions, budgets, goals, and sample study notes from **Settings** or **Spotlight (`⌘K`)**.

---

## Security Architecture

- **Strict SSRF Allowlist**: Server-side Ollama host resolution restricts requests to loopback origins (`localhost`, `127.0.0.1`, `[::1]`), `OLLAMA_HOST`, or RFC1918 LAN hosts only when `ALLOW_LAN_OLLAMA=true`, with `redirect: 'manual'` and explicit 3xx rejection on upstream Edge fetches.
- **HTTP Security Headers**: Enforces `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Permissions-Policy`.
- **Upload & Export Protections**: Streaming PDF byte-limit enforcement + `%PDF-` magic-byte verification, formula-injection neutralization on CSV exports, safe JSON backup import handling, and per-turn bounds on chat-triggered financial actions.

---

## Running Locally

### Prerequisites
- **Node.js 20+**
- **Ollama** installed locally ([ollama.com](https://ollama.com))

### Setup & Launch

1. **Clone the repository**
   ```bash
   git clone https://github.com/lightyagami5100/nova-zih.git
   cd nova-zih
   ```

2. **Install dependencies**
   ```bash
   npm ci
   ```

3. **Start Ollama & pull a model**
   ```bash
   ollama serve
   ollama pull gemma3:4b
   ```

4. **Start NOVA**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

---

## Docker

```bash
docker build -t nova-studio .
docker run -p 3000:3000 -e OLLAMA_HOST=http://host.docker.internal:11434 nova-studio
```

---

## Environment Configuration

| Environment Variable | Default | Description |
| --- | --- | --- |
| `DEFAULT_MODEL` | `mistral:latest` | Default model assigned to new conversations |
| `OLLAMA_HOST` | `http://127.0.0.1:11434` | Local or Cloud Ollama origin (e.g. `https://ollama.com`) |
| `OLLAMA_API_KEY` | _(unset)_ | Optional Bearer token for authenticated Cloud Ollama endpoints |
| `ALLOW_LAN_OLLAMA` | `false` | Set `true` to allow RFC1918 LAN Ollama hosts |
| `NEXT_PUBLIC_DEFAULT_SYSTEM_PROMPT` | Built-in NOVA prompt | Default system prompt for new chats |
| `NEXT_PUBLIC_DEFAULT_TEMPERATURE` | `0.7` | Default sampling temperature |
| `NEXT_PUBLIC_API_TIMEOUT` | `600000` | Upstream Ollama request timeout (`ms`) |

---

## Cloud Deployment (Vercel + Ollama Cloud)

When deploying NOVA publicly (e.g. on Vercel), your browser connects to NOVA's Next.js API routes, and NOVA proxies inference server-side to Ollama Cloud — **no local laptop or tunnel is needed during your live demo**:

1. Set `OLLAMA_HOST=https://ollama.com` in your deployment environment variables.
2. Set `OLLAMA_API_KEY=<your-ollama-cloud-api-key>` as a server secret.
3. Optionally set `DEFAULT_MODEL` to your preferred Cloud model tag.
4. Notes, PDFs (BM25 RAG), conversations, and Wealth ledger entries remain stored locally in each visitor's browser.

---

## Testing & Production Verification

```bash
npx tsc --noEmit
npx vitest run
npm run build
```

---

Built by **Team NOVA** (*Abdul Rahman Gilani, Hamza Maqsood, Abdul Hannan*).
