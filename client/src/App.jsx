import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Spinner } from "./components/ui.jsx";
import CustomerLayout from "./pages/customer/CustomerLayout.jsx";
import Home from "./pages/customer/Home.jsx";
import RateForm from "./pages/customer/RateForm.jsx";
import MessageForm from "./pages/customer/MessageForm.jsx";
import ThankYou from "./pages/customer/ThankYou.jsx";
import Login from "./pages/customer/Login.jsx";
import Account from "./pages/customer/Account.jsx";

// Admin pages load on demand so the customer QR page stays small on phones.
const AdminRoutes = lazy(() => import("./pages/admin/AdminRoutes.jsx"));

export default function App() {
  return (
    <Routes>
      <Route element={<CustomerLayout />}>
        <Route index element={<Home />} />
        <Route path="rate" element={<RateForm />} />
        <Route path="suggest" element={<MessageForm type="suggestion" />} />
        <Route path="report" element={<MessageForm type="complaint" />} />
        <Route path="thank-you" element={<ThankYou />} />
        <Route path="login" element={<Login />} />
        <Route path="account" element={<Account />} />
      </Route>
      <Route path="admin/*" element={<Suspense fallback={<div className="grid min-h-dvh place-items-center"><Spinner /></div>}><AdminRoutes /></Suspense>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
