/** LeetCode GraphQL `difficulty` filter uses these enum names. */
export type LeetCodeDifficultyFilter = "EASY" | "MEDIUM" | "HARD";

export interface LeetCodeTopicTag {
  name: string;
  slug: string;
}

export interface SimilarQuestion {
  title: string;
  titleSlug: string;
  difficulty: string;
}

export interface LeetCodeQuestionPayload {
  title: string;
  titleSlug: string;
  difficulty: string;
  content: string;
  topicTags: LeetCodeTopicTag[];
  similarQuestions: string;
  solutionContent: string | null;
}

export interface DailyChallengePayload {
  date: string;
  link: string;
  question: LeetCodeQuestionPayload;
}

export interface QuestionListFilters {
  difficulty?: LeetCodeDifficultyFilter;
  tags?: string[];
}
