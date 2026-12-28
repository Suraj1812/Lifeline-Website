/**
 * Frame for the public invoice pay pages: Lifeline logo, one white card, and the "Questions?"
 * contact links under it. Light only and mobile first (360 px). Private page: noindex, and
 * Root.tsx / index.html keep every tracker off /pay/.
 */
import type { ReactNode } from "react";
import { Helmet } from "react-helmet-async";
import { Mail, Phone } from "lucide-react";
import { CONTACT_INFO } from "@/constants";

interface Props {
  title: string;
  children: ReactNode;
}

const phoneDigits = CONTACT_INFO.phone.replace(/[^\d+]/g, "");
const phoneLabel = CONTACT_INFO.phone.replace(/^\+1-?/, "");

/** "Questions? Call / Email" links, shown on every pay page state. */
export function PayContactLinks() {
  const link =
    "inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-base font-semibold text-brand-primaryDark underline-offset-4 hover:underline focus:outline focus:outline-2 focus:outline-brand-primaryDark";
  return (
    <div className="text-center text-base text-brand-textLight">
      <p>Questions? We're happy to help.</p>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2">
        <a href={`tel:${phoneDigits}`} className={link}>
          <Phone className="h-4 w-4" aria-hidden /> Call {phoneLabel}
        </a>
        <a href={`mailto:${CONTACT_INFO.email}`} className={link}>
          <Mail className="h-4 w-4" aria-hidden /> Email us
        </a>
      </div>
    </div>
  );
}

export default function PayLayout({ title, children }: Props) {
  return (
    <main className="min-h-screen bg-brand-bg font-sans text-brand-text">
      <Helmet>
        <title>{title}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="h-1.5 bg-brand-primary" aria-hidden />
      <div className="h-0.5 bg-brand-secondary" aria-hidden />
      <div className="mx-auto w-full max-w-lg px-4 pb-10 pt-6 sm:pt-10">
        <header className="mb-6 flex justify-center">
          <img
            src="/logo-dark.png"
            alt="Lifeline Wellness Institute"
            className="h-11 w-auto"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        </header>
        <section className="rounded-2xl border border-brand-primaryLight bg-white p-5 shadow-sm sm:p-7">{children}</section>
        <footer className="mt-6">
          <PayContactLinks />
        </footer>
      </div>
    </main>
  );
}
