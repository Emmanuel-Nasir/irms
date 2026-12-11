"use client";

import { useEffect, useState, type ReactNode } from "react";

export type HubTab = { key: string; label: string; roles?: string[]; render: () => ReactNode };

/**
 * Several related pages shown as tabs on one page (e.g. People: Students, Teachers…).
 * The open tab is kept in the address (?tab=…) so links and the back button work.
 * Super admins see every tab; others only those listing their role.
 */
export default function SectionHub({ tabs }: { tabs: HubTab[] }) {
  const [role, setRole] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => setRole(me?.role ?? ""));
  }, []);

  const visible = role === null ? [] : tabs.filter((t) => role === "SUPER_ADMIN" || !t.roles || t.roles.includes(role));

  useEffect(() => {
    if (!visible.length) return;
    const wanted = new URLSearchParams(window.location.search).get("tab");
    setActive((cur) => cur ?? (visible.some((t) => t.key === wanted) ? wanted : visible[0].key));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  function open(key: string) {
    setActive(key);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", key);
    url.searchParams.delete("add");
    window.history.replaceState(null, "", url.toString());
  }

  const current = visible.find((t) => t.key === active);

  return (
    <div className="min-h-screen bg-parchment">
      {visible.length > 1 && (
        <div className="sticky top-0 z-30 border-b border-navy/10 bg-parchment/90 px-4 py-2 backdrop-blur sm:px-8">
          <div role="tablist" className="flex gap-1 overflow-x-auto">
            {visible.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={t.key === active}
                onClick={() => open(t.key)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  t.key === active ? "bg-navy text-parchment shadow" : "text-navy/60 hover:bg-navy/5 hover:text-navy"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div key={active ?? "none"} className="irms-page-enter">{current?.render()}</div>
    </div>
  );
}
