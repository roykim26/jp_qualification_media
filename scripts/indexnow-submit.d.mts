export const INDEXNOW_ENDPOINT: string;

export type SitemapEntry = {
  loc: string;
  lastmod: string | null;
};

export type IndexNowPayload = {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
};

export type IndexNowResult = {
  ok: boolean;
  status: number;
  body: string;
};

export function parseSitemapEntries(xml: string): SitemapEntry[];
export function selectUrls(
  entries: SitemapEntry[],
  options?: { origin: string; since?: string },
): string[];
export function buildIndexNowPayload(options: {
  origin: string;
  key: string;
  keyLocation?: string;
  urlList: string[];
  limit?: number;
}): IndexNowPayload;
export function submitIndexNow(
  payload: IndexNowPayload,
  options?: {
    endpoint?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  },
): Promise<IndexNowResult>;
