# QuoteMason — frontend

Next.js UI for **QuoteMason**, an agentic estimation assistant for residential
renovation contractors. Responsive (phone + laptop requirement) over the
QuoteMason FastAPI backend, which lives in a separate repo. Three routes:

- `/` — landing page for the fictional contractor brand **Maplewood Renovations**
  (layout templated on a contemporary contractor site); the "Get a free estimate"
  CTAs lead into the intake chat
- `/estimate` — customer intake chat. A contact gate (email required,
  name/phone optional) runs before the chat; contact rides every `/chat` call
  into the routing packet. One browser tab = one thread (`sessionStorage`),
  which resumes the same LangGraph/Upstash checkpoint on reload. Intake
  completion shows an immediate thank-you ("we'll email your quote shortly") —
  the draft is never shown to the customer; drafting finishes server-side in
  the background. Includes a drawings/photos drop widget (client-side stub —
  files aren't uploaded or analyzed; vision takeoff is capstone scope)
- `/estimator` — QuoteMason estimator console (single persona, no auth by
  design): review queue from Neon `quote_drafts`, draft view with routing
  packet, **Edit** (logged to LangSmith), **Request changes** (revision run on
  the same thread, new version supersedes), **Approve** (copy-to-clipboard
  primary + `mailto:` secondary — quote bodies overflow mailto URL limits)

## Run

```bash
npm install
cp .env.local.example .env.local   # NEXT_PUBLIC_API_BASE, defaults to localhost:8000
npm run dev                        # backend (separate repo): uv run uvicorn app.api.main:app
```

The backend must allow this origin via `CORS_ORIGINS` (defaults to
`http://localhost:3000`).

Deploys to Vercel; talks to the Render-hosted backend
(`NEXT_PUBLIC_API_BASE` + backend `CORS_ORIGINS` are the two knobs).
