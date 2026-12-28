/**
 * An error boundary around one part of the contact page, with a real fallback element.
 * Never pass `fallback={null}`: ErrorBoundary tests truthiness and would show its full-screen panel instead
 * (components/ErrorBoundary.tsx:66). Keyed per contact so a broken part resets when another contact opens.
 */
import { Fragment, type ReactNode } from "react";
import ErrorBoundary from "@/components/ErrorBoundary";

interface Props {
  name: string;
  resetKey: string;
  children: ReactNode;
}

export default function Safe({ name, resetKey, children }: Props) {
  return (
    <Fragment key={resetKey}>
      <ErrorBoundary
        fallback={
          <div className="rounded-md border border-[var(--on-warning)] bg-[var(--on-warning-soft)] p-3 text-sm text-[var(--on-warning)]">
            Couldn&rsquo;t show {name}. The rest of this contact still works; reload the page to try again.
          </div>
        }
      >
        {children}
      </ErrorBoundary>
    </Fragment>
  );
}
