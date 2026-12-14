import { Link, Outlet } from "react-router-dom";
import { UserRound } from "lucide-react";
import { CustomerAuthProvider, useCustomer } from "./customerAuth.jsx";

export const SHOP_NAME = import.meta.env.VITE_SHOP_NAME || "Chai Corner";

export default function CustomerLayout() {
  return (
    <CustomerAuthProvider>
      <Layout />
    </CustomerAuthProvider>
  );
}

function AccountLink() {
  const { customer } = useCustomer();
  if (customer === undefined) return null;
  if (!customer) {
    return <Link to="/login" className="ml-auto rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-chai-700 shadow-card ring-1 ring-chai-900/10 hover:bg-cream-100">Sign in</Link>;
  }
  return (
    <Link to="/account" className="ml-auto flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-sm font-semibold text-chai-800 shadow-card ring-1 ring-chai-900/10 hover:bg-cream-100" title="My account">
      {customer.avatar_url ? (
        <img src={customer.avatar_url} alt="" referrerPolicy="no-referrer" className="h-7 w-7 rounded-full object-cover" />
      ) : (
        <span className="grid h-7 w-7 place-items-center rounded-full bg-chai-700 text-white"><UserRound className="h-4 w-4" /></span>
      )}
      <span className="max-w-[7rem] truncate">{customer.name?.split(" ")[0] || "Account"}</span>
    </Link>
  );
}

function Layout() {
  return (
    <div className="min-h-dvh bg-gradient-to-b from-cream-100 via-cream-50 to-cream-50">
      <header className="mx-auto flex max-w-md items-center gap-3 px-5 pt-6">
        <Link to="/" className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-chai-700 text-2xl shadow-card">🍵</span>
          <span>
            <span className="block text-lg font-bold leading-tight text-chai-900">{SHOP_NAME}</span>
            <span className="block text-xs text-chai-600">We'd love to hear from you</span>
          </span>
        </Link>
        <AccountLink />
      </header>
      <main className="mx-auto max-w-md px-5 pb-10 pt-6">
        <Outlet />
      </main>
    </div>
  );
}
