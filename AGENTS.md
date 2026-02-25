## Cursor Cloud specific instructions

This is an AI-powered resume builder (CTRL OC) built with React 19 + Vite 6 + TypeScript + Tailwind CSS 4.

### Services

| Service | Port | Command | Required |
|---|---|---|---|
| Vite Dev Server (React SPA) | 3000 | `npm run dev` | Yes |
| PDF Extract Server (Express) | 8787 | `npm run dev:pdf-server` | No (client-side fallback exists) |

### Common commands

See `package.json` scripts. Key ones:

- **Dev server**: `npm run dev` (Vite on port 3000, `--host=0.0.0.0`)
- **Lint**: `npm run lint` (runs `tsc --noEmit`)
- **Build**: `npm run build` (Vite production build)
- **PDF server**: `npm run dev:pdf-server` (Express on port 8787, optional)

### Notes

- The app requires an AI API key (Gemini, Moonshot/Kimi, Zhipu, or Qwen) to function beyond the UI. Keys can be configured via the in-app Settings modal (gear icon top-right) or by setting `GEMINI_API_KEY` in `.env.local`.
- `better-sqlite3` is listed in `package.json` dependencies but is **not used** in any source code. It may trigger native build warnings during `npm install` — these are safe to ignore.
- The Vite dev server proxies `/api/pdf` to `http://localhost:8787`. If the PDF server is not running, PDF uploads fall back to client-side `pdfjs-dist`.
- No automated test suite exists (no test framework configured). Lint (`tsc --noEmit`) is the only automated check.
