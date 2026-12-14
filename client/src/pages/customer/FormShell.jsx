import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function FormShell({ title, subtitle, children }) {
  return (
    <div>
      <Link to="/" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-chai-600 hover:text-chai-800">
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>
      <h1 className="text-2xl font-bold text-chai-900">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-stone-600">{subtitle}</p>}
      <div className="mt-5">{children}</div>
    </div>
  );
}

export function ContactFields({ name, phone, setName, setPhone }) {
  return (
    <details className="card group p-4">
      <summary className="cursor-pointer list-none text-sm font-medium text-stone-700">
        Add your name / phone <span className="text-stone-400">(optional)</span>
        <span className="float-right text-chai-600 group-open:hidden">+</span>
      </summary>
      <div className="mt-3 grid gap-3">
        <input className="input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
        <input className="input" placeholder="Phone number" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} />
      </div>
    </details>
  );
}
