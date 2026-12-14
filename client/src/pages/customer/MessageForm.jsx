import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Camera, RotateCw, Send, X } from "lucide-react";
import { ErrorBox, Spinner } from "../../components/ui.jsx";
import { api } from "../../api.js";
import FormShell, { ContactFields } from "./FormShell.jsx";
import { useCustomer } from "./customerAuth.jsx";

const COPY = {
  suggestion: {
    title: "Submit a suggestion",
    subtitle: "Got an idea? We read every one.",
    question: "What would you like to suggest?",
    placeholder: "e.g. Please add cardamom tea and onion samosa",
    button: "Send suggestion",
  },
  complaint: {
    title: "Report an issue",
    subtitle: "Sorry something went wrong. Tell us and we'll fix it.",
    question: "What happened?",
    placeholder: "Please describe the problem",
    button: "Report issue",
  },
};

export default function MessageForm({ type }) {
  const copy = COPY[type];
  const nav = useNavigate();
  const [categories, setCategories] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [category, setCategory] = useState(null);
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState(null);
  const { customer } = useCustomer();
  const [name, setName] = useState(customer?.name || "");
  const [phone, setPhone] = useState("");
  // prefill the name once the signed-in customer has loaded
  useEffect(() => { if (customer?.name) setName((n) => n || customer.name); }, [customer]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);

  useEffect(() => {
    setLoadFailed(false);
    api(`/categories/?type=${type}`)
      .then(setCategories)
      .catch(() => setLoadFailed(true));
  }, [type, reload]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  function pickPhoto(e) {
    const f = e.target.files?.[0];
    if (f && f.size > 5 * 1024 * 1024) return setError("Photo must be 5 MB or smaller.");
    setError("");
    setPhoto(f || null);
  }

  async function submit(e) {
    e.preventDefault();
    if (!category) return setError("Please choose a category.");
    if (!message.trim()) return setError("Please write a few words.");
    setBusy(true);
    setError("");
    const fd = new FormData();
    fd.append("feedback_type", type);
    fd.append("category", category);
    fd.append("message", message.trim());
    fd.append("customer_name", name);
    fd.append("customer_phone", phone);
    if (photo) fd.append("photo", photo);
    try {
      await api("/feedback/", { method: "POST", body: fd });
      nav("/thank-you", { replace: true, state: { type } });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const accent = type === "complaint" ? "peer-checked:bg-red-600 peer-checked:ring-red-600" : "peer-checked:bg-leaf-600 peer-checked:ring-leaf-600";

  return (
    <FormShell title={copy.title} subtitle={copy.subtitle}>
      <form onSubmit={submit} className="space-y-4">
        <div className="card p-5">
          <p className="label">Category <span className="text-red-500">*</span></p>
          {loadFailed ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700 ring-1 ring-red-200">
              Couldn't load categories. Check your connection.
              <button type="button" onClick={() => setReload((n) => n + 1)} className="inline-flex shrink-0 items-center gap-1 font-semibold hover:underline">
                <RotateCw className="h-4 w-4" /> Retry
              </button>
            </div>
          ) : !categories ? (
            <Spinner />
          ) : (
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <label key={c.id} className="cursor-pointer">
                  <input type="radio" name="category" className="peer sr-only" checked={category === c.id} onChange={() => setCategory(c.id)} />
                  <span className={`block rounded-full bg-cream-100 px-3.5 py-2 text-sm font-medium text-stone-700 ring-1 ring-stone-200 transition peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-chai-500 ${accent}`}>
                    {c.name}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>
        <div className="card p-5">
          <label className="label" htmlFor="msg">{copy.question} <span className="text-red-500">*</span></label>
          <textarea id="msg" rows={4} className="input" value={message} onChange={(e) => setMessage(e.target.value)} placeholder={copy.placeholder} maxLength={2000} />
          <p className="mt-1 text-right text-xs text-stone-400">{message.length}/2000</p>
        </div>
        {type === "complaint" && (
          <div className="card p-5">
            <p className="label">Photo <span className="font-normal text-stone-400">(optional)</span></p>
            {preview ? (
              <div className="relative">
                <img src={preview} alt="Selected" className="max-h-56 w-full rounded-xl object-cover" />
                <button type="button" onClick={() => setPhoto(null)} className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white" aria-label="Remove photo">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-stone-300 px-4 py-6 text-sm text-stone-500 transition hover:border-chai-400 hover:bg-cream-50">
                <Camera className="h-7 w-7 text-chai-500" />
                Tap to take or upload a photo
                <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={pickPhoto} />
              </label>
            )}
          </div>
        )}
        {customer && <p className="text-center text-xs text-stone-500">Signed in as <b>{customer.name || customer.email}</b>. Track this in <Link to="/account" className="font-semibold text-chai-700 hover:underline">My account</Link>.</p>}
        <ContactFields {...{ name, phone, setName, setPhone }} />
        <ErrorBox>{error}</ErrorBox>
        <button className={`btn w-full py-3.5 text-base text-white ${type === "complaint" ? "bg-red-600 hover:bg-red-700" : "bg-leaf-600 hover:bg-leaf-700"}`} disabled={busy}>
          {busy ? <Spinner className="text-white" /> : <Send className="h-5 w-5" />} {copy.button}
        </button>
      </form>
    </FormShell>
  );
}
