"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api, needsPrice, propertyLabel, type PriceResolutionRow, type Quote } from "@/lib/api";

// QuoteMason estimator console — the human review gate. Single estimator
// persona, no auth (per the product-flow decisions). The agent never sends
// anything: Approve yields a copy-to-clipboard body plus a mailto: link
// (copy is primary — quote bodies overflow mailto URL limits in most
// clients), and Request changes re-runs the drafting graph on the same
// thread as a new version.

const STATUS_STYLE: Record<Quote["status"], string> = {
  pending_review: "bg-amber-100 text-amber-900",
  edited: "bg-blue-100 text-blue-900",
  approved: "bg-green-100 text-green-900",
  superseded: "bg-stone-200 text-stone-500",
};

type StatusFilter = Quote["status"] | "all";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "pending_review", label: "Pending review" },
  { value: "edited", label: "Edited" },
  { value: "approved", label: "Approved" },
  { value: "superseded", label: "Superseded" },
  { value: "all", label: "All" },
];

function contactOf(q: Quote): { email?: string; name?: string; phone?: string } | null {
  const c = q.routing_packet?.contact;
  return c && typeof c === "object" ? (c as { email?: string; name?: string; phone?: string }) : null;
}

// Pipeline processing time (excludes the customer intake conversation --
// customer-paced, not a system cost signal) and cumulative LLM spend across
// the whole job to date (every intake turn + every revision/price override).
function generationInfo(q: Quote): string | null {
  const duration = q.stage_outputs?.generation_duration_seconds;
  const summary = q.stage_outputs?.generation_summary;
  if (duration == null && !summary) return null;
  const parts: string[] = [];
  if (duration != null) parts.push(`Generated in ${duration}s`);
  if (summary) {
    const prefix = summary.cost_is_complete ? "$" : "~$";
    const tokens = summary.total_input_tokens + summary.total_output_tokens;
    parts.push(`${prefix}${summary.total_cost_usd.toFixed(4)} total LLM cost so far (${tokens.toLocaleString()} tokens)`);
  }
  return parts.join(" · ");
}

function StatusBadge({ status }: { status: Quote["status"] }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[status]}`}>
      {status.replace("_", " ")}
    </span>
  );
}

interface PriceDraft {
  price: string;
  note: string;
}

// Controlled row: no submit button, no busy state of its own -- all N
// unpriced lines on a quote share one "Save updates" action so pricing
// several lines never forces more than one new draft version, and no
// single row's in-flight state gets mistaken for every row being busy.
function UnpricedLineRow({
  row,
  value,
  onChange,
}: {
  row: PriceResolutionRow;
  value: PriceDraft;
  onChange: (next: PriceDraft) => void;
}) {
  return (
    <li className="rounded-lg border border-stone-200 bg-stone-50 p-3">
      <div className="text-sm font-medium">
        {row.description || row.category}
        {row.quantity != null && (
          <span className="ml-2 font-normal text-stone-500">
            {row.quantity} {row.unit}
          </span>
        )}
      </div>
      {row.note && <p className="mt-0.5 text-xs text-stone-500">{row.note}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input
          type="number"
          min="0"
          step="0.01"
          value={value.price}
          onChange={(e) => onChange({ ...value, price: e.target.value })}
          placeholder="Price (CAD)"
          className="w-32 rounded-lg border border-stone-300 px-2 py-1 text-sm outline-none focus:border-accent"
        />
        <input
          type="text"
          value={value.note}
          onChange={(e) => onChange({ ...value, note: e.target.value })}
          placeholder="Note (optional)"
          className="min-w-0 flex-1 rounded-lg border border-stone-300 px-2 py-1 text-sm outline-none focus:border-accent"
        />
      </div>
    </li>
  );
}

export default function EstimatorPage() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [selected, setSelected] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending_review");

  const [mode, setMode] = useState<"view" | "edit" | "revise">("view");
  const [editText, setEditText] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [mailto, setMailto] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, PriceDraft>>({});
  const [showPricing, setShowPricing] = useState(false);

  const refresh = useCallback(
    async (selectId?: number) => {
      try {
        const rows = await api.listQuotes(statusFilter === "all" ? undefined : statusFilter);
        setQuotes(rows);
        setError(null);
        if (selectId != null) {
          // Only sync `selected` when the mutated/selected quote is still in
          // the filtered list -- e.g. approving while filtered to "pending
          // review" moves it out of view, but the caller already set
          // `selected` to the fresh row (for the mailto/confirmation panel),
          // so don't null it back out here.
          const match = rows.find((q) => q.id === selectId);
          if (match) setSelected(match);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load quotes — is the backend running?");
      } finally {
        setLoading(false);
      }
    },
    [statusFilter],
  );

  useEffect(() => {
    // Initial queue load; all setState happens after the fetch resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh]);

  function open(q: Quote) {
    setSelected(q);
    setMode("view");
    setMailto(null);
    setCopied(false);
    setEditText(q.estimator_edit_md ?? q.draft_md);
    setPriceDrafts({});
    setShowPricing(false);
  }

  async function run(label: string, fn: () => Promise<number | undefined>) {
    setBusy(label);
    setError(null);
    try {
      const selectId = await fn();
      await refresh(selectId);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  const saveEdit = () =>
    run("Saving edit…", async () => {
      const row = await api.editQuote(selected!.id, editText);
      setSelected(row);
      setMode("view");
      return row.id;
    });

  const approve = () =>
    run("Approving…", async () => {
      const res = await api.approveQuote(selected!.id);
      setSelected(res.quote);
      setMailto(res.mailto_url);
      return res.quote.id;
    });

  const revise = () =>
    run("Re-drafting — the agent is revising the quote, this can take a minute…", async () => {
      const row = await api.reviseQuote(selected!.id, feedback);
      setSelected(row);
      setMode("view");
      setFeedback("");
      return row.id;
    });

  function priceKey(row: PriceResolutionRow, idx: number) {
    // Index-qualified: a takeoff line can produce multiple price_resolution
    // rows sharing one takeoff_line_ref, so the ref alone isn't a safe key.
    return `${row.takeoff_line_ref}#${idx}`;
  }

  const saveUpdates = () => {
    const overrides = unpriced
      .map((row, idx) => ({ row, draft: priceDrafts[priceKey(row, idx)] }))
      .filter(({ draft }) => draft && draft.price.trim() !== "" && Number(draft.price) > 0)
      .map(({ row, draft }) => ({
        takeoff_line_ref: row.takeoff_line_ref,
        price_cad: Number(draft.price),
        note: draft.note.trim() || undefined,
      }));
    if (overrides.length === 0) return;
    // Hide the panel the instant Save is clicked, before the (often
    // slow -- a real redraft) request even resolves, so it never looks
    // "stuck" showing stale inputs while busy.
    setShowPricing(false);
    return run("Saving prices…", async () => {
      const row = await api.priceLines(selected!.id, overrides);
      setSelected(row);
      setPriceDrafts({});
      return row.id;
    });
  };

  async function copyBody() {
    if (!selected) return;
    await navigator.clipboard.writeText(selected.estimator_edit_md ?? selected.draft_md);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const actionable = selected && ["pending_review", "edited"].includes(selected.status);
  const unpriced = (selected?.stage_outputs?.price_resolution ?? []).filter(needsPrice);
  const hasFilledPrice = unpriced.some((row, idx) => {
    const draft = priceDrafts[priceKey(row, idx)];
    return draft && draft.price.trim() !== "" && Number(draft.price) > 0;
  });

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div>
            <h1 className="font-semibold">
              QuoteMason <span className="font-normal text-stone-500">· Estimator console</span>
            </h1>
            <p className="text-xs text-stone-500">
              agentic estimation assistant — every quote is human-approved before sending
            </p>
          </div>
          <Link href="/" className="text-sm text-stone-500 hover:text-foreground">
            Storefront →
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-4 py-6 sm:px-6 md:grid-cols-[300px_1fr]">
        {/* Queue */}
        <aside className={selected ? "hidden md:block" : ""}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">
              Review queue
            </h2>
            <button
              onClick={() => refresh(selected?.id)}
              className="text-sm text-accent hover:underline"
            >
              Refresh
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.value}
                onClick={() => {
                  setLoading(true);
                  setStatusFilter(f.value);
                }}
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                  statusFilter === f.value
                    ? "bg-accent text-white"
                    : "border border-stone-300 text-stone-600 hover:border-stone-400"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <ul className="mt-3 space-y-2">
            {loading && <li className="text-sm text-stone-500">Loading…</li>}
            {!loading && quotes.length === 0 && (
              <li className="rounded-xl border border-dashed border-stone-300 p-4 text-sm text-stone-500">
                No drafts yet. Complete an intake conversation on the{" "}
                <Link href="/estimate" className="text-accent underline">
                  estimate page
                </Link>{" "}
                to see it here.
              </li>
            )}
            {quotes.map((q) => (
              <li key={q.id}>
                <button
                  onClick={() => open(q)}
                  className={`w-full rounded-xl border p-3 text-left text-sm hover:border-accent ${
                    selected?.id === q.id ? "border-accent bg-white" : "border-stone-200 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      {propertyLabel(q)} <span className="text-stone-400">- v{q.version}</span>
                    </span>
                    <StatusBadge status={q.status} />
                  </div>
                  <div className="mt-1 truncate text-xs text-stone-500">
                    thread {q.thread_id} · {new Date(q.created_at).toLocaleString()}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {/* Detail */}
        <section className={selected ? "" : "hidden md:block"}>
          {!selected ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-stone-300 p-10 text-sm text-stone-500">
              Select a draft from the queue to review it.
            </div>
          ) : (
            <div className="rounded-xl border border-stone-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 p-4">
                <div>
                  <button
                    onClick={() => setSelected(null)}
                    className="text-sm text-stone-500 hover:text-foreground md:hidden"
                  >
                    ← Queue
                  </button>
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold">
                      {propertyLabel(selected)}{" "}
                      <span className="text-stone-400">- v{selected.version}</span>
                    </h2>
                    <StatusBadge status={selected.status} />
                  </div>
                  <div className="text-xs text-stone-500">
                    thread {selected.thread_id} · updated{" "}
                    {new Date(selected.updated_at).toLocaleString()}
                  </div>
                  {generationInfo(selected) && (
                    <div className="text-xs text-stone-500">{generationInfo(selected)}</div>
                  )}
                  {contactOf(selected) && (
                    <div className="mt-0.5 text-xs font-medium text-stone-700">
                      Client:{" "}
                      {[
                        contactOf(selected)?.name,
                        contactOf(selected)?.email,
                        contactOf(selected)?.phone,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  )}
                </div>
                {actionable && mode === "view" && !busy && (
                  <div className="flex flex-wrap gap-2">
                    {unpriced.length > 0 && (
                      <button
                        onClick={() => setShowPricing((s) => !s)}
                        className="rounded-full border border-amber-300 bg-amber-50 px-4 py-1.5 text-sm text-amber-900 hover:border-amber-400"
                      >
                        Fill Remaining ({unpriced.length})
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setEditText(selected.estimator_edit_md ?? selected.draft_md);
                        setMode("edit");
                      }}
                      className="rounded-full border border-stone-300 px-4 py-1.5 text-sm hover:border-stone-400"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setMode("revise")}
                      className="rounded-full border border-stone-300 px-4 py-1.5 text-sm hover:border-stone-400"
                    >
                      Request changes
                    </button>
                    <button
                      onClick={approve}
                      className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-white hover:bg-green-950"
                    >
                      Approve
                    </button>
                  </div>
                )}
              </div>

              {busy && (
                <div className="flex items-center gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-600">
                  <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
                  {busy}
                </div>
              )}
              {error && (
                <div className="border-b border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
                  {error}
                </div>
              )}

              {mailto && selected.status === "approved" && (
                <div className="border-b border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">
                  <strong>Approved.</strong> Send it yourself — QuoteMason never emails clients
                  directly:
                  <span className="ml-2 inline-flex gap-2">
                    <button
                      onClick={copyBody}
                      className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-white"
                    >
                      {copied ? "Copied ✓" : "Copy quote"}
                    </button>
                    <a
                      href={mailto}
                      className="rounded-full border border-green-700 px-3 py-1 text-xs font-medium text-green-900"
                    >
                      Open in email
                    </a>
                  </span>
                </div>
              )}

              <div className="p-4 sm:p-6">
                {mode === "edit" && (
                  <div>
                    <textarea
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={24}
                      className="w-full rounded-lg border border-stone-300 p-3 font-mono text-xs outline-none focus:border-accent"
                    />
                    <p className="mt-2 text-xs text-stone-500">
                      Edits are stored on this version and logged to LangSmith as labeled
                      eval data.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={saveEdit}
                        disabled={!!busy}
                        className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40"
                      >
                        Save edit
                      </button>
                      <button
                        onClick={() => setMode("view")}
                        className="rounded-full border border-stone-300 px-4 py-1.5 text-sm"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {mode === "revise" && (
                  <div>
                    <label className="text-sm font-medium">
                      What should the agent change?
                    </label>
                    <textarea
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      rows={4}
                      placeholder="e.g. Remove the wet bar and adjust totals; client cut it from scope."
                      className="mt-2 w-full rounded-lg border border-stone-300 p-3 text-sm outline-none focus:border-accent"
                    />
                    <p className="mt-2 text-xs text-stone-500">
                      Re-runs the drafting agent on the same conversation thread; the new
                      version supersedes this one.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={revise}
                        disabled={!!busy || !feedback.trim()}
                        className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40"
                      >
                        Re-draft
                      </button>
                      <button
                        onClick={() => setMode("view")}
                        className="rounded-full border border-stone-300 px-4 py-1.5 text-sm"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {mode === "view" && (
                  <>
                    {actionable && showPricing && unpriced.length > 0 && (
                      <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
                        <h3 className="text-sm font-semibold text-amber-900">
                          Lines needing a price ({unpriced.length})
                        </h3>
                        <ul className="mt-2 space-y-2">
                          {unpriced.map((row, idx) => {
                            const key = priceKey(row, idx);
                            return (
                              <UnpricedLineRow
                                key={key}
                                row={row}
                                value={priceDrafts[key] ?? { price: "", note: "" }}
                                onChange={(next) =>
                                  setPriceDrafts((prev) => ({ ...prev, [key]: next }))
                                }
                              />
                            );
                          })}
                        </ul>
                        <div className="mt-3 flex justify-end">
                          <button
                            onClick={saveUpdates}
                            disabled={!!busy || !hasFilledPrice}
                            className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40"
                          >
                            Save updates
                          </button>
                        </div>
                      </div>
                    )}
                    {selected.routing_packet && (
                      <details className="mb-4 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs">
                        <summary className="cursor-pointer font-medium text-stone-600">
                          Routing packet (intake slots, triggers)
                        </summary>
                        <pre className="mt-2 overflow-x-auto">
                          {JSON.stringify(selected.routing_packet, null, 2)}
                        </pre>
                      </details>
                    )}
                    <div className="prose-quote text-sm leading-relaxed">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {selected.estimator_edit_md ?? selected.draft_md}
                      </ReactMarkdown>
                    </div>
                    {selected.estimator_edit_md && (
                      <p className="mt-4 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900">
                        Showing the estimator-edited version; the original agent draft is
                        preserved on this row.
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
