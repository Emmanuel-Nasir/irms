"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, Eye, EyeOff, KeyRound, LoaderCircle, TimerOff } from "lucide-react";
import { AnimatedBackground } from "@/app/components/Motion";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [state, setState] = useState<"checking" | "ready" | "invalid" | "done">("checking");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("token") ?? "";
    setToken(t);
    // Take the token out of the address bar so it isn't left in history or shared by accident
    window.history.replaceState(null, "", "/reset");
    if (!t) return setState("invalid");
    fetch(`/api/auth/reset?token=${encodeURIComponent(t)}`)
      .then((r) => r.json())
      .then((d) => {
        setName(d.name ?? "");
        setState(d.valid ? "ready" : "invalid");
      })
      .catch(() => setState("invalid"));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== again) return setError("The two passwords don't match");
    setBusy(true);
    const res = await fetch("/api/auth/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(body.error ?? "Couldn't change the password");
    setState("done");
    setTimeout(() => router.push("/login"), 2500);
  }

  const field = "w-full rounded-xl border border-navy/20 px-4 py-3 outline-none focus:border-gold";

  return (
    <main>
      <section className="irms-gradient-pan relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-navy via-navy-light to-navy px-4 py-10">
        <AnimatedBackground tone="dark" />
        <div className="irms-pop relative z-10 w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
          <div className="h-1.5 bg-gradient-to-r from-navy via-gold to-navy" />
          <div className="p-7 sm:p-8">
            {state === "checking" && (
              <div className="flex justify-center py-10"><LoaderCircle className="animate-spin text-navy/40" size={32} /></div>
            )}
            {state === "invalid" && (
              <div className="text-center">
                <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-clay/10 text-clay"><TimerOff size={28} /></span>
                <h1 className="font-display text-2xl text-navy">This link has expired</h1>
                <p className="mt-2 text-sm text-navy/70">Reset links work once and only for 30 minutes. Ask for a fresh one.</p>
                <Link href="/forgot" className="mt-5 inline-block rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-parchment hover:bg-gold hover:text-navy">Send a new link</Link>
              </div>
            )}
            {state === "done" && (
              <div className="text-center">
                <span className="irms-pop mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-sage/15 text-sage"><CircleCheck size={28} /></span>
                <h1 className="font-display text-2xl text-navy">Password changed</h1>
                <p className="mt-2 text-sm text-navy/70">Taking you to sign in…</p>
              </div>
            )}
            {state === "ready" && (
              <form onSubmit={submit}>
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-gold/15 text-navy"><KeyRound size={24} /></span>
                <h1 className="font-display text-2xl text-navy">{name ? `Hi ${name}, choose` : "Choose"} a new password</h1>
                <p className="mb-5 mt-1 text-sm text-navy/65">At least 8 characters with a letter and a number. Avoid your name or anything easy to guess.</p>
                {error && <p className="mb-4 rounded-lg border border-clay/30 bg-clay/10 px-3 py-2 text-sm text-clay">{error}</p>}
                <div className="relative mb-3">
                  <input type={show ? "text" : "password"} required autoFocus autoComplete="new-password" placeholder="New password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${field} pr-11`} />
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-navy/45 hover:text-navy">
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <input type={show ? "text" : "password"} required autoComplete="new-password" placeholder="Type it again" value={again} onChange={(e) => setAgain(e.target.value)} className={`${field} mb-4`} />
                <button disabled={busy || !password || !again} className="irms-shine flex w-full items-center justify-center gap-2 rounded-xl bg-navy py-3 font-semibold text-parchment transition-all hover:bg-gold hover:text-navy disabled:opacity-50">
                  {busy && <LoaderCircle size={18} className="animate-spin" />} Save new password
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
