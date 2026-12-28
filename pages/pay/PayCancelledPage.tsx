/**
 * /pay/cancelled?t=<token> — where Stripe sends a guest who left Checkout without paying.
 * Links back to the invoice when the token is there (older links have none).
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import PayLayout from "@/components/pay/PayLayout";

function readToken(): string {
  const t = new URLSearchParams(window.location.search).get("t") ?? "";
  return /^[A-Za-z0-9_-]{8,200}$/.test(t) ? t : "";
}

export default function PayCancelledPage() {
  const [token] = useState(readToken);

  return (
    <PayLayout title="No payment taken | Lifeline Wellness Institute">
      <div className="space-y-5 text-center">
        <h1 className="font-serif text-3xl font-semibold text-brand-text">No payment was taken.</h1>
        {token ? (
          <>
            <p className="text-base text-brand-textLight">Your invoice is still here whenever you're ready.</p>
            <Link
              to={`/pay/i/${encodeURIComponent(token)}`}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-brand-primaryDark px-6 text-lg font-semibold text-white shadow-sm hover:bg-[#185645] focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-brand-primaryDark"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden /> Back to your invoice
            </Link>
          </>
        ) : (
          <p className="text-base text-brand-textLight">To pay, use the link in your invoice email, or contact us below.</p>
        )}
      </div>
    </PayLayout>
  );
}
