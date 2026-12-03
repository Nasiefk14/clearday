import { describe, expect, it } from "vitest";
import { splashFor, splashStartupImages } from "./splash";

describe("iPhone splash screens", () => {
  const images = splashStartupImages();
  it("has one image per screen size, no duplicates", () => {
    expect(images.length).toBeGreaterThan(10);
    expect(new Set(images.map((i) => i.url)).size).toBe(images.length);
  });
  it("matches the iPhone Air (420×912 points at 3×) with a 1260×2736 image", () => {
    expect(images).toContainEqual({
      url: "/splash/1260x2736",
      media: "(device-width: 420px) and (device-height: 912px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
    });
  });
  it("looks up a size from its URL part, and rejects unknown ones", () => {
    expect(splashFor("1260x2736")).toEqual({ w: 420, h: 912, dpr: 3 });
    expect(splashFor("999x999")).toBeNull();
  });
});
