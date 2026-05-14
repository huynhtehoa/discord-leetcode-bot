import { describe, expect, it } from "vitest";
import { parseSimilarQuestions } from "./similar.js";

describe("parseSimilarQuestions", () => {
  it("parses valid JSON array", () => {
    const raw =
      '[{"title":"3Sum","titleSlug":"3sum","difficulty":"Medium","translatedTitle":null}]';
    const out = parseSimilarQuestions(raw);
    expect(out).toEqual([{ title: "3Sum", titleSlug: "3sum", difficulty: "Medium" }]);
  });

  it("returns empty on invalid JSON", () => {
    expect(parseSimilarQuestions("not-json")).toEqual([]);
  });
});
