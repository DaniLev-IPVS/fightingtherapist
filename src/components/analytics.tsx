"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { consentText } from "@/content/consent";
import { analyticsOn, getConsent, onConsentChange, setConsent, stopRecording, syncRecording, type Consent } from "@/lib/analytics";

const useConsent = () => useSyncExternalStore<Consent | null>(onConsentChange, getConsent, () => null);
const noop = () => () => {};
function visitorLang() {
  const asked = new URLSearchParams(window.location.search).get("lang");
  if (asked === "fr" || asked === "en") return asked;
  return navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en";
}

const button = "inline-flex min-h-11 flex-1 items-center justify-center rounded-[4px] border border-white/40 px-5 font-mono text-[12px] uppercase tracking-[0.12em] text-white transition-colors hover:border-white hover:bg-white/10 sm:flex-none";

/** Runs PostHog once the visitor accepts, and asks them the first time. Both choices look the same on purpose. */
export function Analytics() {
  const pathname = usePathname();
  const consent = useConsent();
  const lang = useSyncExternalStore(noop, visitorLang, () => "en" as const);

  useEffect(() => {
    if (analyticsOn && consent === "granted") void syncRecording();
  }, [consent, pathname]);
  useEffect(() => stopRecording, []);

  if (!analyticsOn || consent !== "pending") return null;
  const text = consentText[lang];
  return (
    <section
      lang={lang}
      aria-label={text.title}
      className="fixed inset-x-3 bottom-3 z-50 flex flex-col gap-3 rounded-[8px] border border-line-dark bg-charcoal p-4 text-off-white shadow-2xl sm:left-auto sm:right-5 sm:bottom-5 sm:max-w-[400px] sm:p-5"
      style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <p className="text-[15px] leading-snug text-mist">
        {text.body}{" "}
        <Link href="/privacy" className="text-white underline">{text.more}</Link>
      </p>
      <div className="flex gap-3">
        <button type="button" className={button} onClick={() => setConsent("denied")}>{text.decline}</button>
        <button type="button" className={button} onClick={() => setConsent("granted")}>{text.accept}</button>
      </div>
    </section>
  );
}

/** On the privacy page: see the current choice and change it. */
export function ConsentControl() {
  const consent = useConsent();
  if (!analyticsOn || !consent || consent === "pending") return null;
  const on = consent === "granted";
  return (
    <p>
      Visit statistics are {on ? "on" : "off"} in this browser.{" "}
      <button type="button" className="text-blue underline" onClick={() => setConsent(on ? "denied" : "granted")}>
        Turn them {on ? "off" : "on"}
      </button>
    </p>
  );
}
