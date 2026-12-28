import type { EnrollmentDrillRow } from "@/types/opsStatus";

/** A tap-to-drill selection: a title + a filter over the audited enrollment rows. */
export type Drill = { title: string; predicate: (e: EnrollmentDrillRow) => boolean };
