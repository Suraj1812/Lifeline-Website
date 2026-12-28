interface Props {
  code: string;
  className?: string;
}

/**
 * A sale code shown as a gold chip. Never translated: Google Translate would otherwise rewrite the
 * code shoppers have to type.
 */
export default function PromoCodeChip({ code, className = '' }: Props) {
  return (
    <span
      translate="no"
      className={`notranslate inline-block rounded bg-[#E8B44D] px-1.5 py-px font-bold leading-snug tracking-wide text-[#12251F] ${className}`}
    >
      {code}
    </span>
  );
}
