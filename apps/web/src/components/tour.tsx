"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocale, useT } from "@/i18n/client";

export type TourSide = "person" | "lender";

/** Each step points at an element marked with data-tour="...", or at nothing for a centred card. */
const TARGETS: Record<TourSide, (string | null)[]> = {
  person: [null, "views", "quota", "improve", "tabs", "guide"],
  lender: ["views", "quota", "decide"],
};

const doneKey = (side: TourSide) => `pt_tour_${side}`;
export const TOUR_EVENT = "pt-tour";

/** Starts the tour for a side again, from the demo bar's button. */
export function replayTour(side: TourSide) {
  window.dispatchEvent(new CustomEvent(TOUR_EVENT, { detail: side }));
}

type Rect = { top: number; left: number; width: number; height: number };
const PAD = 8;

/**
 * A short guided walk through the screen for a first-time visitor. It runs once per side,
 * can be skipped at any step (button or Escape) and replayed from the demo bar.
 */
export function Tour({ side }: { side: TourSide }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const steps = t.tour[side];
  const [step, setStep] = useState<number | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const card = useRef<HTMLDivElement>(null);

  const target = step === null ? null : TARGETS[side][step];

  const start = useCallback(() => {
    // The person's tour points at the report tab, so open it first.
    if (side === "person" && new URLSearchParams(window.location.search).has("tab")) router.replace(`/${locale}/app`, { scroll: false });
    setRect(null);
    setStep(0);
  }, [side, router, locale]);

  // First visit: start on its own, after the page has settled.
  useEffect(() => {
    let seen = true;
    try {
      seen = localStorage.getItem(doneKey(side)) === "done";
    } catch {
      // without storage, do not nag on every visit
    }
    if (seen) return;
    const id = window.setTimeout(start, 700);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only once per mount
  }, []);

  useEffect(() => {
    const onReplay = (e: Event) => (e as CustomEvent<TourSide>).detail === side && start();
    window.addEventListener(TOUR_EVENT, onReplay);
    return () => window.removeEventListener(TOUR_EVENT, onReplay);
  }, [side, start]);

  const finish = useCallback(() => {
    try {
      localStorage.setItem(doneKey(side), "done");
    } catch {
      // nothing to remember it in
    }
    setStep(null);
    setRect(null);
  }, [side]);

  // Find the step's element (it may appear a moment later), bring it into view and follow it.
  useEffect(() => {
    if (step === null || !target) return;
    let el: Element | null = null;
    let frame = 0;
    let tries = 0;
    const measure = () => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
    };
    const find = () => {
      el = document.querySelector(`[data-tour="${target}"]`);
      if (!el && tries++ < 40) {
        frame = window.setTimeout(find, 50);
        return;
      }
      if (!el) return setRect(null);
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      measure();
    };
    find();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(frame);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [step, target]);

  useLayoutEffect(() => {
    if (step !== null) card.current?.focus();
  }, [step]);

  useEffect(() => {
    if (step === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") setStep((s) => (s !== null && s < steps.length - 1 ? s + 1 : s));
      if (e.key === "ArrowLeft") setStep((s) => (s ? s - 1 : s));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, steps.length, finish]);

  if (step === null) return null;
  const s = steps[step]!;
  const last = step === steps.length - 1;
  const spot = target ? rect : null;

  // Under the highlighted element when there is room, otherwise above it; centred when there is none.
  let place: React.CSSProperties = { top: "50%", left: "50%", transform: "translate(-50%, -50%)" };
  if (spot && typeof window !== "undefined") {
    const w = Math.min(380, window.innerWidth - 24);
    const left = Math.max(12, Math.min(spot.left, window.innerWidth - w - 12));
    const below = spot.top + spot.height + 12;
    place =
      below + 230 < window.innerHeight ? { top: below, left, width: w } : { top: Math.max(12, spot.top - 12), left, width: w, transform: "translateY(-100%)" };
  }

  const finalAction = side === "person" ? () => (finish(), router.push(`${pathname}?tab=share`, { scroll: false })) : finish;

  return (
    <div className="fixed inset-0 z-50 print:hidden">
      {/* Blocks the page while the tour runs; the dimmed area around the spotlight comes from its shadow. */}
      <div className={`absolute inset-0 ${spot ? "" : "bg-[#04100c]/60"}`} onClick={finish} aria-hidden />
      {spot && (
        <div
          className="pointer-events-none absolute rounded-2xl ring-2 ring-trail transition-all duration-300 motion-reduce:transition-none"
          style={{ ...spot, boxShadow: "0 0 0 9999px rgba(4, 16, 12, 0.6)" }}
          aria-hidden
        />
      )}
      <div
        ref={card}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="absolute w-[min(380px,calc(100vw-24px))] rounded-2xl border border-line bg-surface p-5 text-ink shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)] outline-none"
        style={place}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-trail-dark">{t.tour.progress(step + 1, steps.length)}</p>
        <h2 id="tour-title" className="mt-1.5 text-lg font-bold tracking-[-0.015em]">
          {s.title}
        </h2>
        <p id="tour-body" className="mt-1.5 text-sm leading-relaxed text-ink/80">
          {s.body}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button onClick={finish} className="text-sm font-medium text-muted underline decoration-line underline-offset-4 hover:text-ink">
            {t.tour.skip}
          </button>
          <div className="flex gap-2">
            {step > 0 && (
              <button onClick={() => setStep(step - 1)} className="rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-ink">
                {t.tour.back}
              </button>
            )}
            <button
              onClick={last ? finalAction : () => setStep(step + 1)}
              className="rounded-full bg-inverse px-4 py-2 text-sm font-semibold text-on-inverse transition-transform hover:-translate-y-0.5"
            >
              {step === 0 && side === "person" ? t.tour.start : last ? t.tour.end[side] : t.tour.next}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
