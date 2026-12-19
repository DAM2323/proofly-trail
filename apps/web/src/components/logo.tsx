import Image from "next/image";
import Link from "next/link";

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2" aria-label="Proofly Trail home">
      <Image src="/brand/mark.png" alt="" width={Math.round(size * 1.16)} height={size} priority />
      <span className="text-lg font-bold tracking-tight">
        Proofly <span className="text-trail">Trail</span>
      </span>
    </Link>
  );
}
