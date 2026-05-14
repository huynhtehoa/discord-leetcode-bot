import type { Client } from "discord.js";
import type { SqliteDb } from "./db.js";
import type { AppConfig } from "./config.js";
import { sendDailyToChannel } from "./discord/bot.js";
import { formatDailyMessage } from "./discord/formatDailyMessage.js";
import {
  fetchActiveDaily,
  fetchQuestionBySlug,
  listFiltersFromConfig,
  pickRandomProblemSlug,
} from "./leetcode/client.js";
import { findDailyPost, insertDailyPost, type PostSource } from "./db.js";
import { formatDateKeyInTz } from "./time.js";

const RANDOM_SCAN_CAP = 200;

export async function executeDailyJob(
  client: Client,
  db: SqliteDb,
  config: AppConfig,
): Promise<void> {
  const calendarKey = formatDateKeyInTz(new Date(), config.TZ);
  const source: PostSource = config.PROBLEM_SOURCE;

  const existing = findDailyPost(db, calendarKey, source);
  if (existing) {
    console.log(
      `[daily] skip: already posted for ${calendarKey} (${source}): ${existing.title_slug}`,
    );
    return;
  }

  let question;
  let meta: { sourceLabel: string; dailyDate?: string };

  if (source === "official_daily") {
    const daily = await fetchActiveDaily();
    question = await fetchQuestionBySlug(daily.question.titleSlug);
    meta = {
      sourceLabel: "LeetCode official Daily Challenge",
      dailyDate: daily.date,
    };
  } else {
    const listFilters = listFiltersFromConfig(config, calendarKey);
    const slug = await pickRandomProblemSlug({
      calendarKey,
      salt: config.RANDOM_SEED_SALT,
      listFilters,
      excludeTagSlugs: config.EXCLUDE_TAGS ?? [],
      maxScan: RANDOM_SCAN_CAP,
    });
    question = await fetchQuestionBySlug(slug);
    meta = { sourceLabel: "Random (filtered + deterministic)", dailyDate: undefined };
  }

  const message = formatDailyMessage(question, config, meta);
  await sendDailyToChannel(client, config, message);

  const outcome = insertDailyPost(db, {
    calendar_key: calendarKey,
    source,
    title_slug: question.titleSlug,
    title: question.title,
  });
  if (outcome === "duplicate") {
    console.warn("[daily] race: duplicate calendar insert ignored");
  } else {
    console.log(`[daily] posted ${question.titleSlug} for ${calendarKey} (${source})`);
  }
}
