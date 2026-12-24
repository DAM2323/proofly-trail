"use client";

import { useLayoutEffect, useState } from "react";
import { useLocale, useT } from "@/i18n/client";

type Theme = "light" | "dark";
const KEY = "pt_theme";

/** Runs before paint so the page never flashes the wrong theme. */
// With no saved choice, the first visit follows the device; after that only light or dark exist.
// It also marks the page as scripted so scroll reveals can start hidden without hiding content from no-JS visitors.
export const THEME_SCRIPT = `(function(){var h=document.documentElement;h.classList.add("js");try{var t=localStorage.getItem("${KEY}");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;h.classList.toggle("dark",d);}catch(e){}})();`;

/** Puts the saved theme (or the device's, if none is saved) back on <html>. */
function applySaved() {
  const h = document.documentElement;
  h.classList.add("js");
  try {
    const saved = localStorage.getItem(KEY);
    h.classList.toggle("dark", saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  } catch {}
}

function current(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

const ICONS: Record<Theme, React.ReactNode> = {
  light: (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <circle cx="10" cy="10" r="3.5" fill="currentColor" />
      <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <path d="M10 1.8v2M10 16.2v2M1.8 10h2M16.2 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M4.2 15.8l1.4-1.4M14.4 5.6l1.4-1.4" />
      </g>
    </svg>
  ),
  dark: (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <path d="M15.5 12.6A6.5 6.5 0 0 1 7.4 4.5a6.5 6.5 0 1 0 8.1 8.1z" fill="currentColor" />
    </svg>
  ),
};

export function ThemeToggle() {
  const t = useT();
  const locale = useLocale();
  const [theme, setTheme] = useState<Theme | null>(null);

  useLayoutEffect(() => {
    // Switching language re-renders <html> with the server's classes, which cannot know the
    // saved theme; put it back before paint so the language and the theme stay independent.
    applySaved();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(current());
  }, [locale]);

  function choose(next: Theme) {
    localStorage.setItem(KEY, next);
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
  }

  return (
    <div role="radiogroup" aria-label={t.common.theme.label} className="flex items-center rounded-full border border-line bg-surface p-0.5">
      {(["light", "dark"] as const).map((option) => (
        <button
          key={option}
          role="radio"
          aria-checked={theme === option}
          title={t.common.theme[option]}
          aria-label={t.common.theme[option]}
          onClick={() => choose(option)}
          className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
            theme === option ? "bg-inverse text-on-inverse" : "text-muted hover:text-ink"
          }`}
        >
          {ICONS[option]}
        </button>
      ))}
    </div>
  );
}
