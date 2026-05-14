import { createHash } from "node:crypto";
import type { AppConfig } from "../config.js";
import type {
  DailyChallengePayload,
  LeetCodeDifficultyFilter,
  LeetCodeQuestionPayload,
  QuestionListFilters,
} from "./types.js";
import {
  QUERY_ACTIVE_DAILY,
  QUERY_QUESTION,
  QUERY_QUESTION_LIST_PAGE,
} from "./queries.js";

const LEETCODE_GRAPHQL = "https://leetcode.com/graphql";

interface GraphqlResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

export function hashToUint32(input: string): number {
  const buf = createHash("sha256").update(input, "utf8").digest();
  return buf.readUInt32BE(0);
}

function buildGraphqlFilters(filters: QuestionListFilters): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  if (filters.difficulty !== undefined) {
    out.difficulty = filters.difficulty;
  }
  if (filters.tags !== undefined && filters.tags.length > 0) {
    out.tags = filters.tags;
  }
  return out;
}

async function graphqlRequest<T>(
  query: string,
  variables: Record<string, string | number | Record<string, string | string[]>>,
): Promise<T> {
  const res = await fetch(LEETCODE_GRAPHQL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Referer: "https://leetcode.com/",
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`LeetCode GraphQL HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  const body = (await res.json()) as GraphqlResponse<T>;
  if (body.errors && body.errors.length > 0) {
    throw new Error(`LeetCode GraphQL error: ${body.errors.map((e) => e.message).join("; ")}`);
  }
  if (!body.data) {
    throw new Error("LeetCode GraphQL: empty data");
  }
  return body.data;
}

function mapQuestion(raw: {
  title: string;
  titleSlug: string;
  difficulty: string;
  content: string;
  topicTags: { name: string; slug: string }[];
  similarQuestions: string;
  solution: { content: string } | null;
}): LeetCodeQuestionPayload {
  return {
    title: raw.title,
    titleSlug: raw.titleSlug,
    difficulty: raw.difficulty,
    content: raw.content,
    topicTags: raw.topicTags,
    similarQuestions: raw.similarQuestions,
    solutionContent: raw.solution?.content ?? null,
  };
}

export async function fetchActiveDaily(): Promise<DailyChallengePayload> {
  const data = await graphqlRequest<{
    activeDailyCodingChallengeQuestion: {
      date: string;
      link: string;
      question: Parameters<typeof mapQuestion>[0];
    };
  }>(QUERY_ACTIVE_DAILY, {});
  const node = data.activeDailyCodingChallengeQuestion;
  return {
    date: node.date,
    link: node.link,
    question: mapQuestion(node.question),
  };
}

export async function fetchQuestionBySlug(titleSlug: string): Promise<LeetCodeQuestionPayload> {
  const data = await graphqlRequest<{ question: Parameters<typeof mapQuestion>[0] }>(
    QUERY_QUESTION,
    { titleSlug },
  );
  return mapQuestion(data.question);
}

export interface RandomPickInput {
  calendarKey: string;
  salt: string;
  listFilters: QuestionListFilters;
  excludeTagSlugs: string[];
  maxScan: number;
}

/**
 * Deterministic slug for the calendar key: same inputs ⇒ same problem.
 * Scans forward from hash-derived index until a problem passes exclude tags.
 */
export async function pickRandomProblemSlug(input: RandomPickInput): Promise<string> {
  const filters = buildGraphqlFilters(input.listFilters);
  const firstPage = await graphqlRequest<{
    questionList: { totalNum: number; data: { titleSlug: string; topicTags: { slug: string }[] }[] };
  }>(QUERY_QUESTION_LIST_PAGE, { skip: 0, limit: 1, filters });

  const total = firstPage.questionList.totalNum;
  if (total === 0) {
    throw new Error("No LeetCode problems match the current filters (totalNum is 0).");
  }

  const seedBase = `${input.calendarKey}|${input.salt}|random-problem`;
  let start = hashToUint32(seedBase) % total;

  for (let attempt = 0; attempt < input.maxScan; attempt += 1) {
    const skip = (start + attempt) % total;
    const page = await graphqlRequest<{
      questionList: { data: { titleSlug: string; topicTags: { slug: string }[] }[] };
    }>(QUERY_QUESTION_LIST_PAGE, { skip, limit: 1, filters });

    const row = page.questionList.data[0];
    if (!row) {
      continue;
    }
    const slugs = new Set(row.topicTags.map((t) => t.slug.toLowerCase()));
    const excluded = input.excludeTagSlugs.some((ex) => slugs.has(ex.toLowerCase()));
    if (!excluded) {
      return row.titleSlug;
    }
  }

  throw new Error(
    `Could not find a problem without excluded tags after ${input.maxScan} attempts. Relax EXCLUDE_TAGS or INCLUDE_TAGS.`,
  );
}

export function listFiltersFromConfig(
  config: AppConfig,
  calendarKey: string,
): QuestionListFilters {
  const tags =
    config.INCLUDE_TAGS?.map((t) => t.toLowerCase()).filter(Boolean) ?? undefined;
  const difficulty = pickDifficultyForDay(
    config.DIFFICULTIES,
    config.RANDOM_SEED_SALT,
    calendarKey,
  );
  return {
    difficulty,
    tags: tags && tags.length > 0 ? tags : undefined,
  };
}

function pickDifficultyForDay(
  difficulties: LeetCodeDifficultyFilter[] | undefined,
  salt: string,
  calendarKey: string,
): LeetCodeDifficultyFilter | undefined {
  if (!difficulties || difficulties.length === 0) {
    return undefined;
  }
  const idx = hashToUint32(`${calendarKey}|${salt}|difficulty-pick`) % difficulties.length;
  return difficulties[idx];
}
