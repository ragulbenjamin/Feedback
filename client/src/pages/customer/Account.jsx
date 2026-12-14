import { useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { Lightbulb, LogOut, MessageCircleReply, MessageSquareWarning, Star } from "lucide-react";
import { api } from "../../api.js";
import { Stars } from "../../components/StarRating.jsx";
import { Empty, ErrorBox, Spinner, StatusBadge, TypeBadge, fmtDate } from "../../components/ui.jsx";
import { useCustomer } from "./customerAuth.jsx";

const ACTIONS = [
  { to: "/rate", icon: Star, label: "Rate", tone: "bg-amber-100 text-amber-700" },
  { to: "/suggest", icon: Lightbulb, label: "Suggest", tone: "bg-leaf-100 text-leaf-700" },
  { to: "/report", icon: MessageSquareWarning, label: "Report", tone: "bg-red-100 text-red-700" },
];

export default function Account() {
  const { customer, signOut } = useCustomer();
  const loc = useLocation();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (customer) api("/customer/feedback/").then(setItems).catch((e) => setError(e.message));
  }, [customer]);

  if (customer === undefined) return <Spinner className="mx-auto mt-16" />;
  if (!customer) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;

  const open = items?.filter((f) => !["resolved", "rejected"].includes(f.status_slug)).length ?? 0;
  const replied = items?.filter((f) => f.responses.length).length ?? 0;

  return (
    <div className="space-y-5">
      <div className="card flex items-center gap-4 p-5">
        {customer.avatar_url ? (
          <img src={customer.avatar_url} alt="" referrerPolicy="no-referrer" className="h-14 w-14 rounded-full object-cover" />
        ) : (
          <span className="grid h-14 w-14 place-items-center rounded-full bg-chai-700 text-xl font-bold text-white">
            {(customer.name || customer.email || "?")[0].toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold text-chai-900">{customer.name || "Welcome!"}</p>
          <p className="truncate text-sm text-stone-500">{customer.email}</p>
          {customer.providers?.length > 0 && <p className="text-xs text-stone-400">Signed in with {customer.providers.join(" & ")}</p>}
        </div>
        <button onClick={signOut} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100" aria-label="Sign out" title="Sign out">
          <LogOut className="h-5 w-5" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[["Total", items?.length ?? "–"], ["Open", items ? open : "–"], ["Replied", items ? replied : "–"]].map(([l, v]) => (
          <div key={l} className="card p-3 text-center">
            <p className="text-2xl font-bold text-chai-900">{v}</p>
            <p className="text-xs text-stone-500">{l}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {ACTIONS.map(({ to, icon: Icon, label, tone }) => (
          <Link key={to} to={to} className="card flex flex-col items-center gap-1.5 p-3 text-sm font-semibold text-stone-700 transition hover:shadow-lg">
            <span className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></span>
            {label}
          </Link>
        ))}
      </div>

      <section>
        <h2 className="mb-3 font-semibold text-chai-900">My feedback</h2>
        <ErrorBox>{error}</ErrorBox>
        {!items ? !error && <Spinner className="mx-auto mt-6" /> : items.length === 0 ? (
          <div className="card"><Empty>Nothing yet. Your ratings, ideas and reports will show here.</Empty></div>
        ) : (
          <ul className="space-y-3">
            {items.map((f) => (
              <li key={f.id} className="card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <TypeBadge slug={f.feedback_type} name={f.feedback_type_name} />
                  {f.category_name && <span className="text-sm font-medium text-stone-700">{f.category_name}</span>}
                  <span className="ml-auto"><StatusBadge slug={f.status_slug} name={f.status_name} /></span>
                </div>
                {f.rating && <div className="mt-2"><Stars value={f.rating} /></div>}
                {f.message && <p className="mt-2 whitespace-pre-wrap text-sm text-stone-700">{f.message}</p>}
                {f.photo && <img src={f.photo} alt="Your upload" className="mt-2 max-h-40 rounded-xl object-cover" />}
                <p className="mt-2 text-xs text-stone-400">{fmtDate(f.created_at)}</p>
                {f.responses.map((r) => (
                  <div key={r.id} className="mt-3 rounded-xl bg-leaf-50 p-3 text-sm ring-1 ring-leaf-100">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-leaf-700"><MessageCircleReply className="h-3.5 w-3.5" /> Reply from the shop</p>
                    <p className="mt-1 whitespace-pre-wrap text-stone-800">{r.response}</p>
                    <p className="mt-1 text-xs text-stone-400">{fmtDate(r.responded_at)}</p>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
