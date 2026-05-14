import { z } from "zod";

const difficultyEnum = z.enum(["EASY", "MEDIUM", "HARD"]);

function parseCommaList(value: string | undefined): string[] {
  if (value === undefined || value.trim() === "") {
    return [];
  }
  return value
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

const envSchema = z.object({
  DISCORD_BOT_TOKEN: z.string().min(1, "DISCORD_BOT_TOKEN is required"),
  DISCORD_CHANNEL_ID: z.string().min(1, "DISCORD_CHANNEL_ID is required"),
  DAILY_CRON: z.string().default("0 9 * * *"),
  TZ: z.string().default("UTC"),
  PROBLEM_SOURCE: z.enum(["official_daily", "random"]).default("official_daily"),
  DIFFICULTIES: z
    .string()
    .optional()
    .transform((raw) => {
      const list = parseCommaList(raw).map((d) => d.toUpperCase());
      if (list.length === 0) {
        return undefined;
      }
      return z.array(difficultyEnum).parse(list);
    }),
  INCLUDE_TAGS: z
    .string()
    .optional()
    .transform(parseCommaList),
  EXCLUDE_TAGS: z
    .string()
    .optional()
    .transform(parseCommaList),
  RANDOM_SEED_SALT: z.string().optional().default(""),
  SUMMARY_MAX_CHARS: z.coerce.number().int().positive().max(4096).default(600),
  RELATED_PROBLEMS_MAX: z.coerce.number().int().min(1).max(25).default(5),
  SOLUTION_MAX_CHARS: z.coerce.number().int().positive().default(3500),
  SQLITE_PATH: z.string().default("./data/bot.sqlite"),
});

export type AppConfig = z.infer<typeof envSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const detail = parsed.error.flatten().fieldErrors;
    throw new Error(`Invalid configuration: ${JSON.stringify(detail, null, 2)}`);
  }
  return parsed.data;
}
