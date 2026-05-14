# Discord daily LeetCode bot

Posts one LeetCode problem per day to a Discord text channel: link, topics, difficulty, statement summary, related problems, and a spoiler-wrapped solution / explanation section.

## Requirements

- [Bun](https://bun.sh) 1.1+
- A [Discord application](https://discord.com/developers/applications) with a bot user
- Bot invited to your server with access to the target channel

## Discord setup

1. Create an application → **Bot** → reset token → copy `DISCORD_BOT_TOKEN`.
2. Enable **Privileged Gateway Intents**: not required for this bot (only `Guilds`).
3. OAuth2 → URL Generator: scopes **bot** and permissions **Send Messages**, **Embed Links**, **Attach Files** (optional, if you later add file attachments to messages).
4. Copy the target text channel’s ID (developer mode → right‑click channel → **Copy Channel ID**) → `DISCORD_CHANNEL_ID`.

## Configuration

Copy [`.env.example`](.env.example) to `.env` and set variables:

| Variable | Description |
|----------|-------------|
| `DISCORD_BOT_TOKEN` | Bot token (required) |
| `DISCORD_CHANNEL_ID` | Channel where the daily message is sent (required) |
| `DAILY_CRON` | [node-cron](https://github.com/node-cron/node-cron) expression (default `0 9 * * *` — 09:00) |
| `TZ` | IANA timezone for the cron schedule and calendar day key (default `UTC`) |
| `PROBLEM_SOURCE` | `official_daily` or `random` |
| `DIFFICULTIES` | Random mode: comma list of `EASY`, `MEDIUM`, `HARD` (omit for all). One difficulty is chosen per calendar day (deterministic). |
| `INCLUDE_TAGS` | Random mode: comma-separated topic slugs (e.g. `array,dynamic-programming`). LeetCode treats multiple tags as **AND**. |
| `EXCLUDE_TAGS` | Random mode: slugs to skip client-side after fetch (API has no exclude). |
| `RANDOM_SEED_SALT` | Optional string mixed into the deterministic seed for `random` mode |
| `SUMMARY_MAX_CHARS` | Max length of the plain-text summary (default `600`, max `4096`) |
| `RELATED_PROBLEMS_MAX` | Cap on related links (default `5`) |
| `SOLUTION_MAX_CHARS` | Truncation cap for solution text inside the spoiler (also clamped so the whole message stays within Discord’s 2000-character content limit) |
| `SQLITE_PATH` | SQLite file for idempotent daily log (default `./data/bot.sqlite`) |

## Run

Bun loads `.env` from the project root automatically (no extra loader).

```bash
bun install
cp .env.example .env
# edit .env

bun start
```

Optional typecheck / emit to `dist/`:

```bash
bun run build
```

Development (watch mode):

```bash
bun run dev
```

Print today’s payload **without** posting to Discord (still calls LeetCode; needs valid `.env` shape):

```bash
bun run dry-run
```

## Behavior

- **Official daily**: uses LeetCode’s active daily challenge, then loads full `question` detail (solution text when LeetCode returns it, `similarQuestions`, etc.).
- **Random**: builds filters from env, picks a deterministic index for the `(calendar day, salt)` pair, skips slugs that contain any `EXCLUDE_TAGS`, then loads full question detail.
- **Idempotency**: one row per `(calendar_key, PROBLEM_SOURCE)` in a SQLite file opened via Bun’s built-in [`bun:sqlite`](https://bun.sh/docs/api/sqlite) driver (no `better-sqlite3`). If the job runs twice the same day, the second run is skipped after the first successful post.

## LeetCode API notes

The bot calls `https://leetcode.com/graphql` with a `Referer: https://leetcode.com/` header. That endpoint is unofficial and may change; errors are logged and should be monitored in production.

## Tests

```bash
bun run test
```

## Deployment (Fly.io)

The repo includes a [`Dockerfile`](Dockerfile) and [`fly.toml`](fly.toml) for [Fly Machines](https://fly.io/docs/machines/). The bot is not an HTTP app; Fly’s `[http_service]` still expects a listener on `PORT`, so when `PORT` is set the process starts a tiny **GET → 200 `ok`** server on `0.0.0.0` while the Discord client runs as usual.

### Prereqs

- [Fly CLI](https://fly.io/docs/hands-on/install-flyctl/) (`fly`)
- A Fly account (`fly auth signup` / `fly auth login`)

### Steps

1. **Pick a unique app name** (globally unique on Fly). Either edit `app` in [`fly.toml`](fly.toml) or run:

   ```bash
   fly apps create your-leetcode-bot
   ```

   and set `app = "your-leetcode-bot"` in `fly.toml`.

2. **Set secrets** (at minimum token + channel; add the rest as needed):

   ```bash
   fly secrets set \
     DISCORD_BOT_TOKEN="your.discord.bot.token" \
     DISCORD_CHANNEL_ID="your-channel-snowflake" \
     TZ="Asia/Ho_Chi_Minh" \
     DAILY_CRON="0 9 * * *" \
     PROBLEM_SOURCE="official_daily"
   ```

   Omit secrets you do not use; optional keys from [`.env.example`](.env.example) can be added the same way.

3. **Deploy**

   ```bash
   fly deploy
   ```

4. **Logs**

   ```bash
   fly logs
   ```

### GitHub Actions

The workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs **`bun run build`** and **`bun run test`** on every **pull request**, and on every **push to `master`** it runs those checks then **`flyctl deploy --remote-only`** if `FLY_API_TOKEN` is configured.

1. Create a deploy token (example):

   ```bash
   fly tokens create deploy -x 999999h
   ```

2. In the GitHub repo: **Settings → Secrets and variables → Actions → New repository secret**  
   - Name: `FLY_API_TOKEN`  
   - Value: the token string  

3. Ensure the **`app`** name in [`fly.toml`](fly.toml) matches the Fly app you deploy to (same as `fly apps list`).

If your default branch is **`main`** instead of `master`, change the `branches` filter in the workflow (and the `deploy` job’s `if` if you split conditions).

### SQLite on Fly

By default `SQLITE_PATH` resolves under the app working directory on an **ephemeral** disk (fine for “at most one post per day” dedupe; you may get a repeat if the machine is recreated and the DB is lost). To **persist** across deploys, create a [volume](https://fly.io/docs/reference/volumes/), uncomment `[[mounts]]` in `fly.toml`, set e.g. `SQLITE_PATH=/data/bot.sqlite`, and redeploy.

### Other hosts

Any VPS or platform that can run **Bun** (or Docker) as a **long-lived process** works the same way; omit `PORT` locally so the health server is not started.

## License

[MIT](LICENSE)

