import { describe, expect, it } from "vitest";
import { detectLocale, parseAcceptLanguage, resolveRequestLocale } from "./locale";

describe("detectLocale", () => {
  it.each([
    [["tr"], "tr"],
    [["tr-TR", "en-US"], "tr"],
    [["TR-tr"], "tr"],
    [["en-GB", "tr"], "en"],
    [["de-DE", "tr"], "en"],
    [["trv"], "en"],
    [[], "en"],
  ] as const)("resolves %j to %s", (languages, expected) => {
    expect(detectLocale(languages)).toBe(expected);
  });
});

describe("parseAcceptLanguage", () => {
  it("orders languages by quality and keeps header order for ties", () => {
    expect(parseAcceptLanguage("en;q=0.5, tr-TR, de;q=0.8, fr")).toEqual(["tr-TR", "fr", "de", "en"]);
  });

  it("drops languages the client rejects", () => {
    expect(parseAcceptLanguage("tr;q=0, en")).toEqual(["en"]);
  });

  it("returns nothing for an empty or malformed header", () => {
    expect(parseAcceptLanguage("")).toEqual([]);
    expect(parseAcceptLanguage("tr;q=abc")).toEqual([]);
  });
});

describe("resolveRequestLocale", () => {
  it("lets a saved preference override the browser language", () => {
    expect(resolveRequestLocale("en", "tr-TR")).toEqual({ locale: "en", needsBrowserDetection: false });
  });

  it("ignores an unsupported saved preference", () => {
    expect(resolveRequestLocale("xx", "tr-TR").locale).toBe("tr");
  });

  it("defers to the browser when the request names no language", () => {
    expect(resolveRequestLocale(undefined, null)).toEqual({ locale: "en", needsBrowserDetection: true });
  });
});
