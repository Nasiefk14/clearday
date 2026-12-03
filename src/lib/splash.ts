// iPhone ignores the manifest's splash and shows a blank screen unless it gets an image made for its exact screen.
// shortcut: iPhones from the SE (2nd gen) up, portrait only; add iPad sizes if people use it on one.
const SCREENS = [
  { w: 375, h: 667, dpr: 2 }, // SE 2nd/3rd gen, 8
  { w: 414, h: 736, dpr: 3 }, // 8 Plus
  { w: 375, h: 812, dpr: 3 }, // X, XS, 11 Pro, 12/13 mini
  { w: 414, h: 896, dpr: 2 }, // XR, 11
  { w: 414, h: 896, dpr: 3 }, // XS Max, 11 Pro Max
  { w: 390, h: 844, dpr: 3 }, // 12, 13, 14, 16e
  { w: 428, h: 926, dpr: 3 }, // 12/13 Pro Max, 14 Plus
  { w: 393, h: 852, dpr: 3 }, // 14 Pro, 15, 15 Pro, 16
  { w: 430, h: 932, dpr: 3 }, // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  { w: 402, h: 874, dpr: 3 }, // 16 Pro, 17, 17 Pro
  { w: 440, h: 956, dpr: 3 }, // 16 Pro Max, 17 Pro Max
  { w: 420, h: 912, dpr: 3 }, // Air
];

const key = (s: (typeof SCREENS)[number]) => `${s.w * s.dpr}x${s.h * s.dpr}`;

export const splashSizes = () => SCREENS.map(key);

export const splashFor = (size: string) => SCREENS.find((s) => key(s) === size) ?? null;

export function splashStartupImages() {
  return SCREENS.map((s) => ({
    url: `/splash/${key(s)}`,
    media: `(device-width: ${s.w}px) and (device-height: ${s.h}px) and (-webkit-device-pixel-ratio: ${s.dpr}) and (orientation: portrait)`,
  }));
}
