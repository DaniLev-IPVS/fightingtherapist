"use server";

import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { db } from "@/lib/db";
import { createSession, destroySession, getSessionUser, hashToken } from "@/lib/auth/session";
import { hashPassword, verifyPassword, MIN_PASSWORD } from "@/lib/auth/password";
import { requireAdmin } from "@/lib/auth/dal";
import { addLeadNote, bumpCounter, deleteLead, isStatus, setLeadPhoto, setLeadStatus, updateLeadDetails } from "@/lib/crm";
import { GOALS } from "@/lib/leads";
import { isCounter, isStage, type Counter, type Stage } from "@/lib/pipeline";
import {
  LANDING_FIELDS,
  SALES_FIELDS,
  cantSwitchOn,
  getProduct,
  insertProduct,
  isClose,
  isGoal,
  isKind,
  removeProduct,
  slugTaken,
  slugify,
  setProductStatus,
  updateProduct,
  type ProductInput,
} from "@/lib/products";

import { addDevice, removeContact, removeDevice, saveContact, testDevice, testEmail, testText, type ContactKind, type DeviceInput } from "@/lib/alerts";
import { categoryNameTaken, createCategory, ensureLink, renameCategory, setCategoryArchived, setLinkArchived } from "@/lib/tracking";
import { KINDS, PLATFORMS, slugify as tagify, type Category } from "@/lib/utm";

export type FormState = { error?: string; fieldErrors?: Record<string, string>; ok?: boolean } | undefined;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Only same-site paths, so ?next= can't bounce people to another domain. */
const safeNext = (v: string) => (v.startsWith("/admin") && !v.startsWith("//") ? v : "/admin");

/* ── Sign-in ─────────────────────────────────────────── */

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = str(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  const [user] = await db()`
    select id, password_hash, must_change_password, temp_password_expires_at < now() as temp_expired
    from admin_users where email = ${email}`;
  const ok = await verifyPassword(password, (user?.password_hash as string | null) ?? null);
  if (!user || !ok) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return { error: "That email and password don't match." };
  }
  if (user.must_change_password && user.temp_expired) {
    return { error: "This temporary password has expired. Ask Daniel for a new one." };
  }
  await createSession(user.id as string);
  redirect(user.must_change_password ? "/admin/change-password" : safeNext(str(form, "next")));
}

export async function signOut() {
  await destroySession();
  redirect("/admin/login");
}

export async function setupPassword(_: FormState, form: FormData): Promise<FormState> {
  const token = str(form, "token");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password.length < MIN_PASSWORD) return { error: `Use at least ${MIN_PASSWORD} characters.` };
  if (password !== confirm) return { error: "The two passwords don't match." };
  const [user] = await db()`
    select id from admin_users where setup_token_hash = ${hashToken(token)} and setup_expires_at > now()`;
  if (!user) return { error: "This link has expired or was already used. Ask for a new invite." };
  await db()`
    update admin_users set password_hash = ${await hashPassword(password)}, setup_token_hash = null, setup_expires_at = null
    where id = ${user.id}`;
  await createSession(user.id as string);
  redirect("/admin");
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password.length < MIN_PASSWORD) return { error: `Use at least ${MIN_PASSWORD} characters.` };
  if (password !== confirm) return { error: "The two passwords don't match." };
  if (/^(12345|password|fightingtherapist)/i.test(password)) return { error: "Pick something harder to guess." };
  await db()`
    update admin_users
    set password_hash = ${await hashPassword(password)}, must_change_password = false, temp_password_expires_at = null
    where id = ${user.id}`;
  redirect("/admin");
}

/* ── CRM ─────────────────────────────────────────────── */

export async function updateLeadStatus(form: FormData) {
  const id = str(form, "id");
  const status = str(form, "status");
  if (!isStatus(status)) return;
  await setLeadStatus(id, status);
  revalidatePath("/admin", "layout");
}

/** Drag and drop on the board. */
export async function moveLead(id: string, stage: Stage) {
  if (!isStage(stage)) return;
  await setLeadStatus(id, stage);
  revalidatePath("/admin", "layout");
}

/** +1 / -1 on calls, follow-ups or follow-ups after the call. */
export async function bumpLead(id: string, counter: Counter, delta: 1 | -1, outcome?: "no_answer" | "answered") {
  if (!isCounter(counter) || (delta !== 1 && delta !== -1)) return;
  await bumpCounter(id, counter, delta, outcome);
  revalidatePath("/admin", "layout");
}

export async function bumpLeadForm(form: FormData) {
  const counter = str(form, "counter");
  const outcome = str(form, "outcome");
  if (!isCounter(counter)) return;
  await bumpLead(str(form, "id"), counter, str(form, "delta") === "-1" ? -1 : 1, outcome === "no_answer" || outcome === "answered" ? outcome : undefined);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const money = (v: string) => {
  const clean = v.replace(/[$,\s]/g, "");
  if (!clean) return { cents: null as number | null };
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 && n < 10_000_000 ? { cents: Math.round(n * 100) } : { error: "Enter an amount like 450 or 1200." };
};

export async function saveLeadDetails(_: FormState, form: FormData): Promise<FormState> {
  const id = str(form, "id");
  const name = str(form, "name");
  const email = str(form, "email").toLowerCase();
  const phone = str(form, "phone");
  const instagram = str(form, "instagram").replace(/^@/, "");
  const goal = str(form, "goal");
  const nextFollowUp = str(form, "next_follow_up");
  const monthly = money(str(form, "monthly"));
  const deal = money(str(form, "deal"));
  const fieldErrors: Record<string, string> = {};
  if (name.length < 2 || name.length > 120) fieldErrors.name = "Enter a name.";
  if (!EMAIL.test(email)) fieldErrors.email = "Enter an email like name@example.com.";
  if (phone && !/^[+()\-.\s\d]{7,25}$/.test(phone)) fieldErrors.phone = "Use digits, spaces, + or dashes.";
  if (instagram && !/^[\w.]{1,30}$/.test(instagram)) fieldErrors.instagram = "Just the handle, like zack.fights";
  if (!GOALS.some((g) => g.value === goal)) fieldErrors.goal = "Pick a goal.";
  if (nextFollowUp && !/^\d{4}-\d{2}-\d{2}$/.test(nextFollowUp)) fieldErrors.next_follow_up = "Pick a date.";
  if (monthly.error) fieldErrors.monthly = monthly.error;
  if (deal.error) fieldErrors.deal = deal.error;
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: "Fix the highlighted fields." };
  await updateLeadDetails(id, {
    name,
    email,
    phone: phone || null,
    instagram: instagram || null,
    goal,
    monthly_cents: monthly.cents ?? null,
    deal_cents: deal.cents ?? null,
    next_follow_up: nextFollowUp || null,
  });
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Photos arrive already resized to small JPEGs by the browser. */
export async function saveLeadPhoto(id: string, photo: string | null, thumb: string | null) {
  const ok = (v: string | null, max: number) => v === null || (v.startsWith("data:image/jpeg;base64,") && v.length <= max);
  if (!ok(photo, 200_000) || !ok(thumb, 20_000) || (photo === null) !== (thumb === null)) return { error: "That image couldn't be saved. Try a different photo." };
  await setLeadPhoto(id, photo, thumb);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function addNote(form: FormData) {
  const id = str(form, "id");
  await addLeadNote(id, str(form, "body"));
  revalidatePath(`/admin/leads/${id}`);
}

export async function removeLead(form: FormData) {
  await deleteLead(str(form, "id"));
  revalidatePath("/admin", "layout");
  redirect("/admin/leads");
}

/* ── Products ────────────────────────────────────────── */

export async function saveProduct(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = str(form, "id") || null;
  const title = str(form, "title");
  const slug = slugify(str(form, "slug") || title);
  const kindRaw = str(form, "kind");
  const kind = isKind(kindRaw) ? kindRaw : "pdf";
  const closeRaw = str(form, "close");
  const close = isClose(closeRaw) ? closeRaw : "contact";
  const goalRaw = str(form, "goal");
  const goal = isGoal(goalRaw) ? goalRaw : "other";
  const priceRaw = str(form, "price").replace(/[$,\s]/g, "");
  const fieldErrors: Record<string, string> = {};

  if (title.length < 3) fieldErrors.title = "Give it a title of at least 3 characters.";
  if (!slug) fieldErrors.slug = "Add a link name using letters and numbers.";
  else if (await slugTaken(slug, id ?? undefined)) fieldErrors.slug = "Another product already uses this link name.";
  let price_cents: number | null = null;
  if (close !== "free" && priceRaw) {
    const n = Number(priceRaw);
    if (!Number.isFinite(n) || n < 0 || n > 100000) fieldErrors.price = "Enter a price like 29 or 29.99.";
    else price_cents = Math.round(n * 100);
  }
  const status = str(form, "status") === "published" ? "published" : "draft";
  if (status === "published" && close === "buy" && price_cents == null) {
    fieldErrors.price = "Products sold with Buy need a price before they can be switched on.";
  }
  const fileUrl = str(form, "file_url");
  if (fileUrl && !/^https:\/\//.test(fileUrl)) fieldErrors.file_url = "Use a link that starts with https://";
  if (status === "published" && close === "free" && !fileUrl) {
    fieldErrors.file_url = "Free downloads need a file link before they can be switched on.";
  }
  const image = str(form, "image");
  if (image && !/^(https:\/\/|\/images\/)/.test(image)) fieldErrors.image = "Use an https:// link or a path starting with /images/";
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: "Fix the highlighted fields." };

  const pick = (prefix: string, fields: readonly { key: string }[]) =>
    Object.fromEntries(fields.map((f) => [f.key, str(form, `${prefix}.${f.key}`)]).filter(([, v]) => v));

  const input: ProductInput = {
    slug,
    title,
    kind,
    close,
    goal,
    access: close === "free" ? "free" : "paid",
    price_cents: close === "free" ? null : price_cents,
    currency: "CAD",
    price_note: str(form, "price_note") || null,
    status,
    summary: str(form, "summary") || null,
    image: image || null,
    sales_page: pick("sales", SALES_FIELDS),
    landing_page: pick("landing", LANDING_FIELDS),
    file_url: fileUrl || null,
  };

  const savedId = id ?? (await insertProduct(input));
  if (id) await updateProduct(id, input);
  revalidatePath("/admin/products", "layout");
  updateTag("products");
  if (!id) redirect(`/admin/products/${savedId}?saved=1`);
  return { ok: true };
}

/** On/off switch on the products list. */
export async function switchProduct(form: FormData) {
  await requireAdmin();
  const product = await getProduct(str(form, "id"));
  if (!product) return;
  const on = str(form, "on") === "1";
  if (on && cantSwitchOn(product)) return;
  await setProductStatus(product.id, on ? "published" : "draft");
  revalidatePath("/admin/products", "layout");
  updateTag("products");
}

/* ── New-lead alerts ── */

const isPushUrl = (v: unknown): v is string => typeof v === "string" && v.length < 1000 && v.startsWith("https://");

/** Canadian and US numbers can be typed any way; others need their + and country code. */
function phoneNumber(v: string) {
  const digits = v.replace(/\D/g, "");
  if (v.trim().startsWith("+")) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  const local = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(local) ? `+1${local}` : null;
}

export async function saveAlertContact(input: { kind: ContactKind; address: string; id?: string }): Promise<Saved> {
  await requireAdmin();
  const typed = String(input?.address ?? "").trim();
  if (input.kind !== "email" && input.kind !== "sms") return { error: "Reload the page and try again." };
  if (input.id != null && !UUID.test(input.id)) return { error: "Reload the page and try again." };
  const address = input.kind === "sms" ? phoneNumber(typed) : /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]{2,}$/.test(typed) && typed.length <= 254 ? typed.toLowerCase() : null;
  if (!address) return { error: input.kind === "sms" ? "Enter a phone number like 514-555-0100." : "Enter an email like name@example.com." };
  const error = await saveContact(input.kind, address, input.id);
  if (!error) revalidatePath("/admin/alerts");
  return { error };
}

export async function removeAlertContact(id: string): Promise<Saved> {
  await requireAdmin();
  if (UUID.test(id)) await removeContact(id);
  revalidatePath("/admin/alerts");
  return {};
}

export async function turnOnPhoneAlerts(d: DeviceInput): Promise<Saved> {
  await requireAdmin();
  if (!isPushUrl(d?.endpoint) || !/^[\w-]{20,200}=*$/.test(d.p256dh) || !/^[\w-]{10,100}=*$/.test(d.auth)) return { error: "This browser sent something unexpected. Try again." };
  try {
    await addDevice(d);
    return {};
  } catch (error) {
    console.error("[alerts] saving a device failed", error);
    return { error: "Couldn't save this device. Try again." };
  }
}

export async function turnOffPhoneAlerts(endpoint: string): Promise<Saved> {
  await requireAdmin();
  if (isPushUrl(endpoint)) await removeDevice(endpoint);
  return {};
}

export async function sendTestAlert(kind: ContactKind | "device", endpoint?: string): Promise<Saved> {
  await requireAdmin();
  try {
    if (kind === "email") await testEmail();
    else if (kind === "sms") await testText();
    else if (!isPushUrl(endpoint) || !(await testDevice(endpoint))) return { error: "The notification didn't go through. Turn alerts off and on again on this device." };
    return {};
  } catch (error) {
    console.error("[alerts] test failed", error);
    return { error: "The test didn't go through. Ask Daniel to check the alert settings." };
  }
}

/* ── Tracking ── */

type Saved = { error?: string };

export async function addCategory(input: { name: string; source: string; medium: string }): Promise<Saved & { category?: Category }> {
  await requireAdmin();
  const name = String(input.name ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 60 || !tagify(name)) return { error: "Give it a name between 2 and 60 characters." };
  if (!PLATFORMS.some((p) => p.value === input.source) || !KINDS.some((k) => k.value === input.medium)) return { error: "Pick where it is and what kind of link it is." };
  if (await categoryNameTaken(name)) return { error: "You already have a category with this name." };
  const category = await createCategory(name, input.source, input.medium);
  revalidatePath("/admin", "layout");
  return { category };
}

export async function editCategoryName(id: string, value: string): Promise<Saved> {
  await requireAdmin();
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!UUID.test(id)) return { error: "That category doesn't exist." };
  if (name.length < 2 || name.length > 60) return { error: "Give it a name between 2 and 60 characters." };
  if (await categoryNameTaken(name, id)) return { error: "You already have a category with this name." };
  await renameCategory(id, name);
  revalidatePath("/admin", "layout");
  return {};
}

/** Makes the tagged link for a page and category if it's new, and returns it. */
export async function trackedLink(input: { categoryId: string; path: string; note?: string }): Promise<Saved & { url?: string }> {
  await requireAdmin();
  const note = String(input.note ?? "").trim().replace(/\s+/g, " ").slice(0, 60) || null;
  if (note && !tagify(note)) return { error: "Use letters or numbers in the note." };
  const url = UUID.test(input.categoryId) ? await ensureLink(input.categoryId, String(input.path), note) : null;
  if (!url) return { error: "That page or category isn't available anymore. Refresh and try again." };
  revalidatePath("/admin/tracking", "layout");
  return { url };
}

/** Archive or bring back a category or a link. Archived ones keep counting. */
export async function archiveTracking(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  if (!UUID.test(id)) return;
  const archived = str(form, "archived") === "1";
  if (str(form, "what") === "category") await setCategoryArchived(id, archived);
  else await setLinkArchived(id, archived);
  revalidatePath("/admin", "layout");
}

export async function deleteProduct(form: FormData) {
  await removeProduct(str(form, "id"));
  revalidatePath("/admin/products", "layout");
  updateTag("products");
  redirect("/admin/products");
}
