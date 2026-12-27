"use client";

import { useEffect, useId, useState, useTransition, type FormEvent } from "react";
import { removeAlertContact, saveAlertContact, sendTestAlert, turnOffPhoneAlerts, turnOnPhoneAlerts } from "@/app/admin/actions";
import type { AlertContact, ContactKind } from "@/lib/alerts";
import { btnGhost, btnPrimary, inputClass } from "./ui";

const keyBytes = (key: string) => {
  const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(key.length / 4) * 4, "="));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

const register = () => navigator.serviceWorker.register("/admin-sw.js", { scope: "/admin", updateViaCache: "none" });

/** Resolves once the worker is running: a phone can't subscribe before that. */
async function activeWorker() {
  await register();
  return navigator.serviceWorker.ready;
}

type State = "checking" | "off" | "on" | "blocked" | "install-iphone" | "unsupported";
type Message = { text: string; error?: boolean };

/** Turns new-lead notifications on or off for the device it's opened on. */
export function PhoneAlerts({ pushKey }: { pushKey: string | null }) {
  const [state, setState] = useState<State>("checking");
  const [endpoint, setEndpoint] = useState<string>();
  const [message, setMessage] = useState<Message>();
  const [pending, start] = useTransition();

  useEffect(() => {
    let gone = false;
    const check = async (): Promise<State> => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        // iPhones only offer notifications to pages opened from the home screen.
        const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
        return apple ? "install-iphone" : "unsupported";
      }
      if (Notification.permission === "denied") return "blocked";
      const sub = await (await register()).pushManager.getSubscription();
      if (!sub) return "off";
      if (!gone) setEndpoint(sub.endpoint);
      return "on";
    };
    check()
      .catch((): State => "unsupported")
      .then((s) => {
        if (!gone) setState(s);
      });
    return () => {
      gone = true;
    };
  }, []);

  const run = (job: () => Promise<Message | undefined>) =>
    start(async () => {
      setMessage(undefined);
      setMessage(await job().catch(() => ({ text: "That didn't work. Try again.", error: true })));
    });

  const turnOn = () =>
    run(async () => {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }
      const worker = await activeWorker();
      const sub = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(pushKey!) });
      const { p256dh = "", auth = "" } = sub.toJSON().keys ?? {};
      const { error } = await turnOnPhoneAlerts({ endpoint: sub.endpoint, p256dh, auth });
      if (error) {
        await sub.unsubscribe();
        return { text: error, error: true };
      }
      setEndpoint(sub.endpoint);
      setState("on");
    });

  const turnOff = () =>
    run(async () => {
      const sub = await (await register()).pushManager.getSubscription();
      if (sub) {
        await turnOffPhoneAlerts(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
      return undefined;
    });

  const test = () =>
    run(async () => {
      const { error } = await sendTestAlert("device", endpoint);
      return error ? { text: error, error: true } : { text: "Sent. It should show up in a few seconds." };
    });

  if (!pushKey) return <p className="text-[15px]">Phone notifications aren&apos;t connected yet.</p>;
  if (state === "checking") return <p className="text-[15px] text-steel">Checking this device…</p>;
  if (state === "install-iphone")
    return (
      <>
        <p className="text-[15px]">On an iPhone or iPad, put this page on the home screen first:</p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[15px]">
          <li>Tap the Share button in Safari.</li>
          <li>Tap &ldquo;Add to Home Screen&rdquo;, then &ldquo;Add&rdquo;.</li>
          <li>Open FT Leads from the home screen and sign in.</li>
          <li>Come back to Alerts and tap &ldquo;Turn on notifications&rdquo;.</li>
        </ol>
      </>
    );
  if (state === "unsupported") return <p className="text-[15px]">This browser can&apos;t show notifications. Open this page in Chrome or Safari.</p>;
  if (state === "blocked")
    return <p className="text-[15px]">Notifications are blocked for this site. Allow them in your phone or browser settings, then reload this page.</p>;

  return (
    <>
      <p className="text-[15px]">
        {state === "on" ? "Notifications are on. You'll get one for each new lead, with a tap to open it." : "Get a notification here each time a lead comes in. Turn it on once on each device you use."}
      </p>
      <div className="flex flex-wrap gap-2">
        {state === "on" ? (
          <>
            <button type="button" onClick={test} disabled={pending} className={btnPrimary}>Send a test</button>
            <button type="button" onClick={turnOff} disabled={pending} className={btnGhost}>Turn off here</button>
          </>
        ) : (
          <button type="button" onClick={turnOn} disabled={pending} className={btnPrimary}>{pending ? "Turning on…" : "Turn on notifications"}</button>
        )}
      </div>
      <Status message={message} />
    </>
  );
}

const COPY = {
  email: { label: "Email", add: "Add an email", placeholder: "name@example.com", type: "email", none: "No one is emailed about new leads.", waiting: "Emails aren't connected yet. They start once the email service is set up.", sent: "Sent. Check the inbox, and the spam folder the first time." },
  sms: { label: "Phone number", add: "Add a number", placeholder: "514-555-0100", type: "tel", none: "No one is texted about new leads.", waiting: "Texts aren't connected yet. They start once the text message service is set up.", sent: "Sent. The text should arrive within a minute." },
} as const;

/** +15145550100 as 514-555-0100. Numbers from other countries stay as they are. */
const shown = (kind: ContactKind, address: string) => (kind === "sms" ? address.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "$1-$2-$3") : address);

const textBtn = "min-h-11 px-2 text-[14px] font-semibold text-blue hover:underline disabled:opacity-60";

/** The emails or phone numbers told about new leads: add, edit, remove. */
export function AlertContacts({ kind, contacts, ready }: { kind: ContactKind; contacts: AlertContact[]; ready: boolean }) {
  const copy = COPY[kind];
  const [editing, setEditing] = useState<string>();
  const [message, setMessage] = useState<Message>();
  const [pending, start] = useTransition();

  const run = (job: () => Promise<{ error?: string }>, done?: string) =>
    start(async () => {
      const { error } = await job().catch(() => ({ error: "That didn't work. Try again." }));
      setMessage(error ? { text: error, error: true } : done ? { text: done } : undefined);
    });

  return (
    <>
      {!ready && <p className="rounded-[8px] bg-amber-50 p-3 text-[14px] text-amber-800">{copy.waiting}</p>}
      {contacts.length === 0 ? (
        <p className="text-[15px] text-steel">{copy.none}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {contacts.map((c) => (
            <li key={c.id} className="py-1">
              {editing === c.id ? (
                <ContactForm kind={kind} id={c.id} value={shown(kind, c.address)} onDone={() => setEditing(undefined)} />
              ) : (
                <div className="flex flex-wrap items-center gap-x-1">
                  <span className="min-w-0 flex-1 break-words text-[15px]">{shown(kind, c.address)}</span>
                  <button type="button" className={textBtn} disabled={pending} onClick={() => setEditing(c.id)} aria-label={`Edit ${shown(kind, c.address)}`}>Edit</button>
                  <button type="button" className={`${textBtn} text-red-700`} disabled={pending} onClick={() => run(() => removeAlertContact(c.id))} aria-label={`Remove ${shown(kind, c.address)}`}>Remove</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <ContactForm kind={kind} />
      {ready && contacts.length > 0 && (
        <button type="button" disabled={pending} className={`${btnGhost} self-start`} onClick={() => run(() => sendTestAlert(kind), copy.sent)}>
          {pending ? "Working…" : "Send a test"}
        </button>
      )}
      <Status message={message} />
    </>
  );
}

/** Adds a new address, or edits the one with `id`. */
function ContactForm({ kind, id, value = "", onDone }: { kind: ContactKind; id?: string; value?: string; onDone?: () => void }) {
  const copy = COPY[kind];
  const field = useId();
  const [address, setAddress] = useState(value);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  function submit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await saveAlertContact({ kind, address, id }).catch(() => ({ error: "That didn't work. Try again." }));
      setError(r.error);
      if (r.error) return;
      if (!id) setAddress("");
      onDone?.();
    });
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-1.5 py-1">
      <label htmlFor={field} className="text-[14px] font-semibold text-charcoal">{id ? copy.label : copy.add}</label>
      <div className="flex flex-wrap gap-2">
        <input
          id={field}
          type={copy.type}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder={copy.placeholder}
          autoFocus={!!id}
          aria-invalid={!!error}
          aria-describedby={error ? `${field}-error` : undefined}
          className={`${inputClass} w-auto min-w-0 flex-1 basis-[180px]`}
        />
        <button type="submit" disabled={pending || !address.trim()} className={btnPrimary}>{pending ? "Saving…" : id ? "Save" : "Add"}</button>
        {id && <button type="button" onClick={onDone} className={btnGhost}>Cancel</button>}
      </div>
      {error && <p id={`${field}-error`} role="alert" className="text-[13px] text-red-700">{error}</p>}
    </form>
  );
}

const Status = ({ message }: { message?: Message }) => (
  <p role="status" className={`text-[14px] ${message?.error ? "text-red-700" : "text-steel"} ${message ? "" : "hidden"}`}>{message?.text}</p>
);
