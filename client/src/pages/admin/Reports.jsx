import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, qs } from "../../api.js";
import { Empty, ErrorBox, Spinner, TypeBadge } from "../../components/ui.jsx";
import { PageTitle } from "./AdminLayout.jsx";

const PERIODS = [["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"]];

function bucketLabel(iso, period) {
  const d = new Date(iso + "T00:00:00");
  if (period === "monthly") return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  return (period === "weekly" ? "Wk of " : "") + d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function downloadCsv(report) {
  const head = ["Period", "Total", "Ratings", "Suggestions", "Complaints", "Resolved", "Avg rating"];
  const rows = report.series.map((r) => [r.bucket, r.total, r.ratings, r.suggestions, r.complaints, r.resolved, r.avg_rating ?? ""]);
  const csv = [head, ...rows].map((r) => r.join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = `feedback-${report.period}-${report.date_from}-to-${report.date_to}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Reports() {
  const [period, setPeriod] = useState("daily");
  const [range, setRange] = useState({ date_from: "", date_to: "" });
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setReport(null); setError("");
    api(`/admin/reports/${qs({ period, ...range })}`).then(setReport).catch((e) => setError(e.message));
  }, [period, range]);

  const chart = report?.series.map((r) => ({ ...r, label: bucketLabel(r.bucket, period) })) || [];
  const t = report?.totals;

  return (
    <div>
      <PageTitle title="Reports">
        <div className="inline-flex rounded-xl bg-white p-1 ring-1 ring-stone-200">
          {PERIODS.map(([k, l]) => (
            <button key={k} onClick={() => setPeriod(k)} className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${period === k ? "bg-chai-700 text-white" : "text-stone-600 hover:bg-cream-100"}`}>{l}</button>
          ))}
        </div>
        <input type="date" className="input w-auto" value={range.date_from} onChange={(e) => setRange({ ...range, date_from: e.target.value })} aria-label="From date" />
        <input type="date" className="input w-auto" value={range.date_to} onChange={(e) => setRange({ ...range, date_to: e.target.value })} aria-label="To date" />
        {(range.date_from || range.date_to) && <button onClick={() => setRange({ date_from: "", date_to: "" })} className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">Clear</button>}
        {report && <button className="btn-ghost" onClick={() => downloadCsv(report)}><Download className="h-4 w-4" /> CSV</button>}
      </PageTitle>

      <ErrorBox>{error}</ErrorBox>
      {!report ? !error && <Spinner className="mx-auto mt-16" /> : (
        <>
          <p className="-mt-3 mb-4 text-sm text-stone-500">{report.date_from} → {report.date_to}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[["Total", t.total], ["Overall", t.rating], ["Tea", t.tea_rating], ["Food", t.food_rating], ["Cleanliness", t.cleanliness_rating], ["Service", t.service_rating]].map(([l, v], i) => (
              <div key={l} className="card p-4">
                <p className="text-xs text-stone-500">{i === 0 ? "Total feedback" : `Avg ${l}`}</p>
                <p className="mt-1 text-xl font-bold text-stone-900">{v ?? "—"}{i > 0 && v ? <span className="text-sm text-amber-500"> ★</span> : null}</p>
              </div>
            ))}
          </div>

          <section className="card mt-6 p-5">
            <h2 className="font-semibold text-stone-900">Feedback over time</h2>
            {chart.length === 0 ? <Empty>No feedback in this period.</Empty> : (
              <div className="mt-4 h-80">
                <ResponsiveContainer>
                  <ComposedChart data={chart}>
                    <CartesianGrid vertical={false} stroke="#efe1c8" />
                    <XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis yAxisId="c" allowDecimals={false} fontSize={12} tickLine={false} axisLine={false} width={30} />
                    <YAxis yAxisId="r" orientation="right" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} fontSize={12} tickLine={false} axisLine={false} width={30} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar isAnimationActive={false} yAxisId="c" dataKey="ratings" name="Ratings" stackId="a" fill="#fbbf24" />
                    <Bar isAnimationActive={false} yAxisId="c" dataKey="suggestions" name="Suggestions" stackId="a" fill="#3f8f4a" />
                    <Bar isAnimationActive={false} yAxisId="c" dataKey="complaints" name="Complaints" stackId="a" fill="#dc2626" radius={[4, 4, 0, 0]} />
                    <Line isAnimationActive={false} yAxisId="r" dataKey="avg_rating" name="Avg rating" stroke="#7c4a1e" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="card overflow-hidden">
              <h2 className="px-5 pt-5 font-semibold text-stone-900">Period summary</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-cream-100 text-left text-xs font-semibold uppercase text-chai-800">
                    <tr><th className="px-4 py-2.5">Period</th><th className="px-4 py-2.5">Total</th><th className="px-4 py-2.5">Sugg.</th><th className="px-4 py-2.5">Compl.</th><th className="px-4 py-2.5">Resolved</th><th className="px-4 py-2.5">Avg ★</th></tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {chart.map((r) => (
                      <tr key={r.bucket}><td className="whitespace-nowrap px-4 py-2.5">{r.label}</td><td className="px-4 py-2.5 font-semibold">{r.total}</td><td className="px-4 py-2.5">{r.suggestions}</td><td className="px-4 py-2.5">{r.complaints}</td><td className="px-4 py-2.5">{r.resolved}</td><td className="px-4 py-2.5">{r.avg_rating ?? "—"}</td></tr>
                    ))}
                  </tbody>
                </table>
                {chart.length === 0 && <Empty>No data</Empty>}
              </div>
            </section>

            <section className="card overflow-hidden">
              <h2 className="px-5 pt-5 font-semibold text-stone-900">Category-wise</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-cream-100 text-left text-xs font-semibold uppercase text-chai-800">
                    <tr><th className="px-4 py-2.5">Category</th><th className="px-4 py-2.5">Type</th><th className="px-4 py-2.5">Count</th><th className="px-4 py-2.5">Resolved</th></tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {report.categories.map((c) => (
                      <tr key={c.name + c.type}>
                        <td className="px-4 py-2.5">{c.name}<span className="block text-xs text-stone-400">{c.group_name}</span></td>
                        <td className="px-4 py-2.5"><TypeBadge slug={c.type} name={c.type_name} /></td>
                        <td className="px-4 py-2.5 font-semibold">{c.count}</td>
                        <td className="px-4 py-2.5">{c.resolved}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {report.categories.length === 0 && <Empty>No data</Empty>}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
