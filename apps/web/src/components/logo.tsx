import Image from "next/image";
import Link from "next/link";

export function Logo({ href, label, size = 30 }: { href: string; label: string; size?: number }) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-2" aria-label={label}>
      <Image src="/brand/mark.png" alt="" width={Math.round(size * 1.16)} height={size} className="logo-mark" priority />
      <span className="text-[1.05rem] font-bold tracking-[-0.02em]">
        Proofly <span className="font-normal">Trail</span>
      </span>
    </Link>
  );
}
