import "server-only";
import { sendNotification } from "web-push";
import { site } from "@/content/site";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { programLabel } from "@/lib/leads";
import { sourcePath } from "@/lib/source";

/** Tells Zack about each new lead: emails through Resend, texts from our Quo number (or Twilio), and a notification on every device that asked for one. */

export type ContactKind = "email" | "sms";
export type AlertContact = { id: string; kind: ContactKind; address: string };

const emailFrom = () => process.env.LEAD_ALERT_FROM ?? `${site.name} <leads@fightingtherapist.com>`;

const vapid = () => {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  return publicKey && privateKey ? { subject: `mailto:${site.email}`, publicKey, privateKey } : null;
};

type TextService = { name: string; request: (to: string, text: string) => [url: string, init: RequestInit] };

/** Who sends the texts: our Quo number when its keys are set, otherwise Twilio. To move to Twilio, set its keys and remove Quo's. */
function textService(): TextService | null {
  const { QUO_API_KEY, QUO_PHONE_NUMBER_ID, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM } = process.env;
  if (QUO_API_KEY && QUO_PHONE_NUMBER_ID) {
    return {
      name: "Quo",
      request: (to, text) => [
        "https://api.quo.com/messages",
        {
          // Quo takes the key as is, without "Bearer".
          headers: { Authorization: QUO_API_KEY, "Quo-Api-Version": "2026-03-30", "Content-Type": "application/json" },
          // One person per request: several in `to` would start a group chat.
          body: JSON.stringify({ from: QUO_PHONE_NUMBER_ID, to: [to], content: text }),
        },
      ],
    };
  }
  if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN && TWILIO_FROM) {
    return {
      name: "Twilio",
      request: (to, text) => [
        `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          headers: { Authorization: `Basic ${Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString("base64")}` },
          body: new URLSearchParams({ To: to, From: TWILIO_FROM, Body: text }),
        },
      ],
    };
  }
  return null;
}

const addresses = async (kind: ContactKind) =>
  (await db()`select address from alert_contacts where kind = ${kind} order by created_at`).map((r) => r.address as string);

/** What the alerts page shows. */
export async function alertSetup() {
  await requireAdmin();
  const contacts = (await db()`select id, kind, address from alert_contacts order by created_at`) as AlertContact[];
  return { contacts, emailReady: Boolean(process.env.RESEND_API_KEY), smsReady: Boolean(textService()), pushKey: vapid()?.publicKey ?? null };
}

export type NewLead = { id: string; name: string; email: string; phone: string | null; goal: string; message: string | null; source: string; sourceDetail: string | null; created_at: string; /** Set when someone who already has a card filled a form again. */ again?: string };

type Email = { subject: string; text: string; html: string; replyTo?: string };

/** `key` stops Resend from sending the same alert twice when we retry. */
async function sendEmail(mail: Email, key: string) {
  const to = await addresses("email");
  if (!to.length) return;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY is not set");
  const body = JSON.stringify({ from: emailFrom(), to, subject: mail.subject, text: mail.text, html: mail.html, reply_to: mail.replyTo });
  for (let attempt = 1; ; attempt++) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": key },
      body,
      signal: AbortSignal.timeout(10_000),
    }).catch((e: Error) => e);
    if (res instanceof Response && res.ok) return;
    const temporary = res instanceof Error || res.status === 429 || res.status >= 500;
    if (temporary && attempt < 3) {
      await new Promise((r) => setTimeout(r, attempt * 1500));
      continue;
    }
    throw new Error(res instanceof Error ? res.message : `Resend answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
}

/** One text per number. A text can't be un-sent, so only a "slow down" answer is retried. */
async function sendTexts(text: string) {
  const to = await addresses("sms");
  if (!to.length) return;
  const service = textService();
  if (!service) throw new Error("No text service is set up: add the Quo or the Twilio keys");
  const send = async (number: string) => {
    for (let attempt = 1; ; attempt++) {
      const [url, init] = service.request(number, text);
      const res = await fetch(url, { ...init, method: "POST", signal: AbortSignal.timeout(10_000) });
      if (res.ok) return;
      if (res.status !== 429 || attempt === 3) throw new Error(`${service.name} answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  };
  // One wrong number doesn't stop the others.
  const failed = (await Promise.allSettled(to.map(send))).filter((r) => r.status === "rejected");
  if (failed.length) throw new Error(failed.map((f) => String(f.reason)).join(" | "));
}

const toronto = (at: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", ...options }).format(new Date(at));

/** The layout Daniel asked for: name, interest, source, then when the lead came in (Toronto time). */
export const leadText = (lead: NewLead) =>
  [
    lead.again ? "A lead filled the form again!" : "You have a new Lead!",
    lead.name.replace(/\s+/g, " "),
    programLabel(lead.goal),
    sourcePath(lead.source, lead.sourceDetail),
    "",
    `${toronto(lead.created_at, { dateStyle: "medium" })} | ${toronto(lead.created_at, { timeStyle: "short" })}`,
  ].join("\n");

type Device = { id: string; endpoint: string; p256dh: string; auth: string };
type Push = { title: string; body: string; url: string; tag: string };

/** Sends to each device and forgets the ones that were switched off or uninstalled. Returns how many got it. */
async function sendPush(devices: Device[], push: Push) {
  const vapidDetails = vapid();
  if (!vapidDetails) throw new Error("VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are not set");
  const results = await Promise.all(
    devices.map(async (d) => {
      try {
        await sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(push), {
          vapidDetails,
          TTL: 86_400,
          urgency: "high",
          timeout: 10_000,
        });
        return true;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db()`delete from push_devices where id = ${d.id}`;
        else console.error("[alerts] push failed", status ?? error);
        return false;
      }
    }),
  );
  return results.filter(Boolean).length;
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function leadEmail(lead: NewLead): Email {
  const link = `${site.url}/admin/leads/${lead.id}`;
  const rows: [string, string, string?][] = [
    ["Program", programLabel(lead.goal)],
    ["Came from", sourcePath(lead.source, lead.sourceDetail)],
    ...(lead.phone ? [["Phone", lead.phone, `tel:${lead.phone.replace(/[^\d+]/g, "")}`] as [string, string, string]] : []),
    ["Email", lead.email, `mailto:${lead.email}`],
    ...(lead.message ? [["Message", lead.message] as [string, string]] : []),
  ];
  const cells = rows
    .map(([label, value, href]) => {
      const shown = escape(value).replace(/\n/g, "<br>");
      return `<tr><td style="padding:8px 16px 8px 0;color:#5b6673;vertical-align:top;white-space:nowrap">${label}</td><td style="padding:8px 0;color:#0e1a2b">${href ? `<a href="${escape(href)}" style="color:#1f5fae">${shown}</a>` : shown}</td></tr>`;
    })
    .join("");
  return {
    // Names come from a public form, so keep line breaks out of the subject.
    subject: `${lead.again ? "Filled the form again" : "New lead"}: ${lead.name.replace(/\s+/g, " ")}, ${programLabel(lead.goal)}`,
    replyTo: lead.email,
    text: `${lead.name} filled a form on the site${lead.again ? " again" : ""}.\n\n${rows.map(([l, v]) => `${l}: ${v}`).join("\n")}\n\nOpen the lead: ${link}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#0e1a2b;max-width:560px"><h1 style="font-size:22px;margin:0 0 12px">${escape(lead.name)}</h1><table style="border-collapse:collapse;font-size:16px">${cells}</table><p style="margin:20px 0 0"><a href="${link}" style="display:inline-block;background:#1f5fae;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:4px;font-weight:bold">Open the lead</a></p></div>`,
  };
}

/** Public: runs after a form is saved. A failed alert is logged and never affects the visitor or the other alert. */
export async function alertNewLead(lead: NewLead) {
  const results = await Promise.allSettled([
    sendEmail(leadEmail(lead), `lead-${lead.again ?? lead.id}`),
    sendTexts(leadText(lead)),
    (async () => {
      const devices = (await db()`select id, endpoint, p256dh, auth from push_devices`) as Device[];
      if (!devices.length) return;
      await sendPush(devices, {
        title: `${lead.again ? "Filled the form again" : "New lead"}: ${lead.name}`,
        body: `${programLabel(lead.goal)}\nFrom ${sourcePath(lead.source, lead.sourceDetail)}`,
        url: `/admin/leads/${lead.id}`,
        tag: lead.id,
      });
    })(),
  ]);
  for (const r of results) if (r.status === "rejected") console.error("[alerts] new lead alert failed", lead.id, r.reason);
}

/* ── The alerts page ── */

export const MAX_CONTACTS = 10;

/** Adds an address, or changes the one with `id`. Returns why it couldn't, if so. */
export async function saveContact(kind: ContactKind, address: string, id?: string): Promise<string | undefined> {
  await requireAdmin();
  const sql = db();
  const others = (await sql`select id, address from alert_contacts where kind = ${kind}`).filter((c) => c.id !== id);
  if (others.some((c) => c.address === address)) return "That one is already on the list.";
  if (id) await sql`update alert_contacts set address = ${address} where id = ${id} and kind = ${kind}`;
  else if (others.length >= MAX_CONTACTS) return `You can have up to ${MAX_CONTACTS}. Remove one first.`;
  else await sql`insert into alert_contacts (kind, address) values (${kind}, ${address}) on conflict do nothing`;
}

export async function removeContact(id: string) {
  await requireAdmin();
  await db()`delete from alert_contacts where id = ${id}`;
}

export async function testText() {
  await requireAdmin();
  await sendTexts("This is Fighting Therapist Leads Texts, you will get lead texts from here.");
}

export type DeviceInput = { endpoint: string; p256dh: string; auth: string };

export async function addDevice(d: DeviceInput) {
  const user = await requireAdmin();
  await db()`
    insert into push_devices (user_id, endpoint, p256dh, auth) values (${user.id}, ${d.endpoint}, ${d.p256dh}, ${d.auth})
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`;
}

export async function removeDevice(endpoint: string) {
  await requireAdmin();
  await db()`delete from push_devices where endpoint = ${endpoint}`;
}

/** Sends a test to one device only, so testing doesn't buzz everyone. */
export async function testDevice(endpoint: string) {
  await requireAdmin();
  const devices = (await db()`select id, endpoint, p256dh, auth from push_devices where endpoint = ${endpoint}`) as Device[];
  return (await sendPush(devices, { title: "Test: lead alerts work", body: "New leads will show up like this.", url: "/admin/leads", tag: "test" })) > 0;
}

export async function testEmail() {
  await requireAdmin();
  await sendEmail(
    { subject: "Test: lead alerts work", text: "New leads will be emailed to this address.", html: "<p>New leads will be emailed to this address.</p>" },
    `test-${crypto.randomUUID()}`,
  );
}
