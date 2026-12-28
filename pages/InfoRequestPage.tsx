/**
 * The short "complete your profile" form customers reach from a text or email (/i/#code). One screen, every question
 * skippable, about a minute, English or Spanish. The one-time code arrives in the #fragment; index.html removes it
 * from the address before any tracker loads and hands it over in window.__llFragment. Answers go straight to the
 * server, which writes them only into fields that are still empty. Kept out of analytics and session recording.
 */
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { infoFormApi, type FormQuestion } from "@/services/contactRecordApi";
import { toLocalDateKey } from "@/utils/campDates";

type Phase = "loading" | "form" | "saving" | "done" | "gone" | "error";

const T = {
  en: {
    title: "Complete your profile", minute: "About 1 minute · skip anything you prefer not to answer",
    from: (n: string) => `${n} at Lifeline asked for these details so we can look after you better.`,
    send: "Send", sending: "Sending…", thanks: "Thank you!", thanksBody: "Your details were saved. You can close this page.",
    gone: "This link was already used or has expired.", goneBody: "Reply to the text or email cs@atlifeline.org and we'll help.",
    error: "Something went wrong. Please try again in a minute.", privacy: "Your answers go only to Lifeline Wellness Institute.",
    nothing: "Please answer at least one question, or close this page.",
  },
  es: {
    title: "Complete su perfil", minute: "Toma 1 minuto · puede saltar cualquier pregunta",
    from: (n: string) => `${n} de Lifeline pidio estos datos para atenderle mejor.`,
    send: "Enviar", sending: "Enviando…", thanks: "Gracias!", thanksBody: "Sus datos se guardaron. Puede cerrar esta pagina.",
    gone: "Este enlace ya se uso o vencio.", goneBody: "Responda al mensaje o escriba a cs@atlifeline.org y le ayudamos.",
    error: "Algo salio mal. Intente de nuevo en un minuto.", privacy: "Sus respuestas van solo a Lifeline Wellness Institute.",
    nothing: "Responda al menos una pregunta, o cierre esta pagina.",
  },
};

function readCode(): string {
  const fromHead = (window as unknown as { __llFragment?: string }).__llFragment;
  const raw = fromHead ?? window.location.hash.slice(1);
  if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  return /^[A-Za-z0-9_-]{20,24}$/.test(raw) ? raw : "";
}

export default function InfoRequestPage() {
  const [params] = useSearchParams();
  const code = useMemo(readCode, []);
  const [lang, setLang] = useState<"en" | "es">(params.get("lang") === "es" ? "es" : "en");
  const [phase, setPhase] = useState<Phase>("loading");
  const [questions, setQuestions] = useState<FormQuestion[]>([]);
  const [from, setFrom] = useState("Lifeline");
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [hint, setHint] = useState("");
  const t = T[lang];

  useEffect(() => {
    document.title = "Lifeline Wellness Institute";
    if (!code) return void setPhase("gone");
    infoFormApi.form(code)
      .then((d) => {
        setLang(d.lang);
        setFrom(d.from);
        setQuestions(d.questions);
        setPhase("form");
      })
      .catch((e: { status?: number; data?: { lang?: "en" | "es" } }) => {
        if (e?.data?.lang) setLang(e.data.lang);
        setPhase(e?.status === 410 ? "done" : e?.status === 404 ? "gone" : "error");
      });
  }, [code]);

  const toggle = (key: string, value: string) => setAnswers((a) => {
    const list = Array.isArray(a[key]) ? (a[key] as string[]) : [];
    const none = value === "None";
    const next = list.includes(value) ? list.filter((v) => v !== value) : none ? [value] : [...list.filter((v) => v !== "None"), value];
    return { ...a, [key]: next };
  });

  const submit = async () => {
    const filled = Object.values(answers).some((v) => (Array.isArray(v) ? v.length > 0 : !!v));
    if (!filled) return void setHint(t.nothing);
    setPhase("saving");
    try {
      await infoFormApi.submit(code, answers);
      setPhase("done");
    } catch (e: unknown) {
      setPhase((e as { status?: number })?.status === 404 ? "gone" : "error");
    }
  };

  const field = "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base focus:outline focus:outline-2 focus:outline-green-700";
  return (
    <main className="min-h-screen bg-white text-gray-900">
      <div className="mx-auto max-w-md px-4 py-8 space-y-5">
        <header className="flex items-center justify-between">
          <img src="/logo-dark.png" alt="Lifeline Wellness Institute" className="h-10 w-auto" onError={(e) => ((e.target as HTMLImageElement).style.display = "none")} />
          <div className="text-sm">
            <button type="button" onClick={() => setLang("en")} className={lang === "en" ? "font-semibold text-green-800" : "text-gray-500"}>English</button>
            <span className="mx-1 text-gray-300">|</span>
            <button type="button" onClick={() => setLang("es")} className={lang === "es" ? "font-semibold text-green-800" : "text-gray-500"}>Español</button>
          </div>
        </header>

        {phase === "loading" && <div className="h-40 rounded-lg bg-gray-100 animate-pulse motion-reduce:animate-none" />}
        {phase === "gone" && (<section className="space-y-2"><h1 className="text-xl font-semibold">{t.gone}</h1><p>{t.goneBody}</p></section>)}
        {phase === "error" && <p className="text-red-700">{t.error}</p>}
        {phase === "done" && (<section className="space-y-2"><h1 className="text-2xl font-semibold text-green-800">{t.thanks}</h1><p>{t.thanksBody}</p></section>)}

        {(phase === "form" || phase === "saving") && (
          <form data-clarity-mask="true" className="space-y-5" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            <div>
              <h1 className="text-2xl font-semibold text-green-800">{t.title}</h1>
              <p className="text-sm text-gray-600">{t.minute}</p>
              <p className="mt-2 text-sm">{t.from(from)}</p>
            </div>
            {questions.map((q) => (
              <fieldset key={q.key} className="space-y-2">
                <legend className="font-medium">{q.label}</legend>
                {q.type === "choice" && q.options?.map((o) => (
                  <label key={o.value} className="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2.5">
                    <input type="radio" name={q.key} checked={answers[q.key] === o.value} onChange={() => setAnswers((a) => ({ ...a, [q.key]: o.value }))} />
                    {o.label}
                  </label>
                ))}
                {q.type === "multi" && (
                  <div className="grid grid-cols-1 gap-2">
                    {q.options?.map((o) => (
                      <label key={o.value} className="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2.5">
                        <input type="checkbox" checked={Array.isArray(answers[q.key]) && (answers[q.key] as string[]).includes(o.value)} onChange={() => toggle(q.key, o.value)} />
                        {o.label}
                      </label>
                    ))}
                  </div>
                )}
                {q.type === "date" && <input type="date" max={toLocalDateKey(new Date())} value={String(answers[q.key] ?? "")} onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value }))} className={field} />}
                {q.type === "zip" && <input inputMode="numeric" pattern="\d{5}" maxLength={5} autoComplete="postal-code" value={String(answers[q.key] ?? "")} onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value.replace(/\D/g, "") }))} className={field} />}
              </fieldset>
            ))}
            {hint && <p className="text-sm text-amber-800">{hint}</p>}
            <button type="submit" disabled={phase === "saving"} className="w-full rounded-full bg-green-800 py-3 text-base font-semibold text-white disabled:opacity-60">
              {phase === "saving" ? t.sending : t.send}
            </button>
            <p className="text-center text-xs text-gray-500">{t.privacy}</p>
          </form>
        )}
      </div>
    </main>
  );
}
