"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, LoaderCircle, Mail, MailCheck } from "lucide-react";
import { AnimatedBackground } from "@/app/components/Motion";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/auth/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) setDone(body.message);
    else setError(body.error ?? "Something went wrong. Try again.");
  }

  return (
    <main>
      <section className="irms-gradient-pan relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-navy via-navy-light to-navy px-4 py-10">
        <AnimatedBackground tone="dark" />
        <div className="irms-pop relative z-10 w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
          <div className="h-1.5 bg-gradient-to-r from-navy via-gold to-navy" />
          <div className="p-7 sm:p-8">
            {done ? (
              <div className="text-center">
                <span className="irms-pulse-ring mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-sage/15 text-sage">
                  <MailCheck size={28} />
                </span>
                <h1 className="font-display text-2xl text-navy">Check your email</h1>
                <p className="mt-2 text-sm leading-relaxed text-navy/70">{done}</p>
                <p className="mt-3 text-xs text-navy/50">The link works once and expires in 30 minutes.</p>
              </div>
            ) : (
              <form onSubmit={submit}>
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-gold/15 text-navy">
                  <Mail size={24} />
                </span>
                <h1 className="font-display text-2xl text-navy">Forgot your password?</h1>
                <p className="mb-5 mt-1 text-sm text-navy/65">Enter the email you sign in with and we&apos;ll send you a link to choose a new one.</p>
                {error && <p className="mb-4 rounded-lg border border-clay/30 bg-clay/10 px-3 py-2 text-sm text-clay">{error}</p>}
                <input
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mb-4 w-full rounded-xl border border-navy/20 px-4 py-3 outline-none focus:border-gold"
                />
                <button
                  disabled={busy || !email.trim()}
                  className="irms-shine flex w-full items-center justify-center gap-2 rounded-xl bg-navy py-3 font-semibold text-parchment transition-all hover:bg-gold hover:text-navy disabled:opacity-50"
                >
                  {busy ? <LoaderCircle size={18} className="animate-spin" /> : null} Send reset link
                </button>
              </form>
            )}
            <Link href="/login" className="mt-6 flex items-center justify-center gap-1 text-sm text-navy/60 hover:text-navy">
              <ArrowLeft size={15} /> Back to sign in
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
