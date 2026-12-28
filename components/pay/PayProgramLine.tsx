/** "Residential Detox · Sun 14 Feb – Sun 21 Feb 2027" line for the pay pages (dates read as local days). */
import { CalendarDays } from "lucide-react";
import type { PayProgram } from "@/services/payPageApi";
import { formatDateRange } from "@/utils/payPage";

interface Props {
  program?: PayProgram;
}

export default function PayProgramLine({ program }: Props) {
  if (!program?.name) return null;
  const dates = formatDateRange(program.startDate, program.endDate);
  return (
    <div className="flex items-start gap-3 rounded-xl bg-brand-primaryLight px-4 py-3 text-base text-brand-text">
      <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-brand-primaryDark" aria-hidden />
      <div className="min-w-0">
        <div className="font-semibold break-words">{program.name}</div>
        {dates && <div className="text-brand-textLight">{dates}</div>}
      </div>
    </div>
  );
}
