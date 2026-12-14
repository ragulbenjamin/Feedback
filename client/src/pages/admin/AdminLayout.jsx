import { Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { BarChart3, LayoutDashboard, Lightbulb, LogOut, MessageSquareWarning, QrCode, Star } from "lucide-react";
import { Spinner } from "../../components/ui.jsx";
import { useAuth } from "./auth.jsx";

const NAV = [
  { to: "/admin", end: true, icon: LayoutDashboard, label: "Dashboard" },
  { to: "/admin/suggestions", icon: Lightbulb, label: "Suggestions" },
  { to: "/admin/feedback", icon: Star, label: "Feedback" },
  { to: "/admin/complaints", icon: MessageSquareWarning, label: "Complaints" },
  { to: "/admin/reports", icon: BarChart3, label: "Reports" },
  { to: "/admin/qr", icon: QrCode, label: "QR Code" },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const loc = useLocation();
  if (user === undefined) return <div className="grid min-h-dvh place-items-center"><Spinner /></div>;
  if (!user) return <Navigate to="/admin/login" replace state={{ from: loc.pathname }} />;

  const link = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
      isActive ? "bg-white/15 text-white" : "text-cream-200/80 hover:bg-white/10 hover:text-white"
    }`;

  return (
    <div className="min-h-dvh bg-cream-50 lg:pl-64 print:pl-0">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-chai-900 p-4 lg:flex print:!hidden">
        <div className="mb-6 flex items-center gap-3 px-2 pt-2">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-chai-700 text-xl">🍵</span>
          <span>
            <span className="block font-bold leading-tight text-white">Tea Shop</span>
            <span className="block text-xs text-cream-200/70">Feedback Dashboard</span>
          </span>
        </div>
        <nav className="flex-1 space-y-1">
          {NAV.map(({ to, end, icon: Icon, label }) => (
            <NavLink key={to} to={to} end={end} className={link}>
              <Icon className="h-5 w-5" /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/10 pt-3">
          <p className="px-3 text-xs text-cream-200/60">Signed in as</p>
          <p className="px-3 text-sm font-semibold text-white">{user.username}</p>
          <button onClick={logout} className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-cream-200/80 hover:bg-white/10 hover:text-white">
            <LogOut className="h-5 w-5" /> Log out
          </button>
        </div>
      </aside>

      {/* mobile top bar + scrollable tab strip */}
      <header className="sticky top-0 z-20 bg-chai-900 lg:hidden print:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <span className="font-bold text-white">🍵 Tea Shop Dashboard</span>
          <button onClick={logout} className="rounded-lg p-2 text-cream-200 hover:bg-white/10" aria-label="Log out"><LogOut className="h-5 w-5" /></button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
          {NAV.map(({ to, end, icon: Icon, label }) => (
            <NavLink key={to} to={to} end={end} className={(s) => link(s) + " shrink-0 !py-2"}>
              <Icon className="h-4 w-4" /> {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}

export function PageTitle({ title, count, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
      <h1 className="flex items-center gap-2 text-2xl font-bold text-chai-900">
        {title}
        {count != null && <span className="rounded-full bg-chai-700 px-2.5 py-0.5 text-sm font-semibold text-white">{count}</span>}
      </h1>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
