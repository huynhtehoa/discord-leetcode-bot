import { loadConfig } from "./config.js";
import {
  fetchActiveDaily,
  fetchQuestionBySlug,
  listFiltersFromConfig,
  pickRandomProblemSlug,
} from "./leetcode/client.js";
import { formatDailyMessage } from "./discord/formatDailyMessage.js";
import { formatDateKeyInTz } from "./time.js";

const RANDOM_SCAN_CAP = 200;

async function main(): Promise<void> {
  const config = loadConfig();
  const calendarKey = formatDateKeyInTz(new Date(), config.TZ);

  let question;
  let meta: { sourceLabel: string; dailyDate?: string };

  if (config.PROBLEM_SOURCE === "official_daily") {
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
  const embedJson = message.problem.embeds.map((e) => e.toJSON());

  console.log(
    JSON.stringify(
      { calendarKey, problemEmbeds: embedJson, solutionMessages: message.solutionMessages },
      null,
      2,
    ),
  );
}

await main();
