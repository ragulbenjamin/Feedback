import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CalendarDays, Lightbulb, MessageSquare, Star } from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../../api.js";
import { Stars } from "../../components/StarRating.jsx";
import { Empty, ErrorBox, Spinner, StatusBadge, TypeBadge, fmtDate } from "../../components/ui.jsx";
import { PageTitle } from "./AdminLayout.jsx";

const AVG_LABELS = [
  ["rating", "Overall"],
  ["tea_rating", "Tea quality"],
  ["food_rating", "Food quality"],
  ["cleanliness_rating", "Cleanliness"],
  ["service_rating", "Service"],
];
const STAR_COLORS = ["#dc2626", "#f97316", "#eab308", "#84cc16", "#16a34a"];

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api("/admin/dashboard/").then(setD).catch((e) => setError(e.message)); }, []);

  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!d) return <Spinner className="mx-auto mt-20" />;

  const kpis = [
    { label: "Total feedback", value: d.total, icon: MessageSquare, tone: "bg-cream-200 text-chai-700" },
    { label: "Average rating", value: d.averages.rating ?? "—", suffix: d.averages.rating ? "/ 5" : "", icon: Star, tone: "bg-amber-100 text-amber-700" },
    { label: "Suggestions", value: d.by_type.suggestion, icon: Lightbulb, tone: "bg-leaf-100 text-leaf-700", to: "/admin/suggestions" },
    { label: "Open complaints", value: d.open_complaints, icon: AlertTriangle, tone: "bg-red-100 text-red-700", to: "/admin/complaints?status=pending" },
    { label: "Today", value: d.today, icon: CalendarDays, tone: "bg-sky-100 text-sky-700" },
  ];
  const dist = Object.entries(d.rating_distribution).map(([star, count]) => ({ star: `${star}★`, count }));

  return (
    <div>
      <PageTitle title="Dashboard" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {kpis.map(({ label, value, suffix, icon: Icon, tone, to }) => {
          const body = (
            <>
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></span>
              <p className="mt-3 text-sm text-stone-500">{label}</p>
              <p className="text-2xl font-bold text-stone-900">{value} <span className="text-sm font-medium text-stone-400">{suffix}</span></p>
            </>
          );
          return to ? (
            <Link key={label} to={to} className="card p-4 transition hover:shadow-lg">{body}</Link>
          ) : (
            <div key={label} className="card p-4">{body}</div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card p-5">
          <h2 className="font-semibold text-stone-900">Average ratings</h2>
          <div className="mt-4 space-y-4">
            {AVG_LABELS.map(([k, label]) => {
              const v = d.averages[k];
              return (
                <div key={k}>
                  <div className="flex justify-between text-sm"><span className="text-stone-600">{label}</span><span className="font-semibold">{v ?? "—"}</span></div>
                  <div className="mt-1 h-2 rounded-full bg-cream-200"><div className="h-2 rounded-full bg-amber-400" style={{ width: `${((v || 0) / 5) * 100}%` }} /></div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold text-stone-900">Rating distribution</h2>
          <div className="mt-4 h-52">
            <ResponsiveContainer>
              <BarChart data={dist}>
                <XAxis dataKey="star" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} width={30} />
                <Tooltip cursor={{ fill: "#f8f1e5" }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                  {dist.map((_, i) => <Cell key={i} fill={STAR_COLORS[i]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold text-stone-900">By status</h2>
          <ul className="mt-4 space-y-2">
            {d.by_status.map((s) => (
              <li key={s.slug} className="flex items-center justify-between"><StatusBadge slug={s.slug} name={s.name} /><span className="font-semibold">{s.count}</span></li>
            ))}
          </ul>
          <h2 className="mt-6 font-semibold text-stone-900">By category</h2>
          <ul className="mt-3 space-y-2">
            {d.by_group.length === 0 && <li className="text-sm text-stone-500">No data yet</li>}
            {d.by_group.map((g) => (
              <li key={g.group} className="flex justify-between text-sm"><span className="text-stone-600">{g.name}</span><span className="font-semibold">{g.count}</span></li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card mt-6 p-5">
        <h2 className="font-semibold text-stone-900">Latest feedback</h2>
        {d.recent.length === 0 ? <Empty>No feedback yet. Share your QR code with customers!</Empty> : (
          <ul className="mt-3 divide-y divide-stone-100">
            {d.recent.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <TypeBadge slug={f.feedback_type} name={f.feedback_type_name} />
                {f.rating ? <Stars value={f.rating} /> : <span className="text-sm font-medium text-stone-700">{f.category_name}</span>}
                <span className="min-w-0 flex-1 truncate text-sm text-stone-600">{f.message || "—"}</span>
                <StatusBadge slug={f.status_slug} name={f.status_name} />
                <span className="text-xs text-stone-400">{fmtDate(f.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
