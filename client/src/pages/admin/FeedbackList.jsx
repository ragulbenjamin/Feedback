import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Image as ImageIcon, MessageCircleReply, Search } from "lucide-react";
import { api, qs } from "../../api.js";
import { Stars } from "../../components/StarRating.jsx";
import { Empty, ErrorBox, Spinner, StatusBadge, fmtDate } from "../../components/ui.jsx";
import { PageTitle } from "./AdminLayout.jsx";
import FeedbackDrawer from "./FeedbackDrawer.jsx";

const FILTER_KEYS = ["status", "group", "rating", "date_from", "date_to", "search"];

export default function FeedbackList({ type, title }) {
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || ""]));
  const page = Number(params.get("page") || 1);
  const [statuses, setStatuses] = useState([]);
  const [groups, setGroups] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);
  const [searchText, setSearchText] = useState(filters.search);

  const query = qs({ type, ...filters, page });
  const load = useCallback(() => {
    setError("");
    api(`/admin/feedback/${query}`).then(setData).catch((e) => setError(e.message));
  }, [query]);

  useEffect(() => {
    api("/admin/statuses/").then(setStatuses).catch(() => {});
    api("/admin/category-groups/").then(setGroups).catch(() => {});
  }, []);
  useEffect(load, [load]);

  const setFilter = (k, v) => {
    const next = new URLSearchParams(params);
    v ? next.set(k, v) : next.delete(k);
    next.delete("page");
    setParams(next);
  };
  const clear = () => { setSearchText(""); setParams({}); };
  const hasFilters = FILTER_KEYS.some((k) => filters[k]);
  const totalPages = data ? Math.max(1, Math.ceil(data.count / 20)) : 1;

  return (
    <div>
      <PageTitle title={title} count={data?.count} />

      <div className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <form className="relative min-w-[14rem] flex-1" onSubmit={(e) => { e.preventDefault(); setFilter("search", searchText.trim()); }}>
          <input className="input rounded-full pr-12" placeholder="Search message, name or phone" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
          <button className="absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-chai-700 text-white hover:bg-chai-800" aria-label="Search">
            <Search className="h-4 w-4" />
          </button>
        </form>
        <select className="input w-auto" value={filters.status} onChange={(e) => setFilter("status", e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          {statuses.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
        </select>
        {type === "rating" ? (
          <select className="input w-auto" value={filters.rating} onChange={(e) => setFilter("rating", e.target.value)} aria-label="Rating">
            <option value="">All ratings</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>)}
          </select>
        ) : (
          <select className="input w-auto" value={filters.group} onChange={(e) => setFilter("group", e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {groups.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
          </select>
        )}
        <input type="date" className="input w-auto" value={filters.date_from} onChange={(e) => setFilter("date_from", e.target.value)} aria-label="From date" />
        <input type="date" className="input w-auto" value={filters.date_to} onChange={(e) => setFilter("date_to", e.target.value)} aria-label="To date" />
        {hasFilters && <button onClick={clear} className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">Clear</button>}
      </div>

      <ErrorBox>{error}</ErrorBox>
      {!data ? <Spinner className="mx-auto mt-16" /> : data.results.length === 0 ? (
        <div className="card"><Empty>No {title.toLowerCase()} found.</Empty></div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-cream-100 text-left text-xs font-semibold uppercase tracking-wide text-chai-800">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">{type === "rating" ? "Rating" : "Category"}</th>
                  <th className="px-4 py-3">Message</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.results.map((f) => (
                  <tr key={f.id} onClick={() => setOpenId(f.id)} className="cursor-pointer transition hover:bg-cream-50">
                    <td className="px-4 py-3 font-medium text-stone-500">{f.id}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {type === "rating" ? <Stars value={f.rating} /> : (
                        <><span className="font-medium text-stone-800">{f.category_name}</span><span className="block text-xs text-stone-400">{f.category_group_name}</span></>
                      )}
                    </td>
                    <td className="min-w-[14rem] max-w-md px-4 py-3">
                      <span className="line-clamp-2 text-stone-700">{f.message || <span className="text-stone-400">No comment</span>}</span>
                      <span className="mt-1 flex gap-2 text-xs text-stone-400">
                        {f.photo && <span className="inline-flex items-center gap-1"><ImageIcon className="h-3.5 w-3.5" /> Photo</span>}
                        {f.responses.length > 0 && <span className="inline-flex items-center gap-1 text-leaf-600"><MessageCircleReply className="h-3.5 w-3.5" /> Responded</span>}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-stone-600">{f.customer_name || f.customer_account?.name || "Anonymous"}<span className="block text-xs text-stone-400">{f.customer_phone}</span>{f.customer_account && <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 ring-1 ring-sky-100" title="Signed-in customer">✓ {f.customer_account.email || "Signed in"}</span>}</td>
                    <td className="px-4 py-3"><StatusBadge slug={f.status_slug} name={f.status_name} /></td>
                    <td className="whitespace-nowrap px-4 py-3 text-stone-500">{fmtDate(f.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-stone-100 px-4 py-3 text-sm text-stone-600">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button className="btn-ghost !px-2.5 !py-1.5" disabled={!data.previous} onClick={() => setParams((p) => { p.set("page", page - 1); return p; })} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
              <button className="btn-ghost !px-2.5 !py-1.5" disabled={!data.next} onClick={() => setParams((p) => { p.set("page", page + 1); return p; })} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
      )}

      {openId && <FeedbackDrawer id={openId} statuses={statuses} onClose={() => setOpenId(null)} onChanged={load} />}
    </div>
  );
}
