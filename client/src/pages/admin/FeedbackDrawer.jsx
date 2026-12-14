import { Fragment, useEffect, useState } from "react";
import { Send, X } from "lucide-react";
import { api } from "../../api.js";
import { Stars } from "../../components/StarRating.jsx";
import { ErrorBox, Spinner, StatusBadge, TypeBadge, fmtDate } from "../../components/ui.jsx";

const ASPECTS = [["tea_rating", "Tea quality"], ["food_rating", "Food quality"], ["cleanliness_rating", "Cleanliness"], ["service_rating", "Service"]];

export default function FeedbackDrawer({ id, statuses, onClose, onChanged }) {
  const [f, setF] = useState(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { api(`/admin/feedback/${id}/`).then(setF).catch((e) => setError(e.message)); }, [id]);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function changeStatus(statusId) {
    setBusy(true); setError("");
    try { setF(await api(`/admin/feedback/${id}/`, { method: "PATCH", body: { status: Number(statusId) } })); onChanged(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function sendReply(e) {
    e.preventDefault();
    if (!reply.trim()) return;
    setBusy(true); setError("");
    try {
      const r = await api(`/admin/feedback/${id}/response/`, { method: "POST", body: { response: reply.trim() } });
      setF({ ...f, responses: [...f.responses, r] });
      setReply("");
      onChanged();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-chai-900/40 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-lg flex-col bg-cream-50 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
          <h2 className="text-lg font-bold text-chai-900">Feedback #{id}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        {!f ? <div className="p-6"><ErrorBox>{error}</ErrorBox>{!error && <Spinner className="mx-auto mt-10" />}</div> : (
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            <div className="card space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <TypeBadge slug={f.feedback_type} name={f.feedback_type_name} />
                {f.category_name && <span className="chip bg-cream-200 text-chai-800">{f.category_name} · {f.category_group_name}</span>}
                <StatusBadge slug={f.status_slug} name={f.status_name} />
              </div>
              <p className="text-xs text-stone-500">{fmtDate(f.created_at)} · {f.customer_name || "Anonymous"} {f.customer_phone && `· ${f.customer_phone}`}</p>
              {f.customer_account && (
                <p className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-800 ring-1 ring-sky-100">
                  Signed-in customer: <b>{f.customer_account.name || "—"}</b> {f.customer_account.email && `(${f.customer_account.email})`}. They can see your replies in their account.
                </p>
              )}
              {f.rating && (
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-cream-50 p-3 text-sm">
                  <span className="font-medium">Overall</span><Stars value={f.rating} />
                  {ASPECTS.map(([k, l]) => <Fragment key={k}><span className="text-stone-600">{l}</span><Stars value={f[k]} /></Fragment>)}
                </div>
              )}
              <p className="whitespace-pre-wrap text-stone-800">{f.message || <span className="text-stone-400">No comment</span>}</p>
              {f.photo && <a href={f.photo} target="_blank" rel="noreferrer"><img src={f.photo} alt="Customer upload" className="max-h-72 w-full rounded-xl object-cover" /></a>}
            </div>

            <div className="card p-4">
              <label className="label" htmlFor="st">Status</label>
              <select id="st" className="input" value={f.status || ""} disabled={busy} onChange={(e) => changeStatus(e.target.value)}>
                {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>

            <div className="card p-4">
              <h3 className="font-semibold text-stone-900">Responses</h3>
              {f.responses.length === 0 && <p className="mt-2 text-sm text-stone-500">No response yet.</p>}
              <ul className="mt-3 space-y-3">
                {f.responses.map((r) => (
                  <li key={r.id} className="rounded-xl bg-leaf-50 p-3 text-sm ring-1 ring-leaf-100">
                    <p className="whitespace-pre-wrap text-stone-800">{r.response}</p>
                    <p className="mt-1 text-xs text-stone-500">{r.responded_by || "Owner"} · {fmtDate(r.responded_at)}</p>
                  </li>
                ))}
              </ul>
              <form onSubmit={sendReply} className="mt-3 space-y-2">
                <textarea className="input" rows={3} placeholder="Write a response…" value={reply} onChange={(e) => setReply(e.target.value)} />
                <button className="btn-primary" disabled={busy || !reply.trim()}><Send className="h-4 w-4" /> Add response</button>
              </form>
            </div>
            <ErrorBox>{error}</ErrorBox>
          </div>
        )}
      </div>
    </div>
  );
}
