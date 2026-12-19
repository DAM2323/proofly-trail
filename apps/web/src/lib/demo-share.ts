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

export function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("pt-share", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("pt-share", onChange);
  };
}

export function lastShare(ownerId: string): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(LAST_SHARE_KEY) ?? "null") as { ownerId?: string; url?: string } | null;
    return v?.ownerId === ownerId && v.url ? v.url : null;
  } catch {
    return null;
  }
}
