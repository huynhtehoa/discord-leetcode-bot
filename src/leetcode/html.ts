/** Collapse whitespace after stripping tags. */
export function stripHtmlToText(html: string): string {
  const noScripts = html.replace(/<script[\s\S]*?<\/script>/gi, " ");
  const noStyles = noScripts.replace(/<style[\s\S]*?<\/style>/gi, " ");
  const replaced = noStyles
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<\/h[1-6]>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  return normalizeWhitespace(decodeBasicEntities(replaced));
}

export function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) {
    return text;
  }
  const slice = text.slice(0, maxChars - 1).trimEnd();
  return `${slice}…`;
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'");
}

function normalizeWhitespace(text: string): string {
  return text
    .replace(/\s+\n/g, "\n")
    .replace(/\n\s+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Plain one line from a small HTML fragment (heading label, link text, etc.). */
function fragmentToPlain(html: string): string {
  return normalizeWhitespace(
    decodeBasicEntities(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<[^>]+>/g, " "),
    ),
  ).replace(/\s+/g, " ");
}

/**
 * Turn LeetCode editorial / statement HTML into something readable in Discord:
 * headings (capped at ###), bold, lists, links, code fences, flattened $math$, no raw `---`.
 */
export function leetcodeHtmlToDiscord(html: string): string {
  let s = html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");

  s = s.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_m, inner: string) => {
    const body = decodeBasicEntities(inner.replace(/<[^>]+>/g, "")).trimEnd();
    return `\n\`\`\`\n${body}\n\`\`\`\n`;
  });

  s = s.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, level: string, inner: string) => {
    const lv = Math.min(Number(level), 3);
    const hashes = "#".repeat(lv);
    return `\n${hashes} ${fragmentToPlain(inner)}\n`;
  });

  for (let pass = 0; pass < 8; pass += 1) {
    const next = s
      .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, (_m, inner: string) => `**${fragmentToPlain(inner)}**`)
      .replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, (_m, inner: string) => `**${fragmentToPlain(inner)}**`)
      .replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, (_m, inner: string) => `_${fragmentToPlain(inner)}_`)
      .replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, (_m, inner: string) => `_${fragmentToPlain(inner)}_`);
    if (next === s) {
      break;
    }
    s = next;
  }

  s = s.replace(
    /<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,
    (_m, href: string, inner: string) => `[${fragmentToPlain(inner)}](${href})`,
  );

  s = s
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<\/li>/gi, "")
    .replace(/<\/?ul[^>]*>/gi, "\n")
    .replace(/<\/?ol[^>]*>/gi, "\n");

  s = s.replace(/<p[^>]*>/gi, "\n").replace(/<\/p>/gi, "\n");
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<\/div>/gi, "\n");

  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, (_m, inner: string) => {
    const t = fragmentToPlain(inner).replace(/`/g, "'");
    return `\`${t}\``;
  });

  s = s.replace(/<[^>]+>/g, " ");

  s = normalizeWhitespace(decodeBasicEntities(s));

  s = flattenInlineMath(s);
  s = capDiscordHeadingDepth(s);
  s = stripMarkdownHorizontalRules(s);
  s = removeEmptyImplementationHeading(s);
  return normalizeWhitespace(s);
}

/** Discord supports up to ###; deeper hashes show as raw text. */
function capDiscordHeadingDepth(md: string): string {
  return md.replace(/^(#{4,})\s/gm, "### ");
}

function stripMarkdownHorizontalRules(md: string): string {
  return md
    .replace(/^\s*([-*_])\s*\1\s*\1\s*$/gm, "")
    .replace(/^\s*-{3,}\s*$/gm, "");
}

/**
 * Remove an "Implementation" heading when it is immediately followed by another heading (no body).
 */
function removeEmptyImplementationHeading(md: string): string {
  return md.replace(/(^|\n)(#{1,3}\s+Implementation)\s*\n+(?=#{)/g, "$1");
}

/** LeetCode uses `$...$`; Discord has no LaTeX — strip delimiters and lighten TeX escapes. */
function flattenInlineMath(text: string): string {
  let s = text.replace(/\$\$[\s\S]*?\$\$/g, "\n_(math expression — see LeetCode editorial)_\n");
  s = s.replace(/\$([^$\n]+)\$/g, (_m, inner: string) =>
    inner
      .replace(/\\text\{([^}]*)\}/g, "$1")
      .replace(/\\mathrm\{([^}]*)\}/g, "$1")
      .replace(/\\log/g, "log")
      .replace(/\\cdot/g, "·")
      .replace(/\\,/g, " ")
      .replace(/\\\s+/g, " ")
      .replace(/\\[a-zA-Z]+/g, ""),
  );
  return s;
}
