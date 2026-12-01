import { describe, expect, it } from "vitest";
import { installMode } from "./install";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";

describe("installMode", () => {
  it("shows nothing once the app is installed", () => {
    expect(installMode({ ua: IPHONE, standalone: true, canPrompt: false, touch: true })).toBe("none");
    expect(installMode({ ua: ANDROID, standalone: true, canPrompt: true, touch: true })).toBe("none");
  });

  it("uses the browser's own prompt when it offers one", () => {
    expect(installMode({ ua: ANDROID, standalone: false, canPrompt: true, touch: true })).toBe("prompt");
  });

  it("explains the Share steps on iPhone and iPad", () => {
    expect(installMode({ ua: IPHONE, standalone: false, canPrompt: false, touch: true })).toBe("ios");
    // iPadOS Safari reports itself as a Mac; touch support gives it away.
    expect(installMode({ ua: MAC, standalone: false, canPrompt: false, touch: true })).toBe("ios");
  });

  it("shows nothing where installing isn't possible", () => {
    expect(installMode({ ua: MAC, standalone: false, canPrompt: false, touch: false })).toBe("none");
    expect(installMode({ ua: ANDROID, standalone: false, canPrompt: false, touch: true })).toBe("none");
  });
});
