import { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { api } from "../../api.js";
import { ErrorBox, Spinner } from "../../components/ui.jsx";
import { SHOP_NAME } from "../customer/CustomerLayout.jsx";
import { PageTitle } from "./AdminLayout.jsx";

export default function QrCode() {
  const [url, setUrl] = useState(window.location.origin + "/");
  const [src, setSrc] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let objectUrl;
    const t = setTimeout(async () => {
      setError("");
      const res = await api(`/admin/qr/?url=${encodeURIComponent(url)}`, { raw: true }).catch(() => null);
      if (!res?.ok) return setError("Could not generate QR code.");
      objectUrl = URL.createObjectURL(await res.blob());
      setSrc(objectUrl);
    }, 300);
    return () => { clearTimeout(t); objectUrl && URL.revokeObjectURL(objectUrl); };
  }, [url]);

  return (
    <div>
      <PageTitle title="QR Code" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4 p-5 print:hidden">
          <div>
            <label className="label" htmlFor="url">Feedback page link</label>
            <input id="url" className="input" value={url} onChange={(e) => setUrl(e.target.value)} />
            <p className="mt-1.5 text-xs text-stone-500">Use your public website address (not localhost) before printing.</p>
          </div>
          <div className="flex gap-2">
            <a className={`btn-primary ${!src && "pointer-events-none opacity-50"}`} href={src || "#"} download="tea-shop-feedback-qr.png"><Download className="h-4 w-4" /> Download PNG</a>
            <button className="btn-ghost" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print poster</button>
          </div>
          <ErrorBox>{error}</ErrorBox>
        </div>
        <div className="card mx-auto w-full max-w-sm p-8 text-center print:shadow-none print:ring-0">
          <p className="text-4xl">🍵</p>
          <h2 className="mt-2 text-2xl font-bold text-chai-900">{SHOP_NAME}</h2>
          <p className="mt-1 text-stone-600">Scan to rate us, share ideas or report an issue</p>
          <div className="mx-auto mt-5 grid aspect-square w-60 place-items-center rounded-2xl bg-white p-3 ring-1 ring-stone-200">
            {src ? <img src={src} alt="Feedback QR code" className="w-full" /> : <Spinner />}
          </div>
          <p className="mt-4 break-all text-xs text-stone-400">{url}</p>
        </div>
      </div>
    </div>
  );
}
