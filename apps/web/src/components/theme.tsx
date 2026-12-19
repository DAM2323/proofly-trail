"use client";

import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";

type Theme = "light" | "dark" | "system";
const KEY = "pt_theme";

/** Runs before paint so the page never flashes the wrong theme. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${KEY}")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

function apply(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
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
  system: (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor" />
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
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    // Read the saved choice once mounted; the server cannot know it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme((localStorage.getItem(KEY) as Theme | null) ?? "system");
  }, []);

  useEffect(() => {
    if (theme !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  function choose(next: Theme) {
    localStorage.setItem(KEY, next);
    setTheme(next);
    apply(next);
  }

  return (
    <div role="radiogroup" aria-label={t.common.theme.label} className="flex items-center rounded-full border border-line bg-surface p-0.5">
      {(["light", "system", "dark"] as const).map((option) => (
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
