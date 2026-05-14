import type { SimilarQuestion } from "./types.js";

export function parseSimilarQuestions(json: string): SimilarQuestion[] {
  if (!json || json.trim() === "") {
    return [];
  }
  try {
    const parsed = JSON.parse(json) as SimilarQuestion[];
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter(
        (item): item is SimilarQuestion =>
          typeof item === "object" &&
          item !== null &&
          typeof item.title === "string" &&
          typeof item.titleSlug === "string" &&
          typeof item.difficulty === "string",
      )
      .map((item) => ({
        title: item.title,
        titleSlug: item.titleSlug,
        difficulty: item.difficulty,
      }));
  } catch {
    return [];
  }
}
