import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import SEOHead from '@/components/seo/SEOHead';

/** An address the site does not have: say so and show the way on, in place of an empty page. */
export default function NotFoundPage() {
  return (
    <section className="lost">
      <SEOHead title="Page Not Found | Lifeline Wellness Institute" noindex />
      <h1 className="display">Page Not Found</h1>
      <div className="lost-ways">
        <Link to="/" className="btn">Back to Home <ArrowRight size={18} aria-hidden="true" /></Link>
        <Link to="/programs" className="btn btn--ghost">Programs</Link>
        <Link to="/contact" className="btn btn--ghost">Contact</Link>
      </div>
    </section>
  );
}
