/**
 * The Status field's options (Ontraport values + the team's work values) with their colours, from the shared
 * contact-schema cache the contact page already warms. Undefined until loaded (the chip shows read-only).
 */
import { useEffect, useState } from "react";
import { ensureContactSchema, getCachedContactSchema, subscribeContactSchema } from "@/services/contacts/contactSchemaCache";
import type { CustomFieldDefinition } from "@/types/customField";
import type { StatusOption } from "@/components/admin/contacts/columns/StatusPicker";

function fromDefs(defs: CustomFieldDefinition[] | undefined): StatusOption[] | undefined {
  if (!defs) return undefined;
  const def = defs.find((f) => f.key === "status");
  return (def?.options ?? []).map((o) => ({ value: o, color: def?.optionColors?.[o] }));
}

export function useStatusOptions(): StatusOption[] | undefined {
  const [options, setOptions] = useState<StatusOption[] | undefined>(() => fromDefs(getCachedContactSchema()?.customDefs));
  useEffect(() => {
    let cancelled = false;
    const sync = () => {
      const s = getCachedContactSchema();
      if (!cancelled && s) setOptions(fromDefs(s.customDefs));
    };
    void ensureContactSchema()
      .then((s) => { if (!cancelled) setOptions(fromDefs(s.customDefs)); })
      .catch(() => { if (!cancelled) setOptions((o) => o ?? []); });
    const unsubscribe = subscribeContactSchema(sync);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);
  return options;
}
