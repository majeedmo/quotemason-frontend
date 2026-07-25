"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";

// Demo-only "Estimator Login" — gates the /dashboard demo page, not a real
// account system. The backend checks a single hardcoded/env credential
// (Settings.estimator_demo_user/password); on success we just set a
// sessionStorage flag, no token/session is issued.
const SESSION_KEY = "quotemason-estimator-session";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.login(username.trim(), password);
      sessionStorage.setItem(SESSION_KEY, "1");
      router.push("/dashboard");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Login failed — is the backend running?"
      );
    } finally {
      setBusy(false);
    }
  }

  const field =
    "w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm " +
    "outline-none focus:border-accent";

  return (
    <div className="flex min-h-screen flex-1 items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <Link href="/" className="text-sm text-stone-500 hover:text-foreground">
          ← Maplewood Renovations
        </Link>
        <h1 className="mt-1 text-lg font-semibold">Estimator login</h1>
        <p className="mt-1 text-sm text-stone-500">
          Demo access to the QuoteMason dashboard.
        </p>
        <form onSubmit={submit} className="mt-4 space-y-3">
          <label className="block text-sm">
            <span className="font-medium">Username</span>
            <input
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={`mt-1 ${field}`}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium">Password</span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`mt-1 ${field}`}
            />
          </label>
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-green-950 disabled:opacity-40"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
