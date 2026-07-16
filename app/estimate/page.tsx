"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api, type Contact } from "@/lib/api";

// Customer intake chat. One browser tab = one intake thread: the thread_id
// lives in sessionStorage so a mid-conversation reload resumes the same
// LangGraph checkpoint (the Upstash memory requirement, visible in the UI).
//
// Contact (email required) is captured before the chat starts and sent with
// every turn — it rides the routing packet to the estimator console. When
// intake completes the customer gets an immediate thank-you; the draft is
// never shown here (drafting finishes server-side in the background and
// lands in the estimator's review queue).

interface Msg {
  role: "user" | "agent";
  text: string;
}

const THREAD_KEY = "quotemason-thread";
const CONTACT_KEY = "quotemason-contact";

const WELCOME =
  "Hi! I can put together a renovation estimate for you. Tell me about " +
  "your project — for example: *\"Finish my basement, about 900 sqft, " +
  "1 bedroom and 1 bathroom, mid-range finishes, in Cambridge.\"*";

function newThreadId() {
  return `web-${crypto.randomUUID().slice(0, 13)}`;
}

// Read lazily (client-only): one browser tab = one intake thread.
function getThreadId(): string {
  let id = sessionStorage.getItem(THREAD_KEY);
  if (!id) {
    id = newThreadId();
    sessionStorage.setItem(THREAD_KEY, id);
  }
  return id;
}

function ContactGate({ onDone }: { onDone: (c: Contact) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const contact: Contact = { email: email.trim() };
    if (name.trim()) contact.name = name.trim();
    if (phone.trim()) contact.phone = phone.trim();
    sessionStorage.setItem(CONTACT_KEY, JSON.stringify(contact));
    onDone(contact);
  }

  const field =
    "w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm " +
    "outline-none focus:border-accent";

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold">Before we start</h2>
      <p className="mt-1 text-sm text-stone-500">
        Where should we send your quote? A licensed estimator reviews every
        estimate before it goes out.
      </p>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <label className="block text-sm">
          <span className="font-medium">
            Email <span className="text-red-600">*</span>
          </span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={`mt-1 ${field}`}
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium">Name</span>{" "}
          <span className="text-stone-400">(optional)</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className={`mt-1 ${field}`}
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium">Phone</span>{" "}
          <span className="text-stone-400">(optional)</span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="(555) 555-5555"
            className={`mt-1 ${field}`}
          />
        </label>
        <button
          type="submit"
          className="w-full rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-green-950"
        >
          Start my estimate
        </button>
        <p className="text-center text-xs text-stone-400">
          We only use this to send your estimate — no marketing.
        </p>
      </form>
    </div>
  );
}

export default function EstimatePage() {
  const [ready, setReady] = useState(false);
  const [contact, setContact] = useState<Contact | null>(null);
  const [messages, setMessages] = useState<Msg[]>([{ role: "agent", text: WELCOME }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"complete" | "hard_route" | null>(null);
  // Attachment stub: names only, kept client-side. Drawings/photos aren't
  // analyzed this build — vision-based takeoff is capstone scope; the files
  // never leave the browser.
  const [files, setFiles] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // One-time client hydration of the stored contact (sessionStorage is
    // unavailable during prerender); all later setState is user-driven.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(true);
    const raw = sessionStorage.getItem(CONTACT_KEY);
    if (raw) {
      try {
        setContact(JSON.parse(raw));
      } catch {
        sessionStorage.removeItem(CONTACT_KEY);
      }
    }
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy, done]);

  function reset() {
    sessionStorage.setItem(THREAD_KEY, newThreadId());
    sessionStorage.removeItem(CONTACT_KEY);
    setContact(null);
    setMessages([{ role: "agent", text: WELCOME }]);
    setDone(null);
    setError(null);
    setFiles([]);
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    const names = Array.from(list).map((f) => f.name);
    setFiles((prev) => [...prev, ...names.filter((n) => !prev.includes(n))]);
  }

  async function send() {
    const text = input.trim();
    if (!text || busy || done) return;
    setInput("");
    if (composerRef.current) composerRef.current.style.height = "auto";
    setError(null);
    setMessages((m) => [...m, { role: "user", text }]);
    setBusy(true);
    try {
      const res = await api.chat(getThreadId(), text, contact);
      setMessages((m) => [...m, { role: "agent", text: res.reply }]);
      if (res.action === "complete") setDone("complete");
      else if (res.action === "hard_route") setDone("hard_route");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong — is the backend running?");
    } finally {
      setBusy(false);
    }
  }

  const chatOpen = ready && contact !== null;

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-[linear-gradient(170deg,#eaf3ec_0%,#faf9f6_38%,#f6f1e8_100%)]">
      <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div>
            <Link href="/" className="text-sm text-stone-500 hover:text-foreground">
              ← Maplewood Renovations
            </Link>
            <h1 className="font-semibold">Get a free estimate</h1>
          </div>
          <button
            onClick={reset}
            className="rounded-full border border-stone-300 bg-white/70 px-3 py-1.5 text-sm text-stone-600 hover:border-stone-400"
          >
            Start over
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6">
        {ready && !contact && (
          <div className="flex flex-1 items-center">
            <ContactGate onDone={setContact} />
          </div>
        )}

        {chatOpen && (
          <>
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div
                  key={i}
                  className="ml-auto max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-accent px-4 py-2.5 text-white shadow-sm"
                >
                  {m.text}
                </div>
              ) : (
                <div
                  key={i}
                  className="prose-quote mr-auto max-w-[95%] rounded-2xl rounded-bl-sm border border-stone-200/80 bg-white px-4 py-2.5 text-sm leading-relaxed shadow-sm sm:max-w-[85%]"
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown>
                </div>
              ),
            )}

            {busy && (
              <div className="mr-auto flex items-center gap-2 rounded-2xl border border-stone-200/80 bg-white px-4 py-2.5 text-sm text-stone-500 shadow-sm">
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
                Thinking…
              </div>
            )}

            {done === "complete" && (
              <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900 shadow-sm">
                <strong>
                  Thank you{contact?.name ? `, ${contact.name}` : ""}!
                </strong>{" "}
                We have everything we need. Our team is preparing your quote
                now — a licensed estimator reviews every estimate before it
                goes out, and we&apos;ll email it to{" "}
                <strong>{contact?.email}</strong> shortly.
              </div>
            )}
            {done === "hard_route" && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-sm">
                <strong>Passed to our estimator.</strong> This project needs a
                person to look at it directly — someone will follow up with you
                at {contact?.email}.
              </div>
            )}
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
                {error}
              </div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </main>

      {chatOpen && (
        <div className="sticky bottom-0 border-t border-stone-200/80 bg-white/85 backdrop-blur">
          <div className="mx-auto max-w-3xl px-4 pt-3 sm:px-6">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                addFiles(e.dataTransfer.files);
              }}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-3 py-2 text-xs text-stone-500"
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-full border border-stone-300 bg-white px-2.5 py-1 font-medium text-stone-600 hover:border-accent hover:text-accent"
              >
                📎 Add drawings or photos
              </button>
              <span>
                or drop them here — they help our estimator (not yet analyzed
                by the AI)
              </span>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              {files.map((name) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-stone-700 ring-1 ring-stone-200"
                >
                  {name}
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() => setFiles((f) => f.filter((n) => n !== name))}
                    className="text-stone-400 hover:text-red-600"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          </div>
          <form
            className="mx-auto flex max-w-3xl items-end gap-2 px-4 py-3 sm:px-6"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <textarea
              ref={composerRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = `${e.target.scrollHeight}px`;
              }}
              onKeyDown={(e) => {
                // Enter inserts a newline (multiline intake); send with the button
                // or ⌘/Ctrl+Enter.
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  send();
                }
              }}
              disabled={busy || done !== null}
              placeholder={
                done !== null
                  ? "This conversation is complete — start over for a new estimate"
                  : busy
                    ? "Please wait…"
                    : "Describe your project…  (⌘/Ctrl+Enter to send)"
              }
              className="min-w-0 max-h-40 flex-1 resize-none overflow-y-auto rounded-2xl border border-stone-300 bg-white px-4 py-2.5 text-sm leading-relaxed outline-none focus:border-accent disabled:bg-stone-100"
            />
            <button
              type="submit"
              disabled={busy || done !== null || !input.trim()}
              className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40"
            >
              Send
            </button>
          </form>
          <p className="pb-2 text-center text-xs text-stone-400">
            Powered by QuoteMason — drafts are always reviewed by a licensed estimator.
          </p>
        </div>
      )}
    </div>
  );
}
