// Light / dark / system theme. The choice is saved per person in the database and mirrored in a
// cookie, so the page can pick the right theme before it paints (no flash of the wrong colours).
export type ThemePref = "light" | "dark" | "system";

export const THEME_COOKIE = "zilzal-theme";
export const THEME_PREFS: ThemePref[] = ["light", "dark", "system"];
export const isThemePref = (v: unknown): v is ThemePref => v === "light" || v === "dark" || v === "system";

export const prefersDark = () => typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;

export function applyTheme(pref: ThemePref) {
  const dark = pref === "dark" || (pref === "system" && prefersDark());
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
}

export function readThemeCookie(): ThemePref | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=(light|dark|system)`));
  return match ? (match[1] as ThemePref) : null;
}

export function writeThemeCookie(pref: ThemePref) {
  document.cookie = `${THEME_COOKIE}=${pref}; path=/; max-age=31536000; samesite=lax`;
}

/** Runs in <head> before the page paints. Kept tiny and dependency-free on purpose. */
export const THEME_INIT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(light|dark|system)/);var p=m?m[1]:"system";var d=p==="dark"||(p==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;
