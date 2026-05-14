import cron from "node-cron";
import type { Client } from "discord.js";
import type { SqliteDb } from "./db.js";
import type { AppConfig } from "./config.js";
import { executeDailyJob } from "./dailyJob.js";

export function assertValidCron(expression: string): void {
  if (!cron.validate(expression)) {
    throw new Error(`Invalid DAILY_CRON expression: ${expression}`);
  }
}

export function startDailyScheduler(
  client: Client,
  db: SqliteDb,
  config: AppConfig,
): cron.ScheduledTask {
  const task = cron.schedule(
    config.DAILY_CRON,
    () => {
      void executeDailyJob(client, db, config).catch((err: Error) => {
        console.error("[daily] job failed:", err);
      });
    },
    { timezone: config.TZ },
  );
  return task;
}
