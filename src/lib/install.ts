export type InstallMode = "prompt" | "ios" | "none";

/** What install help this browser can get: its own prompt (Chrome/Edge/Android), Share-menu steps (iOS), or nothing. */
export function installMode({ ua, standalone, canPrompt, touch }: { ua: string; standalone: boolean; canPrompt: boolean; touch: boolean }): InstallMode {
  if (standalone) return "none";
  if (canPrompt) return "prompt";
  // iPadOS Safari reports a Mac user agent, so a touch screen on "Macintosh" means iPad.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch)) return "ios";
  return "none";
}
