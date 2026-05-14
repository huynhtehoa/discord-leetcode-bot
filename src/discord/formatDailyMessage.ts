import { EmbedBuilder } from "discord.js";
import type { AppConfig } from "../config.js";
import type { LeetCodeQuestionPayload } from "../leetcode/types.js";
import { leetcodeHtmlToDiscord, stripHtmlToText, truncateText } from "../leetcode/html.js";
import { parseSimilarQuestions } from "../leetcode/similar.js";

const PROBLEM_BASE = "https://leetcode.com/problems";
/** Discord message content limit. */
const DISCORD_CONTENT_MAX = 2000;
/** Inner text per spoiler block (paragraph-aware packing below). */
const SPOILER_CHUNK_INNER = 750;

export function problemUrl(titleSlug: string): string {
  return `${PROBLEM_BASE}/${titleSlug}/`;
}

function buildSolutionSection(
  question: LeetCodeQuestionPayload,
  solutionMaxChars: number,
): string {
  const editorialUrl = `${PROBLEM_BASE}/${question.titleSlug}/solution`;
  const discussionUrl = `${PROBLEM_BASE}/${question.titleSlug}/discuss`;

  if (question.solutionContent) {
    const plain = truncateText(leetcodeHtmlToDiscord(question.solutionContent), solutionMaxChars);
    return [
      "## Solutions & approaches",
      "",
      "_Official / editorial-style content (truncated if long)._",
      "",
      plain,
      "",
      `Full write-up on LeetCode: ${editorialUrl}`,
    ].join("\n");
  }

  return [
    "## Solutions & approaches",
    "",
    "_No public solution body was returned by LeetCode for this request._",
    "Read the discussion and editorial on-site:",
    `- ${editorialUrl}`,
    `- ${discussionUrl}`,
    "",
    "### Quick angle (not an official answer)",
    summarizeHeuristic(question),
  ].join("\n");
}

function summarizeHeuristic(question: LeetCodeQuestionPayload): string {
  const tags = question.topicTags.map((t) => t.name).join(", ");
  const opener = stripHtmlToText(question.content).slice(0, 400);
  return [
    `- Difficulty: ${question.difficulty}`,
    tags ? `- Topics to lean on: ${tags}` : "",
    `- Restate the task from the first lines: ${truncateText(opener, 280)}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Spoiler chunks: prefer paragraph boundaries so markdown is not split mid-line. */
function toSpoilerChunks(text: string, maxInner: number): string[] {
  const sanitized = text.replace(/\|\|/g, "‖");
  const paragraphs = sanitized.split(/\n\n+/);
  const chunks: string[] = [];
  let current = "";

  const flush = (): void => {
    if (current.length > 0) {
      chunks.push(`||${current}||`);
      current = "";
    }
  };

  for (const para of paragraphs) {
    if (para.length > maxInner) {
      flush();
      for (let i = 0; i < para.length; i += maxInner) {
        chunks.push(`||${para.slice(i, i + maxInner)}||`);
      }
      continue;
    }
    const joiner = current.length > 0 ? "\n\n" : "";
    const candidate = current + joiner + para;
    if (candidate.length <= maxInner) {
      current = candidate;
    } else {
      flush();
      current = para;
    }
  }
  flush();
  return chunks;
}

/**
 * Pack spoiler chunks into one or more messages under DISCORD_CONTENT_MAX.
 * Each chunk is already `||...||`.
 */
function packSpoilerChunksIntoMessages(
  visiblePreamble: string,
  chunks: string[],
): string[] {
  const messages: string[] = [];
  let current = visiblePreamble.trimEnd();

  for (const chunk of chunks) {
    const sep = current.length > 0 ? "\n" : "";
    const candidate = `${current}${sep}${chunk}`;
    if (candidate.length <= DISCORD_CONTENT_MAX) {
      current = candidate;
    } else {
      messages.push(current);
      current = `_…continued._\n\n${chunk}`;
    }
  }
  if (current.length > 0) {
    messages.push(current);
  }
  return messages;
}

export interface DailyMessagePayload {
  /** First message: problem only (rich embed). */
  problem: { embeds: EmbedBuilder[] };
  /** Later messages: spoiler-wrapped solution (tap each grey block if split). */
  solutionMessages: string[];
}

export function formatDailyMessage(
  question: LeetCodeQuestionPayload,
  config: AppConfig,
  meta: { sourceLabel: string; dailyDate?: string },
): DailyMessagePayload {
  const summary = truncateText(
    leetcodeHtmlToDiscord(question.content),
    config.SUMMARY_MAX_CHARS,
  );
  const topics = question.topicTags.map((t) => `\`${t.name}\``).join(", ") || "_none listed_";

  const related = parseSimilarQuestions(question.similarQuestions)
    .slice(0, config.RELATED_PROBLEMS_MAX)
    .map((r) => `• [${r.title}](${problemUrl(r.titleSlug)}) (${r.difficulty})`)
    .join("\n");

  const mainEmbed = new EmbedBuilder()
    .setTitle(`Today's LeetCode — ${question.title}`)
    .setURL(problemUrl(question.titleSlug))
    .setColor(0xf89f1b)
    .setDescription(
      truncateText(
        summary.length > 0 ? summary : "_No summary extracted._",
        4096,
      ),
    )
    .addFields(
      { name: "Source", value: meta.sourceLabel, inline: true },
      { name: "Difficulty", value: question.difficulty, inline: true },
      ...(meta.dailyDate
        ? [{ name: "LeetCode daily date", value: meta.dailyDate, inline: true }]
        : []),
      { name: "Practices / topics", value: truncateText(topics, 1024) },
      {
        name: "Related problems",
        value: truncateText(related.length > 0 ? related : "_None returned by LeetCode._", 1024),
      },
    )
    .setFooter({
      text: "Next message: solutions & approaches (tap spoilers to reveal).",
    });

  const solutionBody = buildSolutionSection(question, config.SOLUTION_MAX_CHARS);
  const preamble =
    `**Problem** — see the embed **above** (summary, topics, related).\n\n` +
    `_Tap each blurred block below to reveal solutions & approaches._\n`;

  const spoilerChunks = toSpoilerChunks(solutionBody, SPOILER_CHUNK_INNER);
  const solutionMessages = packSpoilerChunksIntoMessages(preamble, spoilerChunks);

  return {
    problem: { embeds: [mainEmbed] },
    solutionMessages,
  };
}
