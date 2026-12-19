import { createHmac } from "node:crypto";

/** Lowercases, strips accents and collapses whitespace so "José  Pérez" and "jose perez" match. */
export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Keyed hash (HMAC-SHA256) of a counterparty name. A plain hash of a name can be
 * reversed by guessing common names; a secret key prevents that. Only this hash
 * is ever stored.
 */
export function hashCounterparty(name: string, secret: string): string {
  if (!secret || secret.length < 16) throw new Error("COUNTERPARTY_HASH_SECRET must be at least 16 characters");
  const normalized = normalizeName(name);
  if (!normalized) throw new Error("Cannot hash an empty counterparty name");
  return createHmac("sha256", secret).update(normalized).digest("hex");
}

/** Removes the counterparty name (and its individual words) from a free-text label. */
export function redactLabel(label: string, counterparty: string | null): string {
  let out = label;
  if (counterparty) {
    const words = [counterparty, ...counterparty.split(/\s+/)].filter((w) => w.trim().length >= 3);
    for (const w of words) {
      const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out.replace(new RegExp(escaped, "giu"), "•••");
    }
  }
  return out.replace(/\s+/g, " ").trim().slice(0, 120);
}
