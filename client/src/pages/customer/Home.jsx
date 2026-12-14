import { Link } from "react-router-dom";
import { ChevronRight, Lightbulb, MessageSquareWarning, Star } from "lucide-react";

const OPTIONS = [
  { to: "/rate", icon: Star, title: "Rate our shop", text: "Tea, food, cleanliness & service", tone: "bg-amber-100 text-amber-700" },
  { to: "/suggest", icon: Lightbulb, title: "Submit a suggestion", text: "New teas, snacks, prices or ideas", tone: "bg-leaf-100 text-leaf-700" },
  { to: "/report", icon: MessageSquareWarning, title: "Report an issue", text: "Service, quality or hygiene problems", tone: "bg-red-100 text-red-700" },
];

export default function Home() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-chai-900">How was your visit?</h1>
      <p className="mt-1 text-sm text-stone-600">Pick an option below. It takes less than a minute.</p>
      <div className="mt-6 space-y-3">
        {OPTIONS.map(({ to, icon: Icon, title, text, tone }) => (
          <Link key={to} to={to} className="card flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-lg active:scale-[.99]">
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${tone}`}>
              <Icon className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-stone-900">{title}</span>
              <span className="block text-sm text-stone-500">{text}</span>
            </span>
            <ChevronRight className="h-5 w-5 text-stone-400" />
          </Link>
        ))}
      </div>
      <p className="mt-8 text-center text-xs text-stone-400">Your feedback goes straight to the shop owner.</p>
    </div>
  );
}
