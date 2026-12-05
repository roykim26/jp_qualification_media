// Read-only access-log report for the Caddy JSON access log (A1 fallback
// analytics). No database access, no network, no writes: it only reads the
// log files given on the command line and prints an aggregate report.
//
// Usage (on the server, from the repository root):
//   node scripts/access-report.mjs deploy/caddy-logs/access.log
//   node scripts/access-report.mjs deploy/caddy-logs/access.log --since=2026-11-14 --top=20
//   node scripts/access-report.mjs deploy/caddy-logs/access.log --json
//
// The Caddy site block writes /var/log/caddy/access.log (JSON, rotated at
// 10mb x 5) and deploy/docker-compose.prod.yml bind-mounts it to
// deploy/caddy-logs/ on the host. Dates are aggregated in Asia/Tokyo (JST).

import { readFileSync } from 'node:fs';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const jstDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// Conservative bot/script filter. Empty user agents are treated as bots so
// that "unique IP" stays a human-ish visitor count.
const BOT_PATTERN =
  /bot|crawler|spider|slurp|curl|wget|python-requests|headlesschrome|lighthouse|pingdom|uptimerobot|ahrefs|semrush|mj12|dotbot|petalbot|bytespider|yandex|baiduspider|facebookexternalhit|embedly|outbrain|pinterestbot/i;

const SEARCH_HOST_PATTERN =
  /(^|\.)(google\.[a-z]{2,3}(\.[a-z]{2})?|bing\.com|duckduckgo\.com|baidu\.com|yahoo\.co\.jp)$/i;

const SNS_HOST_PATTERN =
  /(^|\.)(t\.co|twitter\.com|x\.com|facebook\.com|instagram\.com|line\.me|youtube\.com|threads\.net|bsky\.app)$/i;

// GEO: AI answer engines cite and recommend pages, so their crawlers are
// counted separately from generic bots. `Google-Extended` only appears on
// robots.txt requests (it gates Gemini grounding, not Googlebot indexing);
// keeping it visible is the point.
const AI_CRAWLER_PATTERNS = [
  [/GPTBot/i, 'gptbot'],
  [/OAI-SearchBot/i, 'oaiSearchBot'],
  [/ChatGPT-User/i, 'chatgptUser'],
  [/PerplexityBot/i, 'perplexityBot'],
  [/Perplexity-User/i, 'perplexityUser'],
  [/Claude-SearchBot/i, 'claudeSearchBot'],
  [/ClaudeBot/i, 'claudeBot'],
  [/Claude-User/i, 'claudeUser'],
  [/Google-Extended/i, 'googleExtended'],
  [/CCBot/i, 'ccbot'],
  [/Applebot-Extended/i, 'applebotExtended'],
  [/meta-externalagent/i, 'metaExternalAgent'],
];

const AI_REFERRER_PATTERNS = [
  [/^(?:www\.)?(?:chatgpt\.com|chat\.openai\.com|openai\.com)$/i, 'chatgpt'],
  [/^(?:www\.)?perplexity\.ai$/i, 'perplexity'],
  [/^(?:www\.)?(?:gemini\.google\.com|bard\.google\.com)$/i, 'gemini'],
  [/^(?:www\.)?copilot\.microsoft\.com$/i, 'copilot'],
  [
    /^(?:www\.)?(?:claude\.ai|you\.com|phind\.com|kagi\.com|poe\.com)$/i,
    'other',
  ],
];

const ASSET_PATTERN =
  /\.(png|jpe?g|gif|svg|webp|ico|css|js|mjs|woff2?|ttf|map)$/i;

// T18: automated WordPress/.env/.git probes make the raw 404 rate meaningless
// (the 2026-11-24 log window had 2800 404s, of which only 11 were real site
// paths). These patterns identify that scanner noise so the report can show a
// real-404 signal separately. Deliberately narrow: only well-known probe
// shapes, never a legitimate content path.
const SCANNER_PATH_PATTERN =
  /^(?:\/(?:wp-|xmlrpc\.php|cgi-bin|phpmyadmin|administrator|vendor|node_modules|\.env|\.git|\.svn|\.hg|\.aws|\.ssh|\.DS_Store|service-account\.json|server-status|server-info|actuator|manager\/html|drupal|django-admin|telescope|horizon)|.*\/\.(?:env|git|svn|aws|ssh)\/)/i;
const SCANNER_FILE_PATTERN = /\.(php|asp|aspx|jsp|war|sql|bak|old|swp)[/?]?$/i;

export function isScannerNoise(pathname) {
  if (typeof pathname !== 'string') return false;
  return (
    SCANNER_PATH_PATTERN.test(pathname) || SCANNER_FILE_PATTERN.test(pathname)
  );
}

export function parseAccessLine(line) {
  if (typeof line !== 'string' || !line.trim()) return null;
  let record;
  try {
    record = JSON.parse(line);
  } catch {
    return null;
  }
  const request = record?.request;
  if (!request || typeof request.uri !== 'string') return null;
  if (typeof record.ts !== 'number') return null;
  const time = new Date(record.ts * 1000);
  if (Number.isNaN(time.getTime())) return null;
  const headers = request.headers ?? {};
  const firstHeader = (name) => {
    const value = headers[name];
    return Array.isArray(value) && typeof value[0] === 'string' ? value[0] : '';
  };
  const queryIndex = request.uri.indexOf('?');
  const pathname =
    queryIndex >= 0 ? request.uri.slice(0, queryIndex) : request.uri;
  const query = queryIndex >= 0 ? request.uri.slice(queryIndex + 1) : '';
  const clientIp =
    typeof request.client_ip === 'string' && request.client_ip
      ? request.client_ip
      : typeof request.remote_ip === 'string'
        ? request.remote_ip
        : '';
  return {
    time,
    date: jstDateFormatter.format(time),
    method: typeof request.method === 'string' ? request.method : '',
    host: typeof request.host === 'string' ? request.host : '',
    pathname,
    query,
    status: typeof record.status === 'number' ? record.status : 0,
    clientIp,
    referer: firstHeader('Referer'),
    userAgent: firstHeader('User-Agent'),
  };
}

export function isBot(userAgent) {
  if (typeof userAgent !== 'string' || !userAgent.trim()) return true;
  if (/^node$/i.test(userAgent.trim())) return true;
  return BOT_PATTERN.test(userAgent);
}

export function classifyAiCrawler(userAgent) {
  if (typeof userAgent !== 'string') return null;
  for (const [pattern, name] of AI_CRAWLER_PATTERNS) {
    if (pattern.test(userAgent)) return name;
  }
  return null;
}

export function classifyAiReferrer(referer) {
  if (typeof referer !== 'string' || !referer) return null;
  let host;
  try {
    host = new URL(referer).hostname;
  } catch {
    return null;
  }
  if (!host) return null;
  for (const [pattern, name] of AI_REFERRER_PATTERNS) {
    if (pattern.test(host)) return name;
  }
  return null;
}

export function classifyReferer(referer, siteHost = 'shikakucheck.com') {
  if (!referer) return 'direct';
  let host;
  try {
    host = new URL(referer).hostname;
  } catch {
    return 'other';
  }
  if (!host) return 'other';
  if (host === siteHost || host === `www.${siteHost}`) return 'internal';
  // AI hosts must win over the search pattern: gemini.google.com would
  // otherwise be classified as an ordinary Google search referrer.
  if (classifyAiReferrer(referer)) return 'ai';
  if (SEARCH_HOST_PATTERN.test(host)) return 'search';
  if (SNS_HOST_PATTERN.test(host)) return 'sns';
  return 'other';
}

function featureFor(entry) {
  const path = entry.pathname;
  if (path.startsWith('/ics/') || path.startsWith('/api/v1/ics')) return 'ics';
  if (
    (path === '/shikaku' || path === '/shikaku/') &&
    /(^|&)q=[^&]+/.test(entry.query)
  )
    return 'search';
  if (path === '/compare' || path.startsWith('/compare/')) return 'compare';
  return null;
}

export function summarize(entries, options = {}) {
  const {
    since = '',
    until = '',
    top = 15,
    siteHost = 'shikakucheck.com',
  } = options;
  const filtered = entries.filter(
    (entry) =>
      (!since || entry.date >= since) && (!until || entry.date <= until),
  );
  const human = filtered.filter((entry) => !isBot(entry.userAgent));
  const uniqueIps = new Set(
    human.map((entry) => entry.clientIp).filter(Boolean),
  ).size;

  const byStatus = {};
  for (const entry of filtered) {
    byStatus[entry.status] = (byStatus[entry.status] ?? 0) + 1;
  }

  const scannerNoise = filtered.filter(
    (entry) => entry.status >= 400 && isScannerNoise(entry.pathname),
  );
  const realNotFound = filtered.filter(
    (entry) => entry.status === 404 && !isScannerNoise(entry.pathname),
  );
  const scannerPaths = new Map();
  for (const entry of scannerNoise) {
    scannerPaths.set(
      entry.pathname,
      (scannerPaths.get(entry.pathname) ?? 0) + 1,
    );
  }
  const realPaths = new Map();
  for (const entry of realNotFound) {
    realPaths.set(entry.pathname, (realPaths.get(entry.pathname) ?? 0) + 1);
  }
  const topCounts = (map) =>
    [...map.entries()]
      .map(([path, count]) => ({ path, count }))
      .sort(
        (left, right) =>
          right.count - left.count || left.path.localeCompare(right.path),
      )
      .slice(0, top);

  const referrers = {
    direct: 0,
    search: 0,
    sns: 0,
    internal: 0,
    ai: 0,
    other: 0,
  };
  const aiReferrals = {
    chatgpt: 0,
    perplexity: 0,
    gemini: 0,
    copilot: 0,
    other: 0,
  };
  const pageCounts = new Map();
  const featureStats = {
    ics: { requests: 0, ips: new Set() },
    search: { requests: 0, ips: new Set() },
    compare: { requests: 0, ips: new Set() },
  };
  const dayStats = new Map();
  for (const entry of human) {
    referrers[classifyReferer(entry.referer, siteHost)] += 1;
    const aiReferral = classifyAiReferrer(entry.referer);
    if (aiReferral) aiReferrals[aiReferral] += 1;
    const isPageView =
      (entry.method === 'GET' || entry.method === 'HEAD') &&
      entry.status > 0 &&
      entry.status < 400 &&
      !ASSET_PATTERN.test(entry.pathname);
    if (isPageView) {
      pageCounts.set(entry.pathname, (pageCounts.get(entry.pathname) ?? 0) + 1);
    }
    const feature = featureFor(entry);
    if (feature) {
      featureStats[feature].requests += 1;
      if (entry.clientIp) featureStats[feature].ips.add(entry.clientIp);
    }
    const day = dayStats.get(entry.date) ?? { requests: 0, ips: new Set() };
    day.requests += 1;
    if (entry.clientIp) day.ips.add(entry.clientIp);
    dayStats.set(entry.date, day);
  }

  const topPages = [...pageCounts.entries()]
    .map(([path, count]) => ({ path, count }))
    .sort(
      (left, right) =>
        right.count - left.count || left.path.localeCompare(right.path),
    )
    .slice(0, top);

  const featureUsage = Object.fromEntries(
    Object.entries(featureStats).map(([feature, stats]) => [
      feature,
      { requests: stats.requests, uniqueIps: stats.ips.size },
    ]),
  );

  const days = [...dayStats.entries()]
    .map(([date, stats]) => ({
      date,
      requests: stats.requests,
      uniqueIps: stats.ips.size,
    }))
    .sort((left, right) => left.date.localeCompare(right.date));

  // AI crawler coverage is measured across every request (bots included) but
  // excludes static assets: "did PerplexityBot fetch our pages" is the question,
  // not "did it fetch the stylesheet".
  const aiBotCounts = {};
  const aiBotPaths = new Map();
  for (const [, name] of AI_CRAWLER_PATTERNS) aiBotCounts[name] = 0;
  for (const entry of filtered) {
    const bot = classifyAiCrawler(entry.userAgent);
    if (!bot) continue;
    aiBotCounts[bot] += 1;
    if (!ASSET_PATTERN.test(entry.pathname)) {
      aiBotPaths.set(entry.pathname, (aiBotPaths.get(entry.pathname) ?? 0) + 1);
    }
  }
  const aiBotTotal = Object.values(aiBotCounts).reduce(
    (sum, count) => sum + count,
    0,
  );

  const serverErrors = filtered.filter((entry) => entry.status >= 500);
  const errorPaths = new Map();
  for (const entry of serverErrors) {
    const key = `${entry.status} ${entry.pathname}`;
    errorPaths.set(key, (errorPaths.get(key) ?? 0) + 1);
  }
  const top5xx = [...errorPaths.entries()]
    .map(([key, count]) => {
      const space = key.indexOf(' ');
      return {
        status: Number(key.slice(0, space)),
        path: key.slice(space + 1),
        count,
      };
    })
    .sort(
      (left, right) =>
        right.count - left.count ||
        left.status - right.status ||
        left.path.localeCompare(right.path),
    )
    .slice(0, top);

  return {
    status: 'ok',
    window: { since: since || null, until: until || null },
    totals: {
      requests: filtered.length,
      human: human.length,
      bot: filtered.length - human.length,
      uniqueIps,
    },
    byStatus,
    noise: {
      scannerRequests: scannerNoise.length,
      scannerShare: filtered.length ? scannerNoise.length / filtered.length : 0,
      real404: realNotFound.length,
      topScannerPaths: topCounts(scannerPaths),
      topReal404Paths: topCounts(realPaths),
    },
    referrers,
    ai: {
      crawlers: {
        total: aiBotTotal,
        byBot: aiBotCounts,
        topPaths: topCounts(aiBotPaths),
      },
      referrals: {
        total: Object.values(aiReferrals).reduce(
          (sum, count) => sum + count,
          0,
        ),
        ...aiReferrals,
      },
    },
    errors: {
      server5xx: serverErrors.length,
      top5xx,
    },
    featureUsage,
    topPages,
    days,
  };
}

export function renderTextReport(report, files) {
  const lines = [];
  lines.push('アクセスログ集計（読み取り専用・JST）');
  lines.push(`対象ファイル: ${files.join(', ')}`);
  const { since, until } = report.window;
  lines.push(`期間: ${since ?? '最古'} 〜 ${until ?? '最新'}`);
  const { totals } = report;
  lines.push(
    `総リクエスト: ${totals.requests}（人間 ${totals.human} / ボット ${totals.bot}）`,
  );
  lines.push(`ユニークIP（人間）: ${totals.uniqueIps}`);
  const statusText = Object.entries(report.byStatus)
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([status, count]) => `${status}=${count}`)
    .join(' ');
  lines.push(`ステータス: ${statusText || 'なし'}`);
  const noise = report.noise;
  if (noise) {
    lines.push(
      `404内訳: 実ページ ${noise.real404} / スキャナノイズ ${noise.scannerRequests}（全体の${Math.round(noise.scannerShare * 100)}%）`,
    );
    if (noise.topReal404Paths.length > 0) {
      lines.push(
        `  実404: ${noise.topReal404Paths.map((p) => `${p.path}(${p.count})`).join(' ')}`,
      );
    }
  }
  const ref = report.referrers;
  lines.push(
    `参照元: 直接=${ref.direct} 検索=${ref.search} SNS=${ref.sns} 内部=${ref.internal} AI=${ref.ai} その他=${ref.other}`,
  );
  const ai = report.ai;
  if (ai) {
    const botText = Object.entries(ai.crawlers.byBot)
      .filter(([, count]) => count > 0)
      .map(([name, count]) => `${name}=${count}`)
      .join(' ');
    lines.push(
      `AIクローラー: 合計=${ai.crawlers.total}${botText ? `（${botText}）` : ''}`,
    );
    if (ai.crawlers.topPaths.length > 0) {
      lines.push(
        `  AI取得ページ: ${ai.crawlers.topPaths.map((p) => `${p.path}(${p.count})`).join(' ')}`,
      );
    }
    const referralText = Object.entries(ai.referrals)
      .filter(([name, count]) => name !== 'total' && count > 0)
      .map(([name, count]) => `${name}=${count}`)
      .join(' ');
    lines.push(
      `AI参照: 合計=${ai.referrals.total}${referralText ? `（${referralText}）` : ''}`,
    );
  }
  const errors = report.errors;
  if (errors) {
    lines.push(`5xx: ${errors.server5xx}件`);
    if (errors.top5xx.length > 0) {
      lines.push(
        `  ${errors.top5xx.map((e) => `${e.status} ${e.path}(${e.count})`).join(' ')}`,
      );
    }
  }
  const featureText = Object.entries(report.featureUsage)
    .map(
      ([feature, stats]) =>
        `${feature}=${stats.requests}件/${stats.uniqueIps}IP`,
    )
    .join(' ');
  lines.push(`機能利用: ${featureText}`);
  lines.push('上位ページ:');
  if (report.topPages.length === 0) lines.push('  （なし）');
  report.topPages.forEach((page, index) => {
    lines.push(`  ${index + 1}. ${page.path} (${page.count})`);
  });
  lines.push('日別:');
  if (report.days.length === 0) lines.push('  （なし）');
  for (const day of report.days) {
    lines.push(`  ${day.date}: ${day.requests}リクエスト / ${day.uniqueIps}IP`);
  }
  return lines.join('\n') + '\n';
}

function parseArgs(argv) {
  const files = [];
  const options = { since: '', until: '', top: 15, json: false };
  for (const arg of argv) {
    if (arg.startsWith('--since=')) options.since = arg.slice(8);
    else if (arg.startsWith('--until=')) options.until = arg.slice(8);
    else if (arg.startsWith('--top=')) options.top = Number(arg.slice(6)) || 15;
    else if (arg === '--json') options.json = true;
    else if (arg.startsWith('--')) {
      throw new Error(`unknown option: ${arg}`);
    } else files.push(arg);
  }
  return { files, options };
}

function main() {
  let parsed;
  try {
    parsed = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(String(error instanceof Error ? error.message : error));
    process.exit(1);
  }
  const { files, options } = parsed;
  if (files.length === 0) {
    console.error(
      'usage: node scripts/access-report.mjs <access.log...> [--since=YYYY-MM-DD] [--until=YYYY-MM-DD] [--top=N] [--json]',
    );
    process.exit(1);
  }
  const entries = [];
  let skipped = 0;
  for (const file of files) {
    let content;
    try {
      content = readFileSync(file, 'utf8');
    } catch (error) {
      console.error(
        `cannot read ${file}: ${error instanceof Error ? error.message : String(error)}`,
      );
      process.exit(1);
    }
    for (const line of content.split('\n')) {
      const entry = parseAccessLine(line);
      if (entry) entries.push(entry);
      else if (line.trim()) skipped += 1;
    }
  }
  const report = summarize(entries, options);
  report.skippedLines = skipped;
  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    process.stdout.write(renderTextReport(report, files));
    if (skipped > 0) console.log(`（解析不能行: ${skipped}）`);
  }
}

// Only run the CLI when executed directly (not when imported by tests).
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
