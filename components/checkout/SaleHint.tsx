import PromoCodeChip from '@/components/promos/PromoCodeChip';

interface Props {
  code: string;
  /** What the code saves on the eligible items in this cart. */
  savings: number;
  /** The sale's name, e.g. "Holiday Sale". */
  name: string;
}

/** The line above the checkout code box while the store sale is on and no code is applied. */
export default function SaleHint({ code, savings, name }: Props) {
  return (
    <p className="mb-2 rounded-lg bg-brand-primaryLight px-3 py-2 text-sm text-brand-primaryDark dark:bg-dark-primaryLight dark:text-brand-accent">
      {name}: enter <PromoCodeChip code={code} className="text-xs" /> to save{' '}
      <strong>${savings.toFixed(2)}</strong>
    </p>
  );
}
