"use client";

import {useCallback, useEffect, useState} from "react";
import type {Testimonial} from "@/lib/testimonials";

const fmt = (t: number) => (t ? new Date(t).toLocaleString() : "—");

export default function AdminTestimonialsPage() {
  const [state, setState] = useState<"loading" | "unauthorized" | "ready">("loading");
  const [configured, setConfigured] = useState(true);
  const [items, setItems] = useState<Testimonial[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/admin/testimonials", {credentials: "include"});
      if (res.status === 401) {
        setState("unauthorized");
        return;
      }
      const json = (await res.json()) as {ok: boolean; configured?: boolean; testimonials?: Testimonial[]; detail?: string; error?: string};
      if (!json.ok) {
        setError(json.detail || json.error || "Failed to load");
        return;
      }
      setConfigured(json.configured !== false);
      setItems(json.testimonials ?? []);
      setState("ready");
    } catch {
      setError("Network error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function setStatus(id: string, status: "approved" | "pending") {
    setBusy(id);
    try {
      const res = await fetch(`/api/admin/testimonials/${id}`, {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        credentials: "include",
        body: JSON.stringify({status})
      });
      if (res.ok) setItems((all) => all.map((i) => (i.id === id ? {...i, status} : i)));
      else setError("Could not save");
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this recommendation? This can't be undone.")) return;
    setBusy(id);
    try {
      const res = await fetch(`/api/admin/testimonials/${id}`, {method: "DELETE", credentials: "include"});
      if (res.ok || res.status === 404) setItems((all) => all.filter((i) => i.id !== id));
    } finally {
      setBusy(null);
    }
  }

  const pending = items.filter((i) => i.status === "pending");
  const approved = items.filter((i) => i.status === "approved");
  const btn = "rounded-md border border-slate-600 px-3 py-1.5 text-sm transition hover:border-sky-400 disabled:opacity-50";

  function Card({item}: {item: Testimonial}) {
    return (
      <li className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="font-medium text-slate-100">{item.name}</span>
          {item.role || item.company ? (
            <span className="text-slate-400">{[item.role, item.company].filter(Boolean).join(" · ")}</span>
          ) : null}
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">{item.relationship}</span>
          <span className="font-mono text-xs uppercase text-slate-500">{item.locale}</span>
          <span className="text-xs text-slate-500">· {fmt(item.createdAt)}</span>
          {item.linkedinUrl ? (
            <a href={item.linkedinUrl} target="_blank" rel="noreferrer" className="text-xs text-sky-300 hover:underline">
              LinkedIn ↗
            </a>
          ) : (
            <span className="text-xs text-amber-400/80">no LinkedIn</span>
          )}
        </div>
        <p dir="auto" className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">
          {item.body}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {item.status === "pending" ? (
            <button type="button" disabled={busy === item.id} onClick={() => void setStatus(item.id, "approved")} className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50">
              Approve & publish
            </button>
          ) : (
            <button type="button" disabled={busy === item.id} onClick={() => void setStatus(item.id, "pending")} className={btn}>
              Unpublish
            </button>
          )}
          <button type="button" disabled={busy === item.id} onClick={() => void remove(item.id)} className="rounded-md px-3 py-1.5 text-sm text-rose-300 hover:bg-rose-950/50 disabled:opacity-50">
            Delete
          </button>
        </div>
      </li>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-slate-100">
      <div className="container-page max-w-3xl">
        <a href="/admin" className="text-sm text-slate-400 hover:text-sky-300">
          ← Analytics
        </a>
        <h1 className="mt-1 text-2xl font-semibold text-brand-100">Recommendations</h1>
        <p className="mt-2 text-sm text-slate-400">
          Nothing reaches the CV page until you approve it. Share{" "}
          <a href="/recommend" target="_blank" rel="noreferrer" className="text-sky-300 hover:underline">
            /recommend
          </a>{" "}
          with people you worked with.
        </p>

        {state === "loading" ? <p className="mt-8 text-sm text-slate-400">Loading…</p> : null}
        {state === "unauthorized" ? (
          <p className="mt-8 text-sm text-slate-300">
            You&apos;re not logged in.{" "}
            <a href="/admin" className="text-sky-300 underline">
              Log in at /admin
            </a>
            .
          </p>
        ) : null}
        {state === "ready" && !configured ? (
          <p className="mt-8 rounded-xl border border-amber-800/80 bg-amber-950/40 p-4 text-sm text-amber-100">
            Storage isn&apos;t configured (D1).
          </p>
        ) : null}
        {error ? <p className="mt-4 rounded-md border border-rose-800 bg-rose-950/40 px-3 py-2 text-sm text-rose-200">{error}</p> : null}

        {state === "ready" && configured ? (
          <>
            <section className="mt-8">
              <h2 className="mb-3 text-lg font-semibold text-sky-200">
                Waiting for you {pending.length > 0 ? <span className="text-amber-300">({pending.length})</span> : null}
              </h2>
              {pending.length === 0 ? (
                <p className="text-sm text-slate-500">Nothing new.</p>
              ) : (
                <ul className="space-y-3">
                  {pending.map((item) => (
                    <Card key={item.id} item={item} />
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-10">
              <h2 className="mb-3 text-lg font-semibold text-sky-200">On the site ({approved.length})</h2>
              {approved.length === 0 ? (
                <p className="text-sm text-slate-500">None published yet — the section stays hidden until the first one.</p>
              ) : (
                <ul className="space-y-3">
                  {approved.map((item) => (
                    <Card key={item.id} item={item} />
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
