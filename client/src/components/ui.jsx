import { Loader2 } from "lucide-react";

export const STATUS_STYLES = {
  pending: "bg-amber-100 text-amber-800",
  "in-progress": "bg-sky-100 text-sky-800",
  resolved: "bg-leaf-100 text-leaf-700",
  rejected: "bg-stone-200 text-stone-700",
};

export const TYPE_STYLES = {
  rating: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  suggestion: "bg-leaf-50 text-leaf-700 ring-1 ring-leaf-100",
  complaint: "bg-red-50 text-red-700 ring-1 ring-red-200",
};


// Type names now come from the FeedbackType table; colours are keyed by slug, grey for any new type.
export function TypeBadge({ slug, name }) {
  return <span className={`chip ${TYPE_STYLES[slug] || "bg-stone-100 text-stone-700 ring-1 ring-stone-200"}`}>{name || slug}</span>;
}

export function StatusBadge({ slug, name }) {
  return <span className={`chip ${STATUS_STYLES[slug] || "bg-stone-100 text-stone-700"}`}>{name || slug}</span>;
}

export function Spinner({ className = "" }) {
  return <Loader2 className={`h-5 w-5 animate-spin text-chai-500 ${className}`} />;
}

export function ErrorBox({ children }) {
  if (!children) return null;
  return <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">{children}</div>;
}

export function Empty({ children }) {
  return <div className="py-12 text-center text-sm text-stone-500">{children}</div>;
}

export const fmtDate = (s) =>
  new Date(s).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
