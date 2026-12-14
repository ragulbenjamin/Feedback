import { useState } from "react";
import { Star } from "lucide-react";

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

export default function StarRating({ value, onChange, size = "md", label, required }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value || 0;
  const px = size === "lg" ? "h-10 w-10" : "h-7 w-7";
  return (
    <div>
      {label && (
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-sm font-medium text-stone-700">
            {label} {required && <span className="text-red-500">*</span>}
          </span>
          <span className="text-xs font-medium text-chai-600">{LABELS[shown]}</span>
        </div>
      )}
      <div className="flex gap-1" role="radiogroup" aria-label={label} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onClick={() => onChange(value === n && !required ? null : n)}
            onMouseEnter={() => setHover(n)}
            className="rounded-md p-0.5 transition active:scale-90"
          >
            <Star className={`${px} transition ${n <= shown ? "fill-amber-400 text-amber-400" : "text-stone-300"}`} strokeWidth={1.5} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function Stars({ value }) {
  if (!value) return <span className="text-stone-400">—</span>;
  return (
    <span className="inline-flex items-center gap-0.5" title={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`h-3.5 w-3.5 ${n <= value ? "fill-amber-400 text-amber-400" : "text-stone-300"}`} />
      ))}
    </span>
  );
}
