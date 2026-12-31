import { describe, expect, it } from "vitest";
import { LATEST, RELEASES, hasNews } from "./whats-new";

describe("whats-new", () => {
  it("lists releases newest first, each version once, each with something in it", () => {
    const versions = RELEASES.map((r) => r.version);
    expect(new Set(versions).size).toBe(versions.length);
    expect([...RELEASES].sort((a, b) => b.date.localeCompare(a.date))).toEqual(RELEASES);
    expect(RELEASES.every((r) => r.items.length > 0 && r.headline)).toBe(true);
  });
  it("treats the newest release as LATEST", () => {
    expect(LATEST).toBe(RELEASES[0].version);
  });
  it("has news until the latest version has been seen", () => {
    expect(hasNews(null)).toBe(true);
    expect(hasNews(RELEASES.at(-1)!.version)).toBe(RELEASES.length > 1);
    expect(hasNews(LATEST)).toBe(false);
  });
});
