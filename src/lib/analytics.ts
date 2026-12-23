import type { PostHog } from "posthog-js";

/**
 * PostHog, in Zack's own account. Nothing loads, and nothing is stored or sent, until the
 * visitor accepts in the consent banner. Without a key in the environment all of this is off.
 * Never pass form answers, names, emails or phone numbers to track().
 */
const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
export const analyticsOn = Boolean(KEY);

/* ── The visitor's choice ── */

export type Consent = "granted" | "denied" | "pending";
const STORE_KEY = "ft_analytics_consent";
const listeners = new Set<() => void>();
/** Used when the browser blocks storage, so the choice at least holds until the page closes. */
let memory: Consent = "pending";

export function getConsent(): Consent {
  try {
    const v = window.localStorage.getItem(STORE_KEY);
    if (v === "granted" || v === "denied") return v;
  } catch {
    /* storage blocked */
  }
  return memory;
}

export function onConsentChange(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function setConsent(choice: "granted" | "denied") {
  if (choice === "denied") forget();
  memory = choice;
  try {
    window.localStorage.setItem(STORE_KEY, choice);
  } catch {
    /* storage blocked */
  }
  if (choice === "granted") client?.opt_in_capturing({ captureEventName: false });
  for (const l of listeners) l();
}

/** Stop and remove what PostHog stored in this browser. */
function forget() {
  client?.stopSessionRecording();
  client?.opt_out_capturing();
  try {
    for (const store of [window.localStorage, window.sessionStorage]) {
      for (const k of Object.keys(store)) if (k.startsWith(`ph_${KEY}`)) store.removeItem(k);
    }
    const name = `ph_${KEY}_posthog`;
    const root = window.location.hostname.split(".").slice(-2).join(".");
    for (const domain of ["", `; domain=.${root}`]) document.cookie = `${name}=; max-age=0; path=/${domain}`;
  } catch {
    /* storage blocked */
  }
}

/* ── PostHog itself ── */

let client: PostHog | null = null;
let loading: Promise<PostHog | null> | null = null;

const isAdmin = (path: string) => path === "/admin" || path.startsWith("/admin/");
/** Pages with a form are never recorded. */
const canRecord = (path: string) => !isAdmin(path) && !/^\/(contact|go|programs\/.+)(\/|$)/.test(path);

function load() {
  if (!KEY || getConsent() !== "granted") return Promise.resolve(null);
  loading ??= import("posthog-js")
    .then(({ default: posthog }) => {
      if (getConsent() !== "granted") {
        loading = null;
        return null;
      }
      posthog.init(KEY, {
        api_host: HOST,
        person_profiles: "identified_only",
        capture_pageview: "history_change",
        capture_pageleave: true,
        // Click positions could give away which answer was picked in the application.
        capture_heatmaps: false,
        capture_dead_clicks: false,
        disable_surveys: true,
        // Started by syncRecording() on pages without a form.
        disable_session_recording: true,
        session_recording: { maskAllInputs: true },
        before_send: (event) => (getConsent() === "granted" && !isAdmin(window.location.pathname) ? event : null),
      });
      client = posthog;
      // Someone who declined earlier and has now accepted.
      if (posthog.has_opted_out_capturing()) posthog.opt_in_capturing({ captureEventName: false });
      return posthog;
    })
    .catch(() => {
      loading = null;
      return null;
    });
  return loading;
}

/** Load PostHog if the visitor accepted, and record only where recording is allowed. */
export async function syncRecording() {
  const posthog = await load();
  if (!posthog) return;
  if (getConsent() === "granted" && canRecord(window.location.pathname)) posthog.startSessionRecording();
  else posthog.stopSessionRecording();
}

export function stopRecording() {
  client?.stopSessionRecording();
}

type Form = { form: "basic" | "application" | "interactive"; page_type: string; offer?: string; lang?: string };
type Events = {
  "form started": Form;
  "application step reached": Form & { step: number; step_id: string };
  "form sent": Form;
};

export function track<E extends keyof Events>(event: E, properties: Events[E]) {
  void load().then((posthog) => posthog?.capture(event, properties));
}
