import { getT } from "@/i18n/server";

export async function SyntheticBadge() {
  const { t } = await getT();
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-warn-bg px-2.5 py-0.5 text-xs font-medium text-warn">
      <span className="h-1.5 w-1.5 rounded-full bg-warn" aria-hidden />
      {t.common.synthetic}
    </span>
  );
}
