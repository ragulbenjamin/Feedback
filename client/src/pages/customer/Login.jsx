import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { LogIn } from "lucide-react";
import { api } from "../../api.js";
import { loadScript } from "../../loadScript.js";
import { ErrorBox, Spinner } from "../../components/ui.jsx";
import { useCustomer } from "./customerAuth.jsx";

const GOOGLE_SDK = "https://accounts.google.com/gsi/client";
const APPLE_SDK = "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js";

function AppleLogo() {
  return (
    <svg viewBox="0 0 17 20" className="h-5 w-5" fill="currentColor" aria-hidden="true">
      <path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM11.6 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z" />
    </svg>
  );
}

export default function Login() {
  const { customer, setCustomer, config } = useCustomer();
  const nav = useNavigate();
  const next = useLocation().state?.from || "/account";
  const googleBtn = useRef(null);
  const [nonce, setNonce] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [devEmail, setDevEmail] = useState("");

  const googleOn = !!config?.google_client_id;
  const appleOn = !!config?.apple_client_id;

  // A fresh one-time nonce for every sign-in attempt.
  const newNonce = useCallback(
    () => api("/customer/auth/nonce/", { method: "POST" }).then((r) => setNonce(r.nonce)).catch((e) => setError(e.message)),
    []
  );
  useEffect(() => { if (googleOn || appleOn) newNonce(); }, [googleOn, appleOn, newNonce]);

  const finish = useCallback(
    async (path, body) => {
      setBusy(true);
      setError("");
      try {
        setCustomer(await api(path, { method: "POST", body }));
        await api("/customer/auth/config/"); // sign-in rotates the CSRF token
        nav(next, { replace: true });
      } catch (e) {
        setError(e.message);
        newNonce();
      } finally {
        setBusy(false);
      }
    },
    [nav, next, setCustomer, newNonce]
  );

  // Google: official button, returns an ID token ("credential").
  useEffect(() => {
    if (!googleOn || !nonce) return;
    let cancelled = false;
    loadScript(GOOGLE_SDK)
      .then(() => {
        if (cancelled || !googleBtn.current) return;
        window.google.accounts.id.initialize({
          client_id: config.google_client_id,
          nonce,
          callback: ({ credential }) => finish("/customer/auth/google/", { credential }),
        });
        googleBtn.current.innerHTML = "";
        window.google.accounts.id.renderButton(googleBtn.current, {
          theme: "outline", size: "large", shape: "pill", text: "continue_with", width: 300,
        });
      })
      .catch((e) => setError(e.message));
    return () => { cancelled = true; };
  }, [googleOn, nonce, config, finish]);

  // Apple: popup sign-in, returns an ID token (+ name on first sign-in only).
  useEffect(() => {
    if (!appleOn || !nonce) return;
    loadScript(APPLE_SDK)
      .then(() => window.AppleID.auth.init({
        clientId: config.apple_client_id,
        scope: "name email",
        redirectURI: config.apple_redirect_uri,
        nonce,
        usePopup: true,
      }))
      .catch((e) => setError(e.message));
  }, [appleOn, nonce, config]);

  async function appleSignIn() {
    try {
      const res = await window.AppleID.auth.signIn();
      await finish("/customer/auth/apple/", { id_token: res.authorization.id_token, user: res.user });
    } catch (e) {
      if (e?.error !== "popup_closed_by_user") setError("Apple sign-in failed. Please try again.");
    }
  }

  if (customer) return <Navigate to={next} replace />;
  if (customer === undefined || !config) return <Spinner className="mx-auto mt-16" />;

  return (
    <div className="card mt-2 p-7 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cream-200 text-chai-700"><LogIn className="h-7 w-7" /></span>
      <h1 className="mt-3 text-2xl font-bold text-chai-900">Sign in</h1>
      <p className="mt-1 text-sm text-stone-600">Track your feedback and see replies from the shop.</p>

      <div className="mt-6 flex flex-col items-center gap-3">
        {googleOn && <div ref={googleBtn} className="flex min-h-[44px] justify-center" />}
        {appleOn && (
          <button type="button" onClick={appleSignIn} disabled={busy || !nonce}
            className="btn w-[300px] rounded-full bg-black py-3 text-white hover:bg-stone-800">
            <AppleLogo /> Continue with Apple
          </button>
        )}
        {!googleOn && !appleOn && (
          <p className="rounded-xl bg-cream-100 px-4 py-3 text-sm text-stone-600">
            Google and Apple sign-in aren't set up yet.
            <span className="block text-xs text-stone-400">Owner: add GOOGLE_CLIENT_ID / APPLE_CLIENT_ID in src/.env</span>
          </p>
        )}
        {busy && <Spinner />}
      </div>

      {config.dev_login && (
        <form className="mt-6 space-y-2 border-t border-dashed border-stone-300 pt-5 text-left"
          onSubmit={(e) => { e.preventDefault(); finish("/customer/auth/dev/", { email: devEmail, name: devEmail.split("@")[0] }); }}>
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Dev sign-in (local testing only)</p>
          <div className="flex gap-2">
            <input type="email" required className="input" placeholder="test@example.com" value={devEmail} onChange={(e) => setDevEmail(e.target.value)} />
            <button className="btn-ghost shrink-0" disabled={busy}>Sign in</button>
          </div>
        </form>
      )}

      <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>
      <Link to="/" className="mt-5 inline-block text-sm font-medium text-chai-600 hover:text-chai-800">Continue without signing in</Link>
    </div>
  );
}
