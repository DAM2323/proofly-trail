import "server-only";

/** Spanish versions of the error messages the API returns. Unknown messages stay in English. */
const EXACT: Record<string, string> = {
  "Cross-site request blocked.": "Solicitud de otro sitio bloqueada.",
  "Your session has expired. Start the demo again.": "Tu sesión venció. Inicia la demostración otra vez.",
  "Create a report first.": "Primero calcula un reporte.",
  "This link has expired or was revoked.": "Este enlace venció o fue revocado.",
  "Choose approve, reject or counteroffer.": "Elige aprobar, rechazar o contraoferta.",
  "Amount must be between 1 and 1,000,000.": "El monto debe estar entre 1 y 1,000,000.",
  "Term must be 1 to 120 months.": "El plazo debe ser de 1 a 120 meses.",
  "Rate must be between 0% and 200%.": "La tasa debe estar entre 0% y 200%.",
  "Add a short reason so the person knows why.": "Agrega un motivo breve para que la persona sepa por qué.",
  "Missing report.": "Falta el reporte.",
  "Choose which figure you dispute.": "Elige qué cifra reclamas.",
  "Explain the problem in 10 to 1000 characters.": "Explica el problema en 10 a 1000 caracteres.",
  "Choose a report and a lender.": "Elige un reporte y un prestamista.",
  "Choose 1, 7 or 30 days.": "Elige 1, 7 o 30 días.",
  "Unknown lender.": "Prestamista desconocido.",
  "Choose a file to upload.": "Elige un archivo para subir.",
  "Choose what kind of document this is.": "Elige qué tipo de documento es.",
  "Upload a PDF, PNG, JPEG or WebP file.": "Sube un archivo PDF, PNG, JPEG o WebP.",
  "The file is larger than 8 MB.": "El archivo pesa más de 8 MB.",
  "AI is not configured on this deployment (GEMINI_API_KEY is missing).": "La IA no está configurada en este despliegue (falta GEMINI_API_KEY).",
  "The AI service is busy or over its free quota. Please try again in a minute.":
    "El servicio de IA está ocupado o superó su cuota gratuita. Inténtalo de nuevo en un minuto.",
  "The AI service could not read this request.": "El servicio de IA no pudo leer esta solicitud.",
  "Confirm that you understand who reads the file before uploading it.": "Confirma que entiendes quién lee el archivo antes de subirlo.",
  "You already added this exact file. It was not counted again.": "Ya agregaste este mismo archivo. No se volvió a contar.",
  "Every bill in this document is already in your file": "Todos los recibos de este documento ya están en tu expediente",
  "Enter a monthly amount between 0 and 1,000,000.": "Escribe un monto mensual entre 0 y 1,000,000.",
  "Low reading confidence. Please review the extracted values.": "La lectura no es muy segura. Revisa los valores leídos.",
  "No transactions or bills were found.": "No se encontraron movimientos ni recibos.",
  "Something went wrong on our side.": "Algo falló de nuestro lado.",
  "Not found": "No encontrado",
  "The AI explainer is unavailable.": "El explicador con IA no está disponible.",
};

const PATTERNS: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^You can upload up to (\d+) documents\.$/, (m) => `Puedes subir hasta ${m[1]} documentos.`],
  [/^(.*)\. Nothing from this file was used\.$/, (m) => `${toSpanish(m[1]!)}. No se usó nada de este archivo.`],
  [/^The explainer used numbers that are not in the report: (.*)$/, (m) => `El explicador usó números que no están en el reporte: ${m[1]}`],
  [/^The AI output did not match the expected format$/, () => "La respuesta de la IA no tenía el formato esperado"],
  [
    /^This bill has the same number as the one you added for (\d{4}-\d{2}), but a different month$/,
    (m) => `Este recibo tiene el mismo número que el que agregaste para ${m[1]}, pero otro mes`,
  ],
  [/^(\d+) bill\(s\) were already in your file, so they are not counted twice\.$/, (m) => `${m[1]} recibo(s) ya estaban en tu expediente, así que no cuentan dos veces.`],
  [/^Document is larger than 8 MB$/, () => "El documento pesa más de 8 MB"],
  [/^Unsupported file type (.*)$/, (m) => `Tipo de archivo no admitido: ${m[1]}`],
  [
    /^This document is in (\w+) but your file is in (\w+); mixing currencies is not supported yet$/,
    (m) => `Este documento está en ${m[1]} pero tu expediente está en ${m[2]}; todavía no se pueden mezclar monedas`,
  ],
];

export function toSpanish(message: string): string {
  if (EXACT[message]) return EXACT[message];
  for (const [re, fn] of PATTERNS) {
    const m = re.exec(message);
    if (m) return fn(m);
  }
  return message;
}
