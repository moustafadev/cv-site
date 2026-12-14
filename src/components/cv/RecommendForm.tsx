"use client";

import {useCallback, useEffect, useRef, useState} from "react";
import {useTranslations} from "next-intl";
import {RELATIONSHIPS} from "@/lib/testimonials";

type TurnstileApi = {
  render(el: HTMLElement, opts: {sitekey: string; theme?: string; size?: string; callback(token: string): void; "expired-callback"(): void}): string;
  reset(id: string): void;
  remove(id: string): void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileScript: Promise<void> | null = null;

function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  turnstileScript ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      turnstileScript = null;
      reject(new Error("turnstile_load_failed"));
    };
    document.head.appendChild(s);
  });
  return turnstileScript;
}

function useTurnstile(siteKey: string | null) {
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [token, setToken] = useState("");

  useEffect(() => {
    if (!siteKey || !ref.current) return;
    let cancelled = false;
    void loadTurnstile()
      .then(() => {
        if (cancelled || !ref.current || !window.turnstile) return;
        widgetId.current = window.turnstile.render(ref.current, {
          sitekey: siteKey,
          theme: "dark",
          size: "flexible",
          callback: setToken,
          "expired-callback": () => setToken("")
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [siteKey]);

  const reset = useCallback(() => {
    setToken("");
    if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
  }, []);

  return {ref, token, reset, required: Boolean(siteKey)};
}

const KNOWN_ERRORS = ["invalid_name", "invalid_body", "invalid_linkedin", "captcha_failed", "rate_limited", "testimonials_not_configured"];

export function RecommendForm({locale, turnstileSiteKey, linkedinUrl}: {locale: string; turnstileSiteKey: string | null; linkedinUrl: string}) {
  const t = useTranslations("recommend");
  const [form, setForm] = useState({name: "", role: "", company: "", linkedinUrl: "", relationship: "colleague", body: ""});
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const turnstile = useTurnstile(turnstileSiteKey);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({...f, [key]: value}));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/testimonials", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({...form, locale, website, turnstileToken: turnstile.token})
      });
      const json = (await res.json().catch(() => ({}))) as {ok?: boolean; error?: string};
      if (!res.ok || !json.ok) {
        setError(KNOWN_ERRORS.includes(json.error ?? "") ? t(`errors.${json.error}`) : t("errors.generic"));
        turnstile.reset();
        return;
      }
      setDone(true);
    } catch {
      setError(t("errors.generic"));
    } finally {
      setSending(false);
    }
  }

  const field =
    "w-full rounded-lg border border-white/12 bg-white/[0.03] px-3.5 py-2.5 text-[15px] text-white placeholder:text-white/35 focus:border-accent/60 focus:outline-none";
  const label = "mb-1.5 block text-sm text-white/60";

  if (done) {
    return (
      <div className="rounded-[20px] border border-accent/30 bg-accent/[0.07] p-7 md:p-9">
        <h2 className="font-display text-2xl font-semibold text-white">{t("thanksTitle")}</h2>
        <p className="mt-3 text-white/70">{t("thanksBody")}</p>
        <p className="mt-7 text-sm text-white/55">{t("alsoLinkedIn")}</p>
        <a
          href={`${linkedinUrl}/`}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-black transition hover:brightness-110"
        >
          {t("alsoLinkedInCta")} ↗
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="relative rounded-[20px] border border-white/10 bg-white/[0.02] p-6 md:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className={label}>{t("name")}</span>
          <input value={form.name} onChange={(e) => set("name", e.target.value)} className={field} maxLength={80} required />
        </label>
        <label className="block">
          <span className={label}>
            {t("role")} <span className="text-white/30">· {t("optional")}</span>
          </span>
          <input value={form.role} onChange={(e) => set("role", e.target.value)} className={field} maxLength={100} />
        </label>
        <label className="block">
          <span className={label}>
            {t("company")} <span className="text-white/30">· {t("optional")}</span>
          </span>
          <input value={form.company} onChange={(e) => set("company", e.target.value)} className={field} maxLength={100} />
        </label>
        <label className="block">
          <span className={label}>{t("relationship")}</span>
          <select value={form.relationship} onChange={(e) => set("relationship", e.target.value)} className={field}>
            {RELATIONSHIPS.map((r) => (
              <option key={r} value={r} className="bg-slate-900">
                {t(`relationships.${r}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="mt-5 block">
        <span className={label}>{t("linkedin")}</span>
        <input
          value={form.linkedinUrl}
          onChange={(e) => set("linkedinUrl", e.target.value.trim())}
          className={field}
          placeholder="https://www.linkedin.com/in/…"
          inputMode="url"
        />
        <span className="mt-1.5 block text-xs text-white/40">{t("linkedinHint")}</span>
      </label>

      <label className="mt-5 block">
        <span className={label}>{t("body")}</span>
        <textarea
          value={form.body}
          onChange={(e) => set("body", e.target.value)}
          className={`${field} resize-y`}
          rows={6}
          minLength={40}
          maxLength={1200}
          required
          dir="auto"
          placeholder={t("bodyPlaceholder")}
        />
        <span className="mt-1.5 block text-xs text-white/35">{form.body.trim().length} / 1200</span>
      </label>

      {/* Honeypot: off-screen for people, irresistible to bots. */}
      <input
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-px w-px opacity-0"
      />

      {turnstile.required ? <div ref={turnstile.ref} className="mt-5 min-h-[65px]" /> : null}
      {error ? <p className="mt-4 text-sm text-rose-300">{error}</p> : null}

      <button
        type="submit"
        disabled={sending || (turnstile.required && !turnstile.token)}
        className="mt-6 inline-flex rounded-full bg-accent px-7 py-3 text-sm font-semibold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {sending ? t("sending") : t("submit")}
      </button>
    </form>
  );
}
