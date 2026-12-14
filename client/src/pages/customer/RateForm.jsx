import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Send } from "lucide-react";
import StarRating from "../../components/StarRating.jsx";
import { ErrorBox, Spinner } from "../../components/ui.jsx";
import { api } from "../../api.js";
import FormShell, { ContactFields } from "./FormShell.jsx";
import { useCustomer } from "./customerAuth.jsx";

const ASPECTS = [
  ["tea_rating", "Tea quality"],
  ["food_rating", "Food quality"],
  ["cleanliness_rating", "Shop cleanliness"],
  ["service_rating", "Service"],
];

export default function RateForm() {
  const nav = useNavigate();
  const [r, setR] = useState({ rating: 0 });
  const [message, setMessage] = useState("");
  const { customer } = useCustomer();
  const [name, setName] = useState(customer?.name || "");
  const [phone, setPhone] = useState("");
  // prefill the name once the signed-in customer has loaded
  useEffect(() => { if (customer?.name) setName((n) => n || customer.name); }, [customer]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    if (!r.rating) return setError("Please tap the stars to give an overall rating.");
    setBusy(true);
    setError("");
    try {
      await api("/feedback/", {
        method: "POST",
        body: { feedback_type: "rating", ...r, message, customer_name: name, customer_phone: phone },
      });
      nav("/thank-you", { replace: true, state: { type: "rating" } });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormShell title="Rate our shop" subtitle="Tap the stars. 5 is the best.">
      <form onSubmit={submit} className="space-y-4">
        <div className="card p-5 text-center">
          <p className="mb-3 font-semibold text-stone-800">Overall experience <span className="text-red-500">*</span></p>
          <div className="flex justify-center">
            <StarRating size="lg" value={r.rating} onChange={(v) => setR({ ...r, rating: v })} required />
          </div>
        </div>
        <div className="card space-y-5 p-5">
          {ASPECTS.map(([key, label]) => (
            <StarRating key={key} label={label} value={r[key]} onChange={(v) => setR({ ...r, [key]: v })} />
          ))}
        </div>
        <div className="card p-5">
          <label className="label" htmlFor="msg">Anything else? <span className="font-normal text-stone-400">(optional)</span></label>
          <textarea id="msg" rows={3} className="input" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Tell us what you liked or what we can do better" />
        </div>
        {customer && <p className="text-center text-xs text-stone-500">Signed in as <b>{customer.name || customer.email}</b>. Track this in <Link to="/account" className="font-semibold text-chai-700 hover:underline">My account</Link>.</p>}
        <ContactFields {...{ name, phone, setName, setPhone }} />
        <ErrorBox>{error}</ErrorBox>
        <button className="btn-primary w-full py-3.5 text-base" disabled={busy}>
          {busy ? <Spinner className="text-white" /> : <Send className="h-5 w-5" />} Submit rating
        </button>
      </form>
    </FormShell>
  );
}
