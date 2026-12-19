"use client";

import { useSyncExternalStore } from "react";
import { replayTour, Tour } from "@/components/tour";
import { useLocale, useT } from "@/i18n/client";

/** Where the share panel remembers the last link it created, so the bar can open it. */
export const LAST_SHARE_KEY = "pt_last_share";

export function rememberShare(ownerId: string, url: string) {
  try {
    localStorage.setItem(LAST_SHARE_KEY, JSON.stringify({ ownerId, url }));
    window.dispatchEvent(new Event("pt-share"));
  } catch {
    // storage can be unavailable (private mode); the bar then points to the share tab
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("pt-share", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("pt-share", onChange);
  };
}

function lastShare(ownerId: string): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(LAST_SHARE_KEY) ?? "null") as { ownerId?: string; url?: string } | null;
    return v?.ownerId === ownerId && v.url ? v.url : null;
  } catch {
    return null;
  }
}

/**
 * The sandbox shows both sides of the product: the person's file and the lender's console.
 * This bar says which side is on screen and switches to the other one.
 */
export function DemoViewBar(props: { side: "person"; ownerId: string } | { side: "lender"; lenderName: string; personHref: string | null }) {
  const t = useT();
  const locale = useLocale();
  const ownerId = props.side === "person" ? props.ownerId : null;
  const saved = useSyncExternalStore(
    subscribe,
    () => (ownerId ? lastShare(ownerId) : null),
    () => null,
  );
  const hasLink = Boolean(saved);
  const lenderHref = saved ?? `/${locale}/app?tab=share`;

  const person = props.side === "person";
  const pill = "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors";
  const idle = "text-ink/70 hover:bg-raised hover:text-ink";

  return (
    <div data-tour="views" className={`border-b ${person ? "border-trail/30 bg-mint/50" : "border-lender/30 bg-lender-bg"} print:hidden`}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-3 px-5 py-3 sm:px-8">
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{t.demoBar.label}</span>
        <nav aria-label={t.demoBar.label} className="flex rounded-full border border-line bg-paper p-1">
          {person ? (
            <span aria-current="page" className={`${pill} bg-trail-dark text-white dark:bg-trail dark:text-[#04261b]`}>
              <PersonIcon />
              {t.demoBar.person}
            </span>
          ) : props.personHref ? (
            <a href={props.personHref} className={`${pill} ${idle}`}>
              <PersonIcon />
              {t.demoBar.person}
            </a>
          ) : (
            <span className={`${pill} text-ink/40`}>
              <PersonIcon />
              {t.demoBar.person}
            </span>
          )}
          {person ? (
            <a href={lenderHref} className={`${pill} ${idle}`} title={hasLink ? undefined : t.demoBar.needLink}>
              <LenderIcon />
              {t.demoBar.lender}
            </a>
          ) : (
            <span aria-current="page" className={`${pill} bg-lender text-white`}>
              <LenderIcon />
              {t.demoBar.lender}
            </span>
          )}
        </nav>
        <p className="min-w-0 flex-1 basis-72 text-sm leading-snug text-ink/80">
          {person ? t.demoBar.personBody : t.demoBar.lenderBody(props.lenderName)}
          {person && !hasLink && <span className="text-muted"> {t.demoBar.needLink}</span>}
        </p>
        <button
          onClick={() => replayTour(props.side)}
          className="flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink/80 transition-colors hover:border-ink hover:text-ink"
        >
          <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden>
            <circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M8.5 7.5l4 2.5-4 2.5z" fill="currentColor" />
          </svg>
          {t.tour.replay}
        </button>
        <Tour side={props.side} />
      </div>
    </div>
  );
}

function PersonIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <circle cx="10" cy="6.5" r="3" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M4 17c.6-3.2 3-5 6-5s5.4 1.8 6 5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function LenderIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <path
        d="M3 8.5L10 4l7 4.5M5 9v6M10 9v6M15 9v6M3 16.5h14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
