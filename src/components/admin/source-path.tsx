import { useId } from "react";
import { cn } from "@/components/ui";
import { sourceLabel, sourcePath } from "@/lib/source";

/**
 * Where a lead came from: the platform's logo, then where on it ("Bio", "Comment", "Ad").
 * The platform is named when the detail is unknown, or always with `full`.
 */
export function SourcePath({ source, detail, full, className }: { source: string; detail: string | null; full?: boolean; className?: string }) {
  const path = sourcePath(source, detail);
  return (
    <span title={path} className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <PlatformLogo source={source} />
      <span className="sr-only">{path}</span>
      <span aria-hidden="true" className="truncate">{full ? path : (detail ?? sourceLabel(source))}</span>
    </span>
  );
}

const line = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Brand marks in their own colours, readable on the white cards and the dark pages. */
function PlatformLogo({ source }: { source: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      {MARKS[source] ?? MARKS.other}
    </svg>
  );
}

const MARKS: Record<string, React.ReactNode> = {
  instagram: <Instagram />,
  tiktok: (
    <>
      <rect width="24" height="24" rx="6" fill="#000" />
      {[["#25f4ee", -0.6], ["#fe2c55", 0.6], ["#fff", 0]].map(([fill, d]) => (
        <path key={fill} fill={fill as string} transform={`translate(${d} ${d})`} d="M12.6 4.5h2.5c.2 2 1.5 3.4 3.4 3.6v2.5c-1.3 0-2.4-.4-3.4-1.1v5.1a4.9 4.9 0 1 1-4.9-4.9l.6.1v2.6a2.3 2.3 0 1 0 1.8 2.2z" />
      ))}
    </>
  ),
  facebook: (
    <>
      <circle cx="12" cy="12" r="12" fill="#0866ff" />
      <path fill="#fff" d="M16.7 15.5l.5-3.5h-3.3V9.8c0-1 .5-1.9 2-1.9h1.5v-3s-1.4-.2-2.7-.2c-2.7 0-4.5 1.6-4.5 4.6V12H7.1v3.5h3.1v8.4a12 12 0 0 0 3.7 0v-8.4z" />
    </>
  ),
  youtube: (
    <>
      <rect y="3.5" width="24" height="17" rx="4.8" fill="#f03" />
      <path fill="#fff" d="M9.6 8.4v7.2l6.2-3.6z" />
    </>
  ),
  google: (
    <>
      <path fill="#4285f4" d="M23.5 12.3c0-.9-.1-1.5-.2-2.2H12v4.1h6.6a5.7 5.7 0 0 1-2.4 3.7v3h3.9c2.2-2.1 3.4-5.1 3.4-8.6z" />
      <path fill="#34a853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.8-3a7.2 7.2 0 0 1-10.8-3.8h-4v3.1A12 12 0 0 0 12 24z" />
      <path fill="#fbbc05" d="M5.4 14.3a7.4 7.4 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8z" />
      <path fill="#ea4335" d="M12 4.8c2.3 0 3.8 1 4.7 1.8l3.4-3.3A12 12 0 0 0 1.4 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z" />
    </>
  ),
  email: <path {...line} d="M3 5.5h18v13H3zM3.5 6l8.5 7 8.5-7" />,
  // Another website: a globe.
  referral: <path {...line} d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18" />,
  // Typed the address: a pointer.
  direct: <path {...line} d="M5 4l14 6.5-6 2-2.2 6z" />,
  // A tagged link from somewhere else: a chain link.
  other: <path {...line} d="M10 14a4 4 0 0 0 5.7 0l3.5-3.5a4 4 0 0 0-5.7-5.7L12 6.3M14 10a4 4 0 0 0-5.7 0l-3.5 3.5a4 4 0 0 0 5.7 5.7L12 17.7" />,
};

/** The gradient needs its own id each time: a copy inside a hidden element would blank the others. */
function Instagram() {
  const id = useId();
  return (
    <>
      <defs>
        <radialGradient id={id} cx="0.27" cy="1.05" r="1.15">
          <stop offset="0.1" stopColor="#fd5" />
          <stop offset="0.5" stopColor="#ff543e" />
          <stop offset="0.8" stopColor="#c837ab" />
          <stop offset="1" stopColor="#7a3fd1" />
        </radialGradient>
      </defs>
      <rect width="24" height="24" rx="6" fill={`url(#${id})`} />
      <rect x="4.2" y="4.2" width="15.6" height="15.6" rx="4.6" fill="none" stroke="#fff" strokeWidth="1.9" />
      <circle cx="12" cy="12" r="3.7" fill="none" stroke="#fff" strokeWidth="1.9" />
      <circle cx="16.6" cy="7.4" r="1.15" fill="#fff" />
    </>
  );
}
