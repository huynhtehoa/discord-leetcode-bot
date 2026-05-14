import { describe, expect, it } from "vitest";
import { leetcodeHtmlToDiscord, stripHtmlToText, truncateText } from "./html.js";

describe("leetcodeHtmlToDiscord", () => {
  it("maps headings to Discord depth (max ###) and strips horizontal rules", () => {
    const html = "<h4>Intuition</h4><p>Body</p><p>---</p><h3>Next</h3>";
    const out = leetcodeHtmlToDiscord(html);
    expect(out).toContain("### Intuition");
    expect(out).not.toMatch(/^---$/m);
    expect(out).toContain("### Next");
  });

  it("flattens simple inline math", () => {
    expect(leetcodeHtmlToDiscord("<p>$n$ and $O(n \\log n)$</p>")).toMatch(/n.*O\(n/);
  });

  it("unwraps strong to markdown bold", () => {
    const out = leetcodeHtmlToDiscord("<p><strong>Note</strong> here</p>");
    expect(out).toContain("**Note**");
  });
});

describe("stripHtmlToText", () => {
  it("removes tags and decodes common entities", () => {
    const html = "<p>Hello <strong>world</strong> &amp; friends</p>";
    expect(stripHtmlToText(html)).toContain("Hello world & friends");
  });
});

describe("truncateText", () => {
  it("adds ellipsis when longer than max", () => {
    expect(truncateText("abcdef", 4)).toBe("abc…");
  });
});
