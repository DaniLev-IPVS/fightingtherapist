"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { addCategory, editCategoryName, trackedLink } from "@/app/admin/actions";
import { btnGhost, btnPrimary, inputClass } from "@/components/admin/ui";
import { cn } from "@/components/ui";
import { KINDS, PLATFORMS, kindLabel, platformLabel, type Category } from "@/lib/utm";

/**
 * Copies text that is still being fetched. Safari only allows a copy right after the click,
 * so it gets a promise to fill in; other browsers wait and copy.
 */
async function copyLater(text: Promise<string>) {
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })) })]);
      return true;
    } catch {
      /* fall through */
    }
  }
  try {
    await navigator.clipboard.writeText(await text);
    return true;
  } catch {
    return false;
  }
}

/** Makes (or finds) the tagged link and copies it. */
function useTrackedCopy() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ url?: string; copied?: boolean; error?: string; name?: string }>({});
  function copy(category: Category, path: string, note?: string) {
    setResult({});
    start(async () => {
      const made = trackedLink({ categoryId: category.id, path, note }).catch(() => ({ error: "That didn't work. Check your connection and try again.", url: undefined }));
      const copied = await copyLater(made.then((r) => (r.url ? r.url : Promise.reject(new Error("no link")))));
      const r = await made;
      setResult(r.url ? { url: r.url, copied, name: category.name } : { error: r.error });
    });
  }
  return { pending, result, copy, clear: () => setResult({}) };
}

function Result({ result }: { result: ReturnType<typeof useTrackedCopy>["result"] }) {
  return (
    <div aria-live="polite">
      {result.error && <p className="text-[14px] text-red-700">{result.error}</p>}
      {result.url && (
        <div className="flex flex-col gap-1.5 rounded-[6px] bg-emerald-50 p-3 text-[14px] text-emerald-900">
          <p className="font-semibold">{result.copied ? `Copied. Use this link for ${result.name}.` : `Link made for ${result.name}. Select it and copy:`}</p>
          <p className="select-all break-all font-mono text-[12px] leading-relaxed">{result.url}</p>
        </div>
      )}
    </div>
  );
}

/** New place traffic comes from. Picking where and what kind fills in the UTM source and medium. */
export function CategoryForm({ onAdded, onCancel }: { onAdded?: (c: Category) => void; onCancel?: () => void }) {
  const id = useId();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    e.stopPropagation();
    const form = e.currentTarget;
    const f = new FormData(form);
    start(async () => {
      const r = await addCategory({ name: String(f.get("name")), source: String(f.get("source")), medium: String(f.get("medium")) });
      setError(r.error);
      if (r.category) {
        form.reset();
        onAdded?.(r.category);
      }
    });
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5 text-[14px] font-semibold text-charcoal">
          Name
          <input name="name" required maxLength={60} placeholder="Joe's podcast" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} className={cn(inputClass, "font-normal")} />
        </label>
        <label className="flex flex-col gap-1.5 text-[14px] font-semibold text-charcoal">
          Where is it?
          <select name="source" required defaultValue="" className={cn(inputClass, "font-normal")}>
            <option value="" disabled>Choose one</option>
            {PLATFORMS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-[14px] font-semibold text-charcoal">
          What kind of link?
          <select name="medium" required defaultValue="" className={cn(inputClass, "font-normal")}>
            <option value="" disabled>Choose one</option>
            {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </label>
      </div>
      {error && <p id={`${id}-err`} role="alert" className="text-[14px] text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={btnPrimary}>{pending ? "Adding…" : "Add category"}</button>
        {onCancel && <button type="button" onClick={onCancel} className={btnGhost}>Cancel</button>}
      </div>
    </form>
  );
}

/** "New category" button that opens the form in place. */
export function NewCategory() {
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={cn(btnGhost, "self-start")}>New category</button>;
  return (
    <div className="w-full rounded-[6px] border border-line bg-off-white p-4">
      <CategoryForm onAdded={() => setOpen(false)} onCancel={() => setOpen(false)} />
    </div>
  );
}

/** The Copy button on every page link: pick where the link will go and it's tagged, saved and copied. */
export function CopyTracked({ path, page, categories, className, label = "Copy" }: { path: string; page: string; categories: Category[]; className?: string; label?: string }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState("");
  const [plain, setPlain] = useState(false);
  const { pending, result, copy, clear } = useTrackedCopy();

  function show() {
    clear();
    setNote("");
    setPlain(false);
    setAdding(false);
    setOpen(true);
    dialog.current?.showModal();
  }

  return (
    <>
      <button type="button" onClick={show} className={className} aria-label={label === "Copy" ? `Copy a link to the ${page}` : undefined}>{label}</button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        aria-labelledby={`${id}-title`}
        className="m-auto max-h-[88dvh] w-[min(560px,calc(100vw-32px))] overflow-y-auto rounded-[12px] bg-paper p-0 text-left text-charcoal shadow-2xl backdrop:bg-ink/70"
      >
        {open && (
          <div className="flex flex-col gap-5 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 id={`${id}-title`} className="text-[22px] font-bold">Where will you share this link?</h2>
                <p className="text-[14px] text-steel">{page}</p>
              </div>
              <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line hover:border-charcoal/40">
                <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </button>
            </div>

            <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
              <span>Note <span className="font-normal text-steel">(optional, to tell two links in the same place apart)</span></span>
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={60} placeholder="Knee video, January" className={cn(inputClass, "font-normal")} />
            </label>

            {categories.length > 0 && (
              <ul className="flex flex-col gap-2">
                {categories.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setPlain(false);
                        copy(c, path, note);
                      }}
                      className="flex min-h-12 w-full items-center justify-between gap-3 rounded-[6px] border border-line px-4 py-2 text-left transition-colors hover:border-blue hover:bg-blue-wash disabled:opacity-60"
                    >
                      <span className="flex flex-col">
                        <span className="font-semibold">{c.name}</span>
                        <span className="text-[13px] text-steel">{kindLabel(c.medium)}</span>
                      </span>
                      <span className="font-mono text-[11.5px] uppercase tracking-[0.1em] text-blue">Copy</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <Result result={result} />

            {adding ? (
              <div className="rounded-[6px] border border-line bg-off-white p-4">
                <CategoryForm
                  onCancel={() => setAdding(false)}
                  onAdded={(c) => {
                    setAdding(false);
                    copy(c, path, note);
                  }}
                />
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button type="button" onClick={() => setAdding(true)} className={btnGhost}>New category</button>
                <button
                  type="button"
                  className="min-h-11 text-[14px] text-steel underline hover:text-charcoal"
                  onClick={() => {
                    clear();
                    void copyLater(Promise.resolve(new URL(path, window.location.origin).toString())).then(setPlain);
                  }}
                >
                  {plain ? "Copied without tracking" : "Copy without tracking"}
                </button>
              </div>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}

export type PageGroup = { label: string; pages: { path: string; label: string }[] };

/** On the UTM tab: choose a page and a category, get the link. */
export function LinkMaker({ groups, categories }: { groups: PageGroup[]; categories: Category[] }) {
  const { pending, result, copy } = useTrackedCopy();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const category = categories.find((c) => c.id === f.get("category"));
    if (category) copy(category, String(f.get("path")), String(f.get("note")));
  }
  const label = "flex flex-col gap-1.5 text-[14px] font-semibold text-charcoal";
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-3 md:grid-cols-3">
        <label className={label}>
          Page
          <select name="path" required defaultValue="" className={cn(inputClass, "font-normal")}>
            <option value="" disabled>Choose a page</option>
            {groups.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.pages.map((p) => <option key={p.path} value={p.path}>{g.label}: {p.label}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className={label}>
          Category
          <select name="category" required defaultValue="" className={cn(inputClass, "font-normal")}>
            <option value="" disabled>Choose where it goes</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className={label}>
          <span>Note <span className="font-normal text-steel">(optional)</span></span>
          <input name="note" maxLength={60} placeholder="Knee video, January" className={cn(inputClass, "font-normal")} />
        </label>
      </div>
      <div><button type="submit" disabled={pending || !categories.length} className={btnPrimary}>{pending ? "Making it…" : "Make and copy link"}</button></div>
      <Result result={result} />
    </form>
  );
}

/** Category name with a pencil. The tags in the link stay the same, so shared links keep working. */
export function CategoryName({ category }: { category: Category }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  if (!editing) {
    return (
      <div className="flex flex-col">
        <h2 className="flex items-center gap-1 text-[20px] font-bold text-charcoal">
          {category.name}
          <button type="button" onClick={() => setEditing(true)} aria-label={`Rename ${category.name}`} className="grid h-9 w-9 place-items-center rounded-full text-steel hover:bg-off-white hover:text-charcoal">
            <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true"><path d="M3 13l.6-2.9L10.5 3.2l2.3 2.3-6.9 6.9L3 13z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
          </button>
        </h2>
        <p className="text-[14px] text-steel">{PLATFORMS.some((p) => p.value === category.source) ? `${platformLabel(category.source)}, ${kindLabel(category.medium).toLowerCase()}` : kindLabel(category.medium)}</p>
      </div>
    );
  }
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("name"));
        start(async () => {
          const r = await editCategoryName(category.id, name);
          setError(r.error);
          if (!r.error) setEditing(false);
        });
      }}
    >
      <input name="name" defaultValue={category.name} maxLength={60} aria-label="Category name" autoFocus className={cn(inputClass, "w-[240px]")} />
      <button type="submit" disabled={pending} className={btnPrimary}>Save</button>
      <button type="button" onClick={() => setEditing(false)} className={btnGhost}>Cancel</button>
      {error && <p role="alert" className="w-full text-[14px] text-red-700">{error}</p>}
    </form>
  );
}
