import { Events } from "discord.js";
import { loadConfig } from "./config.js";
import { openDatabase } from "./db.js";
import { createDiscordClient } from "./discord/bot.js";
import { assertValidCron, startDailyScheduler } from "./scheduler.js";

/** Fly.io `[http_service]` expects something listening on `PORT` (health / keep-alive). */
function startFlyHealthServerIfPortSet(): void {
  const raw = process.env.PORT;
  if (raw === undefined || raw === "") {
    return;
  }
  const port = Number(raw);
  if (Number.isNaN(port) || port <= 0) {
    return;
  }
  if (typeof Bun === "undefined") {
    console.warn("[health] PORT is set but Bun is not available; skipping HTTP health server.");
    return;
  }
  Bun.serve({
    hostname: "0.0.0.0",
    port,
    fetch: () =>
      new Response("ok\n", {
        status: 200,
        headers: { "content-type": "text/plain; charset=utf-8" },
      }),
  });
  console.log(`[health] listening on 0.0.0.0:${port} (Fly.io)`);
}

const config = loadConfig();
assertValidCron(config.DAILY_CRON);
startFlyHealthServerIfPortSet();
const db = openDatabase(config.SQLITE_PATH);
const client = createDiscordClient();

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
  startDailyScheduler(readyClient, db, config);
  console.log(
    `[scheduler] cron="${config.DAILY_CRON}" timezone=${config.TZ} source=${config.PROBLEM_SOURCE}`,
  );
});

await client.login(config.DISCORD_BOT_TOKEN);
