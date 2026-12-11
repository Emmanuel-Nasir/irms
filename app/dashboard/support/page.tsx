"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, CircleDot, Inbox, LifeBuoy, LoaderCircle, MessageCircleReply, Plus, RotateCcw, Send, X } from "lucide-react";
import { AnimatedBackground } from "@/app/components/Motion";
import { askConfirm } from "@/app/components/Dialog";

type Status = "OPEN" | "ANSWERED" | "CLOSED";
type TicketRow = {
  id: string;
  subject: string;
  category: string;
  status: Status;
  lastActivityAt: string;
  from: string;
  fromEmail: string;
  fromRole: string;
  messages: number;
  preview: string;
  lastFromStaff: boolean;
};
type Thread = {
  id: string;
  subject: string;
  category: string;
  status: Status;
  createdAt: string;
  from: { name: string; email: string; role: string };
  asStaff: boolean;
  messages: { id: string; body: string; fromStaff: boolean; createdAt: string; author: string; mine: boolean }[];
};

const STATUS: Record<Status, { label: string; cls: string }> = {
  OPEN: { label: "Waiting for an answer", cls: "bg-gold/25 text-navy" },
  ANSWERED: { label: "Answered", cls: "bg-sage/15 text-sage" },
  CLOSED: { label: "Closed", cls: "bg-navy/10 text-navy/60" },
};
const role = (r: string) => r.replace(/_/g, " ").toLowerCase();

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export default function SupportPage() {
  const [data, setData] = useState<{ canHandle: boolean; categories: string[]; mine: TicketRow[]; inbox: TicketRow[] } | null>(null);
  const [tab, setTab] = useState<"inbox" | "mine">("mine");
  const [filter, setFilter] = useState<"active" | "all">("active");
  const [openId, setOpenId] = useState<string | null>(null);
  const [thread, setThread] = useState<Thread | null>(null);
  const [composing, setComposing] = useState(false);
  const [form, setForm] = useState({ subject: "", category: "", body: "" });
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentNote, setSentNote] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const loadList = useCallback(async () => {
    const res = await fetch("/api/support");
    if (!res.ok) return;
    const d = await res.json();
    setData(d);
    return d;
  }, []);

  const loadThread = useCallback(async (id: string) => {
    const res = await fetch(`/api/support/${id}`);
    if (!res.ok) {
      setThread(null);
      setError("That request couldn't be opened");
      return;
    }
    setThread(await res.json());
  }, []);

  useEffect(() => {
    loadList().then((d) => {
      if (!d) return;
      const params = new URLSearchParams(window.location.search);
      const t = params.get("t");
      if (d.canHandle) setTab("inbox");
      if (t) {
        if (d.mine.some((x: TicketRow) => x.id === t)) setTab("mine");
        setOpenId(t);
      }
      if (params.get("new") === "1") setComposing(true);
    });
  }, [loadList]);

  useEffect(() => {
    if (openId) loadThread(openId);
    else setThread(null);
  }, [openId, loadThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [thread?.messages.length]);

  // New replies show up while the page is open
  useEffect(() => {
    const t = setInterval(() => {
      loadList();
      if (openId) loadThread(openId);
    }, 30000);
    return () => clearInterval(t);
  }, [openId, loadList, loadThread]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, category: form.category || data?.categories[0] }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(body.error ?? "Couldn't send your request");
    setForm({ subject: "", category: "", body: "" });
    setComposing(false);
    setTab("mine");
    setSentNote("Sent! You'll get an email and a notification here when someone answers.");
    await loadList();
    setOpenId(body.id);
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!openId || !reply.trim()) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/support/${openId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: reply }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(body.error ?? "Couldn't send");
    setReply("");
    loadThread(openId);
    loadList();
  }

  async function setStatus(status: "CLOSED" | "OPEN") {
    if (!openId) return;
    if (status === "CLOSED" && !(await askConfirm("You can reopen it later if you need to.", { title: "Mark this request as solved?", confirmLabel: "Close it" }))) return;
    await fetch(`/api/support/${openId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    loadThread(openId);
    loadList();
  }

  const rows = (tab === "inbox" ? data?.inbox : data?.mine)?.filter((t) => filter === "all" || t.status !== "CLOSED") ?? [];
  const waiting = data?.inbox.filter((t) => t.status === "OPEN").length ?? 0;
  const field = "w-full rounded-xl border border-navy/20 px-3 py-2.5 text-sm outline-none focus:border-gold";

  return (
    <div className="min-h-screen bg-parchment pb-12">
      <section className="irms-gradient-pan relative overflow-hidden bg-gradient-to-br from-navy via-navy-light to-navy px-4 pb-20 pt-8 text-parchment sm:px-8">
        <AnimatedBackground tone="dark" fixed={false} />
        <div className="relative z-10 mx-auto flex max-w-6xl flex-wrap items-end gap-4">
          <div className="flex-1">
            <p className="flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-gold"><LifeBuoy size={14} /> Help & support</p>
            <h1 className="irms-enter-left mt-2 font-display text-3xl sm:text-4xl">How can we help?</h1>
            <p className="mt-1 max-w-xl text-sm text-parchment/70">
              {data?.canHandle
                ? "Answer questions from students and teachers. They get your reply by email and in IRMS."
                : "Tell us what's going on. A leader will answer, and you'll get the reply by email and here."}
            </p>
          </div>
          <button
            onClick={() => { setComposing(true); setOpenId(null); setError(""); }}
            className="irms-shine flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-sm font-semibold text-navy shadow-lg transition-transform hover:scale-105"
          >
            <Plus size={16} /> New request
          </button>
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-12 grid max-w-6xl gap-5 px-4 sm:px-8 lg:grid-cols-[minmax(280px,380px)_1fr]">
        {/* List */}
        <div className={`rounded-2xl border border-navy/10 bg-white shadow-sm ${openId || composing ? "hidden lg:block" : ""}`}>
          <div className="flex flex-wrap items-center gap-2 border-b border-navy/10 p-3">
            {data?.canHandle && (
              <div className="flex rounded-full bg-navy/5 p-1 text-xs">
                {(["inbox", "mine"] as const).map((t) => (
                  <button key={t} onClick={() => setTab(t)} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-colors ${tab === t ? "bg-navy text-parchment" : "text-navy/60"}`}>
                    {t === "inbox" ? <><Inbox size={13} /> Inbox {waiting > 0 && <b className="rounded-full bg-gold px-1.5 text-[10px] text-navy">{waiting}</b>}</> : "My requests"}
                  </button>
                ))}
              </div>
            )}
            <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="ml-auto rounded-lg border border-navy/15 px-2 py-1 text-xs outline-none">
              <option value="active">Not closed</option>
              <option value="all">All</option>
            </select>
          </div>
          {!data ? (
            <div className="flex justify-center py-12"><LoaderCircle className="animate-spin text-navy/30" /></div>
          ) : rows.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <LifeBuoy className="irms-float mx-auto text-gold" size={36} />
              <p className="mt-3 font-display text-navy">{tab === "inbox" ? "Nothing waiting" : "No requests yet"}</p>
              <p className="mt-1 text-xs text-navy/55">{tab === "inbox" ? "New requests will show up here." : "Use New request whenever something isn't working."}</p>
            </div>
          ) : (
            <ul className="max-h-[65vh] divide-y divide-navy/5 overflow-y-auto">
              {rows.map((t) => (
                <li key={t.id}>
                  <button
                    onClick={() => { setOpenId(t.id); setComposing(false); setSentNote(""); }}
                    className={`block w-full px-4 py-3 text-left transition-colors hover:bg-parchment ${openId === t.id ? "bg-gold/10" : ""}`}
                  >
                    <div className="flex items-start gap-2">
                      {tab === "inbox" && t.status === "OPEN" && <CircleDot size={14} className="mt-1 shrink-0 text-gold" />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-navy">{t.subject}</span>
                        <span className="block truncate text-xs text-navy/55">{tab === "inbox" ? `${t.from} · ${role(t.fromRole)}` : t.category}</span>
                        <span className="mt-1 block truncate text-xs text-navy/45">{t.lastFromStaff ? "↩ " : ""}{t.preview}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[10px] text-navy/45">{ago(t.lastActivityAt)}</span>
                        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS[t.status].cls}`}>{t.status === "OPEN" ? "Open" : STATUS[t.status].label}</span>
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Right side: new request, a conversation, or a hint */}
        <div className={`${!openId && !composing ? "hidden lg:block" : ""}`}>
          {error && (
            <p className="mb-3 flex items-center justify-between rounded-xl border border-clay/30 bg-white px-4 py-3 text-sm text-clay shadow">
              {error} <button onClick={() => setError("")}><X size={16} /></button>
            </p>
          )}
          {sentNote && <p className="irms-enter-down mb-3 rounded-xl bg-sage/15 px-4 py-3 text-sm text-sage">{sentNote}</p>}

          {composing ? (
            <form onSubmit={create} className="irms-enter-up space-y-3 rounded-2xl border-t-4 border-gold bg-white p-5 shadow-lg">
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setComposing(false)} className="rounded-full p-1 text-navy/50 hover:bg-navy/5 lg:hidden"><ArrowLeft size={18} /></button>
                <h2 className="font-display text-lg text-navy">New support request</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {data?.categories.map((c) => {
                  const on = (form.category || data.categories[0]) === c;
                  return (
                    <button type="button" key={c} onClick={() => setForm({ ...form, category: c })} className={`rounded-full border px-3 py-1.5 text-xs transition-all ${on ? "border-navy bg-navy text-parchment" : "border-navy/15 text-navy/70 hover:border-gold"}`}>
                      {c}
                    </button>
                  );
                })}
              </div>
              <input required autoFocus placeholder="In a few words, what's wrong?" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={field} />
              <textarea required rows={6} placeholder="Tell us more: what you were doing, what you expected, and what happened instead." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className={field} />
              <div className="flex items-center gap-3">
                <button disabled={busy} className="irms-shine flex items-center gap-2 rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-parchment hover:bg-gold hover:text-navy disabled:opacity-50">
                  {busy ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />} Send request
                </button>
                <button type="button" onClick={() => setComposing(false)} className="text-sm text-navy/55 hover:text-navy">Cancel</button>
              </div>
            </form>
          ) : thread ? (
            <div className="irms-enter-up flex flex-col rounded-2xl border border-navy/10 bg-white shadow-sm">
              <div className="flex flex-wrap items-start gap-3 border-b border-navy/10 p-5">
                <button onClick={() => setOpenId(null)} className="rounded-full p-1 text-navy/50 hover:bg-navy/5 lg:hidden"><ArrowLeft size={18} /></button>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl text-navy">{thread.subject}</h2>
                  <p className="mt-0.5 text-xs text-navy/55">
                    {thread.category} · from {thread.from.name}{thread.asStaff && ` (${thread.from.email}, ${role(thread.from.role)})`} · {new Date(thread.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS[thread.status].cls}`}>{STATUS[thread.status].label}</span>
                {thread.status === "CLOSED" ? (
                  <button onClick={() => setStatus("OPEN")} className="flex items-center gap-1 rounded-full border border-navy/15 px-3 py-1 text-xs text-navy/70 hover:border-gold"><RotateCcw size={13} /> Reopen</button>
                ) : (
                  <button onClick={() => setStatus("CLOSED")} className="flex items-center gap-1 rounded-full border border-navy/15 px-3 py-1 text-xs text-navy/70 hover:border-sage hover:text-sage"><CheckCircle2 size={13} /> Mark solved</button>
                )}
              </div>
              <div className="max-h-[55vh] space-y-4 overflow-y-auto bg-parchment/50 p-5">
                {thread.messages.map((m, i) => (
                  <div key={m.id} className={`irms-enter-up flex ${m.mine ? "justify-end" : "justify-start"}`} style={{ animationDelay: `${Math.min(i, 8) * 0.03}s` }}>
                    <div className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm ${m.mine ? "rounded-br-md bg-navy text-parchment" : m.fromStaff ? "rounded-bl-md border border-gold/40 bg-white" : "rounded-bl-md bg-white"}`}>
                      <p className={`mb-1 text-[11px] font-semibold ${m.mine ? "text-gold" : "text-navy/60"}`}>
                        {m.mine ? "You" : m.author}{m.fromStaff && !m.mine && " · Support"} · {ago(m.createdAt)}
                      </p>
                      <p className={`whitespace-pre-line text-sm leading-relaxed ${m.mine ? "" : "text-navy/85"}`}>{m.body}</p>
                    </div>
                  </div>
                ))}
                <div ref={endRef} />
              </div>
              <form onSubmit={sendReply} className="flex items-end gap-2 border-t border-navy/10 p-3">
                <textarea
                  rows={2}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) sendReply(e);
                  }}
                  placeholder={thread.status === "CLOSED" ? "Writing here reopens the request…" : thread.asStaff ? "Write your answer… (they'll get it by email)" : "Add more details or reply…"}
                  className="flex-1 resize-none rounded-xl border border-navy/20 px-3 py-2 text-sm outline-none focus:border-gold"
                />
                <button disabled={busy || !reply.trim()} title="Send (Ctrl+Enter)" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy text-parchment transition-all hover:bg-gold hover:text-navy disabled:opacity-40">
                  {busy ? <LoaderCircle size={18} className="animate-spin" /> : <Send size={18} />}
                </button>
              </form>
            </div>
          ) : openId ? (
            <div className="flex justify-center rounded-2xl bg-white py-16 shadow-sm"><LoaderCircle className="animate-spin text-navy/30" /></div>
          ) : (
            <div className="rounded-2xl border border-dashed border-navy/20 bg-white/60 px-6 py-16 text-center">
              <MessageCircleReply className="irms-float mx-auto text-gold" size={40} />
              <p className="mt-3 font-display text-lg text-navy">Pick a request to read it</p>
              <p className="mt-1 text-sm text-navy/55">or start a new one with the gold button.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
