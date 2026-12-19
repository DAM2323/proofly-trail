import type { Locale } from "./config";
import { en, type Dict } from "./en";
import { es } from "./es";

export type { Dict };
const DICTS: Record<Locale, Dict> = { en, es };

export function dictFor(locale: Locale): Dict {
  return DICTS[locale];
}
