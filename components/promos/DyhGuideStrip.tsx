import { useNavigate } from 'react-router-dom';
import { ArrowRight, Leaf } from 'lucide-react';
import { useDyhPromo } from '@/hooks/useDyhPromo';
import { DYH_GUIDE_PATH } from '@/constants/dyhPromo';

/**
 * Soft store-landing strip pointing to the FREE Detox Guide page (Phase 3).
 * Self-gating: renders nothing unless the dyhStorePromo flag (or QA preview) is on.
 * Points to a free guide — never the paid program — and never interrupts a purchase.
 */
export default function DyhGuideStrip() {
    const { enabled, onPromoClick } = useDyhPromo();
    const navigate = useNavigate();

    if (!enabled) return null;

    const go = () => {
        onPromoClick('store_landing', DYH_GUIDE_PATH);
        navigate(DYH_GUIDE_PATH);
    };

    return (
        <section className="px-4 pb-2">
            <div className="max-w-4xl mx-auto">
                <button
                    type="button"
                    onClick={go}
                    className="w-full flex items-center justify-between gap-4 text-left bg-brand-primaryLight dark:bg-dark-primaryLight border border-brand-primary/15 rounded-2xl px-5 sm:px-6 py-4 hover:shadow-md transition-shadow"
                >
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-brand-primary/10 flex items-center justify-center flex-shrink-0">
                            <Leaf className="w-5 h-5 text-brand-primary" />
                        </div>
                        <div className="min-w-0">
                            <p className="font-semibold text-brand-text dark:text-dark-text">
                                New to detox? Start with our free 7-day guide
                            </p>
                            <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                A simple, no-pressure read on resetting your gut, liver &amp; energy.
                            </p>
                        </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-brand-primary font-medium whitespace-nowrap">
                        Read guide <ArrowRight className="w-4 h-4" />
                    </span>
                </button>
            </div>
        </section>
    );
}
