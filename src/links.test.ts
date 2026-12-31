import { describe, expect, it } from "vitest";
import { findLinks } from "./links";

const hrefs = (t: string) => findLinks(t).map((l) => l.href);

describe("links in messages", () => {
  it("finds a web address on its own line, and says where it is", () => {
    const url = "https://www.example.com/request/123/bids/456/messages";
    const text = `View it here:\n${url}\n\nOr text them.`;
    const [l] = findLinks(text);
    expect(l.href).toBe(url);
    expect(text.slice(l.start, l.end)).toBe(url);
  });
  it("leaves the sentence's punctuation out, but keeps an address's own brackets", () => {
    expect(hrefs("See https://example.com/a. Or (https://example.com/b), ok?")).toEqual(["https://example.com/a", "https://example.com/b"]);
    expect(hrefs("https://example.com/x_(y)")).toEqual(["https://example.com/x_(y)"]);
    expect(hrefs("https://example.com/?a=1&b=2!")).toEqual(["https://example.com/?a=1&b=2"]);
    expect(hrefs("Photos -https://example.com/p")).toEqual(["https://example.com/p"]);
  });
  it("opens a www. address too", () => expect(hrefs("go to www.example.com.")).toEqual(["https://www.example.com"]));
  it("isn't fooled by email addresses, other schemes, cut-off addresses or bare words", () => {
    expect(hrefs("ann@www.example.com javascript:alert(1) https:// www. www.x https://exam… 9.5 a.m.")).toEqual([]);
  });
});
