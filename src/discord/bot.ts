import {
  Client,
  GatewayIntentBits,
  Partials,
} from "discord.js";
import { RESTJSONErrorCodes } from "discord-api-types/v10";
import type { AppConfig } from "../config.js";
import type { DailyMessagePayload } from "./formatDailyMessage.js";

function discordErrorCode(e: unknown): number | undefined {
  if (typeof e !== "object" || e === null || !("code" in e)) {
    return undefined;
  }
  const c = (e as { code: unknown }).code;
  return typeof c === "number" ? c : undefined;
}

export function createDiscordClient(): Client {
  return new Client({
    intents: [GatewayIntentBits.Guilds],
    partials: [Partials.Channel],
  });
}

export async function sendDailyToChannel(
  client: Client,
  config: Pick<AppConfig, "DISCORD_CHANNEL_ID">,
  payload: DailyMessagePayload,
): Promise<void> {
  let channel;
  try {
    channel = await client.channels.fetch(config.DISCORD_CHANNEL_ID);
  } catch (e) {
    const code = discordErrorCode(e);
    if (code === RESTJSONErrorCodes.MissingAccess) {
      throw new Error(
        `Discord "Missing Access" for channel id ${config.DISCORD_CHANNEL_ID}. ` +
          `The bot cannot see that channel. Fix: (1) Bot must be in the same server as the channel. ` +
          `(2) Channel ID must be the text channel you want (Developer Mode → right-click channel → Copy Channel ID). ` +
          `(3) In that channel's permission settings, grant the bot's role View Channel, Send Messages, and Embed Links ` +
          `(private categories need the role added explicitly).`,
      );
    }
    if (code === RESTJSONErrorCodes.UnknownChannel) {
      throw new Error(
        `Discord "Unknown Channel" for id ${config.DISCORD_CHANNEL_ID}. ` +
          `That id is not a channel the bot can resolve—double‑check you copied the channel id, not a user or server id.`,
      );
    }
    throw e;
  }
  if (!channel || !channel.isTextBased()) {
    throw new Error(`Channel ${config.DISCORD_CHANNEL_ID} is missing or not text-based.`);
  }
  if (!channel.isSendable()) {
    throw new Error(`Missing permission to send messages in channel ${config.DISCORD_CHANNEL_ID}.`);
  }
  await channel.send({ embeds: payload.problem.embeds });
  for (const text of payload.solutionMessages) {
    await channel.send({ content: text });
  }
}
