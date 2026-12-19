import { getT } from "@/i18n/server";

export async function Disclaimer({ className = "" }: { className?: string }) {
  const { t } = await getT();
  return <p className={`text-xs leading-relaxed text-muted ${className}`}>{t.common.disclaimer}</p>;
}
