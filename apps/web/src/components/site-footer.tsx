import Image from "next/image";
import { getT } from "@/i18n/server";
import { Disclaimer } from "./disclaimer";

export async function SiteFooter() {
  const { t } = await getT();
  return (
    <footer className="border-t border-line bg-surface print:border-0">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 sm:grid-cols-[auto_1fr] sm:px-8">
        <Image src="/brand/mark.png" alt="" width={35} height={30} className="opacity-80" />
        <div className="max-w-3xl space-y-2">
          <Disclaimer />
          <p className="text-xs text-muted">{t.common.footerSynthetic}</p>
          <p className="text-xs print:hidden">
            <a href="https://github.com/DAM2323/proofly-trail" className="font-medium text-trail-dark underline-offset-4 hover:underline">
              {t.common.footerCode}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
