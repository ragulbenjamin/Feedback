import { Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth.jsx";
import AdminLayout from "./AdminLayout.jsx";
import Login from "./Login.jsx";
import Dashboard from "./Dashboard.jsx";
import FeedbackList from "./FeedbackList.jsx";
import Reports from "./Reports.jsx";
import QrCode from "./QrCode.jsx";

export default function AdminRoutes() {
  return (
    <AuthProvider>
    <Routes>
      <Route path="login" element={<Login />} />
      <Route element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="suggestions" element={<FeedbackList key="s" type="suggestion" title="Suggestions" />} />
        <Route path="feedback" element={<FeedbackList key="r" type="rating" title="Feedback" />} />
        <Route path="complaints" element={<FeedbackList key="c" type="complaint" title="Complaints" />} />
        <Route path="reports" element={<Reports />} />
        <Route path="qr" element={<QrCode />} />
      </Route>
    </Routes>
    </AuthProvider>
  );
}
