import { Link, useLocation } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { useCustomer } from "./customerAuth.jsx";

const TEXT = {
  rating: "Thanks for rating us! Your stars help us brew better.",
  suggestion: "Thanks for the idea! The owner will review your suggestion.",
  complaint: "Sorry about that. We've received your report and will look into it soon.",
};

export default function ThankYou() {
  const type = useLocation().state?.type;
  const { customer } = useCustomer();
  return (
    <div className="card mt-6 p-8 text-center">
      <CheckCircle2 className="mx-auto h-16 w-16 text-leaf-500" />
      <h1 className="mt-4 text-2xl font-bold text-chai-900">Thank you! 🍵</h1>
      <p className="mt-2 text-stone-600">{TEXT[type] || "Your feedback has been submitted."}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link to="/" className="btn-ghost">Give more feedback</Link>
        {customer ? (
          <Link to="/account" className="btn-primary">Track it in My account</Link>
        ) : (
          <Link to="/login" className="btn-primary">Sign in to track replies</Link>
        )}
      </div>
    </div>
  );
}
