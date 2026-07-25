"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

// Demo-only estimator dashboard. Everything below is mocked/hardcoded — no
// backend calls. Reached via /login, which sets the sessionStorage flag this
// page checks; this is a client-side UX gate, not real access control ("New
// Quotes" leads to /estimator, which has no auth of its own and is unchanged).
const SESSION_KEY = "quotemason-estimator-session";

const FUNNEL = [
  { stage: "Leads", count: 42 },
  { stage: "Quoted", count: 27 },
  { stage: "Approved", count: 15 },
  { stage: "Won", count: 9 },
];

const PAYMENTS = [
  { client: "K. Marsh", amount: 4200, due: "2026-07-20", status: "overdue" as const },
  { client: "R. Doiron", amount: 1800, due: "2026-07-26", status: "upcoming" as const },
  { client: "S. Patel", amount: 6500, due: "2026-08-02", status: "upcoming" as const },
];

const APPROVALS = [
  { id: 101, client: "J. Alder", project: "Basement suite — Cambridge", value: 38500 },
  { id: 104, client: "M. Quinn", project: "Rec room + bath — Oakville", value: 21200 },
];

const STATS = [
  { label: "Quotes this month", value: "27" },
  { label: "Win rate", value: "33%" },
  { label: "Avg quote value", value: "$24,600" },
];

export default function DashboardPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // One-time client hydration of the session flag (sessionStorage is
    // unavailable during prerender); redirect if the demo login was skipped.
    if (!sessionStorage.getItem(SESSION_KEY)) {
      router.replace("/login");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(true);
  }, [router]);

  if (!ready) return null;

  const maxCount = Math.max(...FUNNEL.map((f) => f.count));

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div>
            <h1 className="font-semibold">
              QuoteMason <span className="font-normal text-stone-500">· Dashboard</span>
            </h1>
            <p className="text-xs text-stone-500">demo overview — mock data</p>
          </div>
          <Link
            href="/estimator"
            className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-white hover:bg-green-950"
          >
            New Quotes
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {STATS.map((s) => (
            <div key={s.label} className="rounded-xl border border-stone-200 bg-white p-5">
              <div className="text-xs font-medium uppercase tracking-wide text-stone-500">
                {s.label}
              </div>
              <div className="mt-2 text-2xl font-semibold">{s.value}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">
              Sales funnel
            </h2>
            <div className="mt-4 space-y-3">
              {FUNNEL.map((f) => (
                <div key={f.stage}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{f.stage}</span>
                    <span className="text-stone-500">{f.count}</span>
                  </div>
                  <div className="mt-1 h-2 w-full rounded-full bg-stone-100">
                    <div
                      className="h-2 rounded-full bg-accent"
                      style={{ width: `${(f.count / maxCount) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">
              Payment follow-ups
            </h2>
            <ul className="mt-4 space-y-2">
              {PAYMENTS.map((p) => (
                <li
                  key={p.client}
                  className="flex items-center justify-between rounded-lg border border-stone-200 px-3 py-2 text-sm"
                >
                  <div>
                    <div className="font-medium">{p.client}</div>
                    <div className="text-xs text-stone-500">due {p.due}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium">${p.amount.toLocaleString()}</div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        p.status === "overdue"
                          ? "bg-red-100 text-red-900"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-5 md:col-span-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">
              Pending approvals
            </h2>
            <ul className="mt-4 divide-y divide-stone-100">
              {APPROVALS.map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <div className="font-medium">{a.client}</div>
                    <div className="text-xs text-stone-500">{a.project}</div>
                  </div>
                  <div className="font-medium">${a.value.toLocaleString()}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}
