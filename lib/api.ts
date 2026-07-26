// Thin client for the QuoteMason FastAPI backend (backend/app/api/main.py).
// NEXT_PUBLIC_API_BASE points at the Render deployment in prod; defaults to
// the local uvicorn dev server.

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

export interface Contact {
  email: string;
  name?: string;
  phone?: string;
}

export interface ChatResponse {
  reply: string;
  action: string | null;
  trigger_level: string | null;
  routing_packet: Record<string, unknown> | null;
  quote_id: number | null;
}

export interface PriceResolutionRow {
  category: string;
  description?: string;
  quantity?: number;
  unit?: string;
  takeoff_line_ref: string;
  price_source:
    | "price_sheet"
    | "allowance"
    | "labor_rate"
    | "tavily"
    | "unpriced"
    | "estimator_override";
  unit_price_quoted_cad?: number | null;
  extended_quoted_cad?: number | null;
  source_detail?: string;
  note?: string | null;
}

// A row the pipeline couldn't usably price -- either explicitly "unpriced",
// or a Tavily fallback that returned narrative text with no parseable
// number (seen live: "Cabinetry -- material/supply" came back price_source
// "tavily" with only an "answer" string, no extended_quoted_cad, and the
// drafting LLM correctly wrote "estimator to price" for it). Must match
// backend/app/api/main.py's _needs_price exactly.
export const needsPrice = (r: PriceResolutionRow) =>
  r.price_source === "unpriced" ||
  (r.price_source === "tavily" && r.extended_quoted_cad == null);

export interface GenerationSummary {
  total_cost_usd: number;
  cost_is_complete: boolean;
  total_input_tokens: number;
  total_output_tokens: number;
  llm_calls: number;
}

export interface Quote {
  id: number;
  thread_id: string;
  version: number;
  draft_md: string;
  routing_packet: Record<string, unknown> | null;
  status: "pending_review" | "edited" | "approved" | "superseded";
  estimator_edit_md: string | null;
  created_at: string;
  updated_at: string;
  stage_outputs: {
    price_resolution: PriceResolutionRow[];
    generation_summary?: GenerationSummary | null;
    generation_duration_seconds?: number | null;
  } | null;
  property_key: string | null;
}

// property_key is "{scope}|{address}", normalized to lowercase for dedup
// matching (app/guardrails.py:property_key) -- recover a display-friendly
// address from it. Falls back to the quote id when no address was captured.
export function propertyLabel(q: Quote): string {
  const key = q.property_key;
  if (!key) return `Quote #${q.id}`;
  const address = key.includes("|") ? key.slice(key.indexOf("|") + 1) : key;
  const titled = address
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
  return titled || `Quote #${q.id}`;
}

export interface ApproveResponse {
  quote: Quote;
  mailto_url: string;
}

export interface GenerationEvent {
  id: number;
  quote_id: number;
  thread_id: string;
  version: number;
  trigger: "initial" | "revise" | "price_override";
  duration_seconds: number;
  cost_usd: number | null;
  cost_is_complete: boolean;
  input_tokens: number;
  output_tokens: number;
  llm_calls: number;
  created_at: string;
}

export interface GenerationStatsResponse {
  totals: {
    count: number;
    total_cost_usd: number;
    avg_duration_seconds: number;
    avg_cost_usd: number;
  };
  recent: GenerationEvent[];
}

export interface LoginResponse {
  ok: boolean;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail ?? detail;
    } catch {
      /* non-JSON error body */
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  login: (username: string, password: string) =>
    request<LoginResponse>("/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  chat: (thread_id: string, message: string, contact?: Contact | null) =>
    request<ChatResponse>("/chat", {
      method: "POST",
      body: JSON.stringify({ thread_id, message, contact }),
    }),
  listQuotes: (status?: string) =>
    request<Quote[]>(`/quotes${status ? `?status=${status}` : ""}`),
  getQuote: (id: number) => request<Quote>(`/quotes/${id}`),
  editQuote: (id: number, edited_md: string) =>
    request<Quote>(`/quotes/${id}/edit`, {
      method: "POST",
      body: JSON.stringify({ edited_md }),
    }),
  approveQuote: (id: number) =>
    request<ApproveResponse>(`/quotes/${id}/approve`, { method: "POST" }),
  reviseQuote: (id: number, feedback: string) =>
    request<Quote>(`/quotes/${id}/revise`, {
      method: "POST",
      body: JSON.stringify({ feedback }),
    }),
  priceLines: (
    id: number,
    overrides: { takeoff_line_ref: string; price_cad: number; note?: string }[],
  ) =>
    request<Quote>(`/quotes/${id}/lines/price`, {
      method: "POST",
      body: JSON.stringify({ overrides }),
    }),
  generationStats: (days = 30) =>
    request<GenerationStatsResponse>(`/quotes/generation-stats?days=${days}`),
};
