import type { Explanation, Report, Suggestion } from "@proofly/engine";
import type { Locale } from "./config";
import { dictFor } from "./index";

/**
 * The engine writes its explanations in English. In Spanish the same sentence
 * is rebuilt here from the values the engine recorded, so both languages show
 * exactly the same figures.
 */
export function explanationText(e: Explanation, r: Report, locale: Locale): string {
  if (locale === "en") return e.summary;
  const i = e.inputs;
  const p = r.params;
  switch (e.field) {
    case "monthly_income": {
      const n = Number(i.months_analysed ?? 0);
      return n
        ? `Mediana del ingreso recibido en cada uno de los últimos ${n} mes(es) analizados (${i.window_from} a ${i.window_to}). Los meses sin ingresos registrados cuentan como cero.`
        : "No hay movimientos ni recibos dentro del periodo analizado, así que no se puede estimar el ingreso.";
    }
    case "income_stability": {
      const cv = i.coefficient_of_variation;
      if (cv === null || cv === undefined) {
        const found = r.explanations.find((x) => x.field === "monthly_income")?.inputs.months_with_income ?? 0;
        return `Se necesitan al menos ${p.minIncomeMonths} meses con ingresos para medir la estabilidad; se encontraron ${found}.`;
      }
      return `1 menos el coeficiente de variación del ingreso mensual (${cv}). 1 significa el mismo ingreso cada mes; 0 significa que el ingreso varía tanto como su promedio.`;
    }
    case "payment_compliance":
      return r.paymentCompliance === null
        ? "No hay recibos con vencimiento dentro del periodo, así que todavía no se puede medir el pago a tiempo. Sube recibos de alquiler o de servicios para agregarlo."
        : `${i.on_time} de ${i.judged} recibos se pagaron hasta la fecha de vencimiento más ${i.grace_days} día(s) de gracia. ${i.late} con atraso, ${i.unpaid} sin pagar.`;
    case "monthly_obligations":
      return "Promedio mensual de alquiler, servicios y cuotas de préstamos actuales en los meses analizados.";
    case "affordable_quota":
      return r.flags.includes("insufficient_income_history")
        ? "No se estimó: todavía no hay suficiente historial de ingresos."
        : `El menor de dos límites, ajustado luego por riesgo. Límite por deuda: ${p.maxDebtToIncome * 100}% del ingreso menos las cuotas de deudas actuales. Límite por presupuesto: ${p.maxDisposableShare * 100}% de lo que queda después de alquiler, servicios y deudas. El resultado se multiplica por ${i.risk_multiplier}, que sube con la estabilidad del ingreso y los pagos a tiempo.`;
    default:
      return e.summary;
  }
}

export function suggestionText(s: Suggestion, r: Report, locale: Locale): { title: string; detail: string } {
  if (locale === "en") return { title: s.title, detail: s.detail };
  const t = dictFor(locale).suggestions;
  const compliance = r.explanations.find((e) => e.field === "payment_compliance")?.inputs ?? {};
  switch (s.id) {
    case "pay_bills_on_time":
      return { title: t.pay_bills_on_time.title, detail: t.pay_bills_on_time.detail(Number(compliance.late ?? 0), Number(compliance.unpaid ?? 0)) };
    case "add_bill_history":
      return t.add_bill_history;
    case "add_income_months":
      return { title: t.add_income_months.title(r.params.minIncomeMonths), detail: t.add_income_months.detail };
    case "cover_full_window":
      return { title: t.cover_full_window.title(r.params.windowMonths), detail: t.cover_full_window.detail(r.monthly.length) };
    case "steadier_income":
      return { title: t.steadier_income.title, detail: t.steadier_income.detail(Math.round(r.incomeStability * 100)) };
    case "reduce_existing_debt":
      return t.reduce_existing_debt;
    default:
      return { title: s.title, detail: s.detail };
  }
}

const PERSONA_TITLE = /^(.*) \(Jun to Nov 2026\)$/;
const UPLOADED_TITLE = /^.* \(uploaded (\d{4}-\d{2}-\d{2})\)$/;

/** Document titles are stored in English; show them in the page language. */
export function docTitle(title: string, kind: string, locale: Locale): string {
  if (locale === "en") return title;
  const t = dictFor(locale);
  const persona = PERSONA_TITLE.exec(title);
  if (persona) {
    const id = Object.entries(dictFor("en").persona.docs).find(([, v]) => v === persona[1])?.[0];
    if (id) return `${t.persona.docs[id]} (${t.persona.period})`;
  }
  const uploaded = UPLOADED_TITLE.exec(title);
  if (uploaded) return t.documents.uploaded(t.kinds[kind] ?? kind, uploaded[1]!);
  return title;
}
