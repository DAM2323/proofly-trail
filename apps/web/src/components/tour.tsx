"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { lastShare } from "@/lib/demo-share";

export type TourSide = "person" | "lender";
type Tab = "report" | "documents" | "share" | "history";

/**
 * What a step does when the visitor presses its example button.
 * click: optionally fill the form with the example, press the marked button, then wait for its result.
 */
type Act =
  | { kind: "why" }
  | {
      kind: "click";
      button: string;
      fill?: "lender" | "appeal";
      result: string;
      timeoutMs: number;
    }
  | { kind: "goLender" }
  | { kind: "goPerson" };

interface Step {
  side: TourSide;
  tab?: Tab;
  /** data-tour value of the element to highlight; none for a centred card. */
  target: string | null;
  act?: Act;
}

const RESULT = "[data-tour-result]";

/** The full simulation: the person's file, the lender's decision, and back. Texts are t.tour.flow[i]. */
const FLOW: Step[] = [
  { side: "person", tab: "report", target: null },
  { side: "person", tab: "report", target: "views" },
  { side: "person", tab: "report", target: "quota", act: { kind: "why" } },
  { side: "person", tab: "report", target: "evidence" },
  {
    side: "person",
    tab: "report",
    target: "debt",
    act: { kind: "click", button: "no-debt", result: RESULT, timeoutMs: 20_000 },
  },
  {
    side: "person",
    tab: "report",
    target: "coach",
    act: { kind: "click", button: "coach", result: RESULT, timeoutMs: 60_000 },
  },
  {
    side: "person",
    tab: "documents",
    target: "documents",
    act: {
      kind: "click",
      button: "sample-electricity",
      result: RESULT,
      timeoutMs: 120_000,
    },
  },
  {
    side: "person",
    tab: "share",
    target: "share",
    act: {
      kind: "click",
      button: "share",
      result: "#share code",
      timeoutMs: 20_000,
    },
  },
  {
    side: "person",
    tab: "share",
    target: "lender-pill",
    act: { kind: "goLender" },
  },
  { side: "lender", target: "views" },
  { side: "lender", target: "quota" },
  {
    side: "lender",
    target: "decide",
    act: {
      kind: "click",
      button: "counter",
      fill: "lender",
      result: RESULT,
      timeoutMs: 20_000,
    },
  },
  { side: "lender", target: "person-pill", act: { kind: "goPerson" } },
  { side: "person", tab: "share", target: "decisions" },
  {
    side: "person",
    tab: "history",
    target: "disputes",
    act: {
      kind: "click",
      button: "appeal",
      fill: "appeal",
      result: RESULT,
      timeoutMs: 20_000,
    },
  },
  { side: "person", tab: "history", target: "activity" },
  { side: "person", tab: "report", target: null },
];

const SHARE_STEP = FLOW.findIndex((s) => s.target === "share");

/** A short tour for someone who opens a lender link on its own, outside the simulation. Texts are t.tour.lender[i]. */
const LENDER_ONLY: Step[] = [
  { side: "lender", target: "views" },
  { side: "lender", target: "quota" },
  { side: "lender", target: "decide" },
];

const FLOW_KEY = "pt_flow"; // index of the simulation step to resume after a page change
const SEEN_KEY = (side: TourSide) => `pt_tour_${side}`;
export const TOUR_EVENT = "pt-tour";
export const EXAMPLE_EVENT = "pt-example";

/** Starts the tour again, from the demo bar's button. */
export function replayTour(side: TourSide) {
  window.dispatchEvent(new CustomEvent(TOUR_EVENT, { detail: side }));
}

const store = {
  get: (k: string, session = false) => {
    try {
      return (session ? sessionStorage : localStorage).getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string | null, session = false) => {
    try {
      const s = session ? sessionStorage : localStorage;
      if (v === null) s.removeItem(k);
      else s.setItem(k, v);
    } catch {
      // without storage the tour still runs, it just cannot resume or remember
    }
  },
};

const currentTab = (): Tab => (new URLSearchParams(window.location.search).get("tab") as Tab | null) ?? "report";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitFor<T>(probe: () => T | null | undefined | false, timeoutMs: number): Promise<T | null> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const v = probe();
    if (v) return v;
    await sleep(150);
  }
  return null;
}

type Rect = { top: number; left: number; width: number; height: number };
type ActState = "idle" | "running" | "done" | "failed" | "error";
const PAD = 8;
const HEADER = 120; // sticky header plus the tabs
const CARD = 310; // tallest usual card plus its gap

/**
 * A guided simulation of the whole product for a first-time visitor: it highlights each part,
 * and on the steps that do something it can run the step with an example. It crosses from the
 * person's view to the lender's and back, can be skipped at any step, and replayed from the demo bar.
 */
export function Tour({ side, ownerId }: { side: TourSide; ownerId?: string }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [mode, setMode] = useState<"flow" | "lender" | null>(null);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [tall, setTall] = useState(false);
  const [act, setAct] = useState<ActState>("idle");
  const card = useRef<HTMLDivElement>(null);

  const steps = mode === "lender" ? LENDER_ONLY : FLOW;
  const texts = mode === "lender" ? t.tour.lender : t.tour.flow;
  const cur = mode ? steps[step] : undefined;

  const show = useCallback((m: "flow" | "lender", i: number) => {
    // Keep the step so the simulation survives a page change or a remount.
    if (m === "flow") store.set(FLOW_KEY, String(i), true);
    setRect(null);
    setAct("idle");
    setMode(m);
    setStep(i);
  }, []);

  // Resume the simulation after a page change, or start it on a first visit.
  useEffect(() => {
    const resume = store.get(FLOW_KEY, true);
    let id = 0;
    if (resume !== null && FLOW[Number(resume)]?.side === side) {
      id = window.setTimeout(() => show("flow", Number(resume)), 400);
    } else if (store.get(SEEN_KEY(side)) !== "done") {
      id = window.setTimeout(() => show(side === "person" ? "flow" : "lender", 0), 700);
    }
    return () => window.clearTimeout(id);
  }, [side, show]);

  useEffect(() => {
    const onReplay = (e: Event) => {
      if ((e as CustomEvent<TourSide>).detail !== side) return;
      if (side === "person") store.set(FLOW_KEY, null, true);
      show(side === "person" ? "flow" : "lender", 0);
    };
    window.addEventListener(TOUR_EVENT, onReplay);
    return () => window.removeEventListener(TOUR_EVENT, onReplay);
  }, [side, show]);

  const finish = useCallback(() => {
    store.set(SEEN_KEY("person"), "done");
    store.set(SEEN_KEY("lender"), "done");
    store.set(FLOW_KEY, null, true);
    setMode(null);
    setRect(null);
  }, []);

  const go = useCallback(
    (i: number) => {
      if (i >= steps.length) return finish();
      if (mode === "flow" && FLOW[i]!.side !== side) {
        // The next step is on the other side: remember it and open that page.
        store.set(FLOW_KEY, String(i), true);
        if (side === "person") {
          const url = ownerId ? lastShare(ownerId) : null;
          if (!url) return show("flow", SHARE_STEP); // no link yet: back to creating one
          router.push(new URL(url, window.location.origin).pathname);
        } else {
          router.push(`/${locale}/app?tab=share`);
        }
        return;
      }
      show(mode ?? "flow", i);
    },
    [steps.length, mode, side, ownerId, locale, router, finish, show],
  );

  // Open the step's tab, find its element (it may appear a moment later) and keep the spotlight on it.
  useEffect(() => {
    if (!cur || cur.side !== side) return;
    let cancelled = false;
    let el: Element | null = null;
    const measure = () => {
      if (!el || cancelled) return;
      const r = el.getBoundingClientRect();
      setRect({
        top: r.top - PAD,
        left: r.left - PAD,
        width: r.width + PAD * 2,
        height: r.height + PAD * 2,
      });
    };
    void (async () => {
      if (side === "person" && cur.tab && currentTab() !== cur.tab) {
        router.push(`/${locale}/app${cur.tab === "report" ? "" : `?tab=${cur.tab}`}`, { scroll: false });
      }
      if (!cur.target) return;
      el = await waitFor(() => document.querySelector(`[data-tour="${cur.target}"]`), 6000);
      if (!el || cancelled) return;
      // When the card cannot fit above or below, align the element under the sticky header and pin the card to the bottom.
      const { top, height } = el.getBoundingClientRect();
      const big = height + CARD * 2 > window.innerHeight;
      setTall(big);
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({
        top: window.scrollY + top - (big ? HEADER : (window.innerHeight - height) / 2),
        behavior: reduce ? "auto" : "smooth",
      });
      measure();
    })();
    const tick = window.setInterval(measure, 250); // results and reveals change sizes
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      cancelled = true;
      window.clearInterval(tick);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [cur, side, router, locale]);

  /** Waits for the step's result after its button was pressed, by the example button or by the visitor. */
  const watchResult = useCallback(async (a: Extract<Act, { kind: "click" }>, before: Map<Element, string | null>) => {
    setAct("running");
    const changed = await waitFor(() => [...document.querySelectorAll(a.result)].find((n) => before.get(n) !== n.textContent), a.timeoutMs);
    setAct(!changed ? "failed" : changed.getAttribute("data-tour-result") === "error" ? "error" : "done");
    if (!changed) return;
    await sleep(400); // the card grows with its message and the page may re-render
    const res = changed.isConnected ? changed : document.querySelector(a.result);
    const r = res?.getBoundingClientRect();
    const c = card.current?.getBoundingClientRect();
    if (!r || !c || r.right < c.left || r.left > c.right || r.bottom < c.top || r.top > c.bottom) return;
    // The card covers the result: bring the result above it.
    window.scrollBy({ top: r.top - HEADER, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

  // The highlighted area stays usable: pressing the real button there counts as doing the step.
  useEffect(() => {
    if (!cur?.act || cur.side !== side || act !== "idle") return;
    const a = cur.act;
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (a.kind === "click") {
        if (!target?.closest(`[data-tour-act="${a.button}"]`)) return;
        // Capture phase: the snapshot is taken before the button's own handler runs.
        void watchResult(a, new Map([...document.querySelectorAll(a.result)].map((n) => [n, n.textContent])));
      } else if (a.kind === "goLender" || a.kind === "goPerson") {
        // The pill navigates by itself; remember where the simulation continues.
        if (target?.closest(`[data-tour="${cur.target}"]`)) store.set(FLOW_KEY, String(step + 1), true);
      }
    };
    const onToggle = (e: Event) => {
      const d = e.target as HTMLDetailsElement;
      if (a.kind === "why" && d.open && d.closest(`[data-tour="${cur.target}"]`)) setAct("done");
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("toggle", onToggle, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("toggle", onToggle, true);
    };
  }, [cur, side, act, step, watchResult]);

  async function runAct() {
    if (!cur?.act) return;
    const a = cur.act;
    if (a.kind === "goLender" || a.kind === "goPerson") return go(step + 1);
    const scope = document.querySelector(`[data-tour="${cur.target}"]`);
    if (a.kind === "why") {
      const d = scope?.querySelector("details");
      if (d) d.open = true;
      setAct("done");
      return;
    }
    setAct("running");
    const before = new Map([...document.querySelectorAll(a.result)].map((n) => [n, n.textContent]));
    if (a.fill) {
      window.dispatchEvent(new CustomEvent(EXAMPLE_EVENT, { detail: a.fill }));
      await sleep(350); // let the form show the example before it is sent
    }
    const btn = document.querySelector<HTMLButtonElement>(`[data-tour-act="${a.button}"]`);
    if (!btn || btn.disabled) return setAct("failed");
    btn.click();
    await watchResult(a, before);
  }

  useLayoutEffect(() => {
    if (mode) card.current?.focus();
  }, [mode, step]);

  useEffect(() => {
    if (!mode) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && finish();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, finish]);

  if (!mode || !cur || cur.side !== side) return null;
  const text = texts[step]!;
  const last = step === steps.length - 1;
  const spot = cur.target ? rect : null;

  // Next to the highlighted element when there is room; in a corner when it fills the screen.
  let place: React.CSSProperties = {
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
  };
  if (spot) {
    const w = Math.min(390, window.innerWidth - 24);
    const left = Math.max(12, Math.min(spot.left, window.innerWidth - w - 12));
    const below = spot.top + spot.height + 12;
    if (!tall && below + CARD - 24 < window.innerHeight) place = { top: below, left, width: w };
    else if (!tall && spot.top - CARD > 0)
      place = {
        top: spot.top - 12,
        left,
        width: w,
        transform: "translateY(-100%)",
      };
    else {
      // In a corner, on the side the highlighted element leaves free.
      const free = spot.left > w + 28 ? { left: 16 } : { right: 16 };
      place = { bottom: 16, ...free, width: w };
    }
  }

  const hasAct = Boolean(cur.act) && act !== "done" && act !== "error";
  const actLabel = cur.act ? (text as { act?: string }).act : undefined;
  const nextLabel = mode === "flow" && step === 0 ? t.tour.start : last ? t.tour.end : t.tour.next;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 print:hidden">
      {/* Outside the highlighted area the page is dimmed and blocked; inside it stays clickable. */}
      {spot ? (
        <>
          <div className="pointer-events-auto absolute inset-x-0 top-0 bg-black/60" style={{ height: Math.max(0, spot.top) }} aria-hidden />
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 bg-black/60" style={{ top: spot.top + spot.height }} aria-hidden />
          <div className="pointer-events-auto absolute left-0 bg-black/60" style={{ top: spot.top, height: spot.height, width: Math.max(0, spot.left) }} aria-hidden />
          <div className="pointer-events-auto absolute right-0 bg-black/60" style={{ top: spot.top, height: spot.height, left: spot.left + spot.width }} aria-hidden />
          <div
            className="absolute rounded-2xl ring-[3px] ring-ink transition-all duration-300 motion-reduce:transition-none"
            style={spot}
            aria-hidden
          />
        </>
      ) : (
        <div className="pointer-events-auto absolute inset-0 bg-black/60" aria-hidden />
      )}
      <div
        ref={card}
        tabIndex={-1}
        role="dialog"
        aria-modal="false"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="pointer-events-auto absolute w-[min(390px,calc(100vw-24px))] rounded-2xl border border-line bg-surface p-5 text-ink outline-none"
        style={place}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{t.tour.progress(step + 1, steps.length)}</p>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${cur.side === "person" ? "bg-raised text-ink" : "bg-lender-bg text-lender"}`}>
            {cur.side === "person" ? t.demoBar.person : t.demoBar.lender}
          </span>
        </div>
        <div className="mt-2 h-1 overflow-hidden bg-raised" aria-hidden>
          <div className="h-full bg-ink transition-all duration-300" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
        <h2 id="tour-title" className="mt-3 text-lg font-bold tracking-[-0.015em]">
          {text.title}
        </h2>
        <p id="tour-body" className="mt-1.5 text-sm leading-relaxed text-ink/80">
          {text.body}
        </p>
        {act === "running" && (
          <p className="mt-3 flex items-center gap-2 text-sm font-medium" role="status">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink border-t-transparent" aria-hidden />
            {t.tour.running}
          </p>
        )}
        {act === "done" && (
          <p className="mt-3 text-sm font-medium text-trail-dark" role="status">
            ✓ {(text as { done?: string }).done ?? t.tour.doneGeneric}
          </p>
        )}
        {act === "error" && (
          <p className="mt-3 text-sm text-warn" role="status">
            {t.tour.errorResult}
          </p>
        )}
        {act === "failed" && (
          <p className="mt-3 text-sm text-warn" role="status">
            {t.tour.failed}
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button onClick={finish} className="text-sm font-medium text-muted underline decoration-line underline-offset-4 hover:text-ink">
            {t.tour.skip}
          </button>
          <div className="flex flex-wrap gap-2">
            {step > 0 && steps[step - 1]!.side === side && (
              <button
                onClick={() => go(step - 1)}
                disabled={act === "running"}
                className="inline-flex min-h-12 items-center justify-center rounded border-[1.5px] border-ink/60 px-4 py-2.5 text-sm font-medium hover:border-ink disabled:opacity-50"
              >
                {t.tour.back}
              </button>
            )}
            {hasAct && actLabel ? (
              <button
                onClick={() => void runAct()}
                disabled={act === "running"}
                className="inline-flex min-h-12 items-center justify-center rounded bg-inverse px-4 py-3 text-sm font-semibold text-on-inverse transition-transform hover:-translate-y-0.5 disabled:opacity-60"
              >
                {actLabel}
              </button>
            ) : (
              <button
                onClick={() => (last ? finish() : go(step + 1))}
                className="rounded bg-inverse min-h-12 inline-flex items-center justify-center px-4 py-3 text-sm font-semibold text-on-inverse transition-transform hover:-translate-y-0.5"
              >
                {nextLabel}
              </button>
            )}
          </div>
        </div>
        {hasAct && act === "idle" && cur.act?.kind === "click" && <p className="mt-3 text-xs text-muted">{t.tour.orScreen}</p>}
        {hasAct && act !== "running" && (
          <button onClick={() => go(step + 1)} className="mt-3 text-xs font-medium text-muted hover:text-ink">
            {t.tour.skipStep}
          </button>
        )}
      </div>
    </div>
  );
}
