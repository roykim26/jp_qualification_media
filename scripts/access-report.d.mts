export type AccessEntry = {
  time: Date;
  date: string;
  method: string;
  host: string;
  pathname: string;
  query: string;
  status: number;
  clientIp: string;
  referer: string;
  userAgent: string;
};

export type AccessReport = {
  status: 'ok';
  window: { since: string | null; until: string | null };
  totals: { requests: number; human: number; bot: number; uniqueIps: number };
  byStatus: Record<number, number>;
  referrers: {
    direct: number;
    search: number;
    sns: number;
    internal: number;
    ai: number;
    other: number;
  };
  ai: {
    crawlers: {
      total: number;
      byBot: Record<string, number>;
      topPaths: { path: string; count: number }[];
    };
    referrals: {
      total: number;
      chatgpt: number;
      perplexity: number;
      gemini: number;
      copilot: number;
      other: number;
    };
  };
  errors: {
    server5xx: number;
    top5xx: { status: number; path: string; count: number }[];
  };
  featureUsage: Record<
    'ics' | 'search' | 'compare',
    { requests: number; uniqueIps: number }
  >;
  topPages: { path: string; count: number }[];
  noise: {
    scannerRequests: number;
    scannerShare: number;
    real404: number;
    topScannerPaths: { path: string; count: number }[];
    topReal404Paths: { path: string; count: number }[];
  };
  days: { date: string; requests: number; uniqueIps: number }[];
  skippedLines?: number;
};

export function isScannerNoise(pathname: string): boolean;

export function parseAccessLine(line: string): AccessEntry | null;
export function isBot(userAgent: string): boolean;
export function classifyAiCrawler(userAgent: string): string | null;
export function classifyAiReferrer(referer: string): string | null;
export function classifyReferer(
  referer: string,
  siteHost?: string,
): 'direct' | 'search' | 'sns' | 'internal' | 'ai' | 'other';
export function summarize(
  entries: AccessEntry[],
  options?: {
    since?: string;
    until?: string;
    top?: number;
    siteHost?: string;
  },
): AccessReport;
export function renderTextReport(report: AccessReport, files: string[]): string;
