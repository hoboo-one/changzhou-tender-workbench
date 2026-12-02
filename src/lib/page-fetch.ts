import { Config, FetchClient } from 'coze-coding-dev-sdk';
import { loadBuffer } from 'cheerio';

const OFFICIAL_HOSTS = new Set([
  'ggzy.changzhou.gov.cn',
  'ggzy.xzsp.changzhou.gov.cn',
  'zfcg.changzhou.gov.cn',
  'www.ccgp.gov.cn',
  'www.ccgp-jiangsu.gov.cn',
  'www.ggzy.gov.cn',
  'deal.ggzy.gov.cn',
]);

export function isOfficialAnnouncementUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.port && !url.username && !url.password && OFFICIAL_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

async function readOfficialHtml(url: string, timeoutMs: number): Promise<PageTextResult> {
  const response = await fetch(url, {
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
    headers: { Accept: 'text/html, application/xhtml+xml' },
  });
  const type = response.headers.get('content-type') ?? '';
  if (!response.ok || !/^(text\/html|application\/xhtml\+xml)\b/i.test(type) || !response.body) {
    await response.body?.cancel();
    throw new Error(`原站未直接返回公告网页（HTTP ${response.status}）`);
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2_000_000) throw new Error('公告网页超过正文大小限制');
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  const charset = type.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1];
  const $ = loadBuffer(Buffer.concat(chunks), { encoding: { transportLayerEncodingLabel: charset, defaultEncoding: 'utf-8' } });
  $('script, style, noscript, nav, footer, header').remove();
  const article = $('.ewb-article, .detail-info .article, #zoom, .vF_detail_content, article').first();
  // 保留段落之间的分隔，避免把“项目编号”和下一段日期拼成一个数字。
  const body = article.length ? article : $('body');
  body.find('p, div, tr, td, br, li, h1, h2, h3').append('\n');
  const text = body.text().trim().slice(0, MAX_TEXT_LENGTH);
  if (!text) throw new Error('公告页面正文为空');
  return { text, url, title: $('title').text().trim() || null, status: response.status, error: null };
}

/**
 * 原文正文抓取。
 *
 * 为什么需要这层：搜索结果里的 `content` 对官方详情页经常只给到 900 字左右（列表页、
 * 被截断的正文），而「投标截止时间」通常写在公告第 5～7 节，动辄在 6000 字之后。
 * 只靠搜索结果的 content 抽时间，等于在开头几段里找结论，天然抽不到。
 * 公开的官方站点优先读取 HTML，其他来源继续使用 FetchClient。
 */

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 300;
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_TEXT_LENGTH = 60_000;

interface CacheEntry {
  at: number;
  result: PageTextResult;
}

const cache = new Map<string, CacheEntry>();

export interface PageTextResult {
  /** 抓到的正文（已合并文本片段），失败时为 null */
  text: string | null;
  /** 实际请求的 URL */
  url: string;
  /** 原文标题 */
  title: string | null;
  /** HTTP 状态码，0 表示服务未返回状态 */
  status: number | null;
  /** 失败原因（人能看懂的一句话），成功时为 null */
  error: string | null;
}

function describeError(error: unknown): string {
  const raw =
    error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  if (!raw || raw.includes('[object Object]')) {
    return '原站未返回可用内容（可能反爬、超时或需要登录）';
  }
  // SDK 抛的报错是英文原样：收敛成一句中文，避免把 "URL is not reachable: HTTP 521"
  // 这类技术文案直接抄到台账的核验结论里。
  const status = raw.match(/HTTP\s*(\d{3})/i);
  if (status) {
    return `原站返回 HTTP ${status[1]}（站点维护或限流，未取到正文）`;
  }
  if (/not reachable|fetch failed|econn|enotfound|socket|network/i.test(raw)) {
    return '原站无法访问（域名不可达或已下线）';
  }
  if (/timeout|timed out|超时/i.test(raw)) {
    return '原站响应超时，未取到正文';
  }
  return raw.length > 120 ? `${raw.slice(0, 120)}…` : raw;
}

function trimCache(): void {
  if (cache.size <= CACHE_MAX) {
    return;
  }
  const oldest = Array.from(cache.entries())
    .sort((a, b) => a[1].at - b[1].at)
    .slice(0, cache.size - CACHE_MAX);
  for (const [key] of oldest) {
    cache.delete(key);
  }
}

async function withTimeout<T>(task: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('抓取正文超时')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

/** 抓取服务自身的限流码：正文为空且带此状态，说明是服务端不接受请求，而非原站没内容 */
const RATE_LIMITED_STATUS = 190000010;

async function requestOnce(target: string, timeoutMs: number): Promise<PageTextResult> {
  const client = new FetchClient(new Config());
  const response = await withTimeout(client.fetch(target), timeoutMs);
  const status = response.status_code ?? null;
  const text = (response.content ?? [])
    .filter((item) => item.type === 'text')
    .map((item) => item.text ?? '')
    .join('\n')
    .trim();
  if (!text) {
    return {
      text: null,
      url: target,
      title: response.title ?? null,
      status,
      error:
        status === RATE_LIMITED_STATUS
          ? '正文抓取服务限流，本轮未取到原文（稍后重试）'
          : response.display_info?.no_display_reason ||
            response.status_message ||
            '原站返回的正文为空（可能需要登录或为附件下载页）',
    };
  }
  return {
    text: text.length > MAX_TEXT_LENGTH ? text.slice(0, MAX_TEXT_LENGTH) : text,
    url: target,
    title: response.title ?? null,
    status,
    error: null,
  };
}

/**
 * 抓取一个公告页面的正文。失败不抛错，返回带 error 的结果，
 * 由调用方决定是保留「待确认」还是换一条证据来源。
 */
export async function fetchPageText(
  url: string,
  options?: { timeoutMs?: number; skipCache?: boolean },
): Promise<PageTextResult> {
  const target = (url ?? '').trim();
  if (!/^https?:\/\//i.test(target)) {
    return { text: null, url: target, title: null, status: null, error: '缺少原文链接' };
  }

  const cached = cache.get(target);
  if (!options?.skipCache && cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.result;
  }

  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let result: PageTextResult;
  let directError: string | null = null;
  if (isOfficialAnnouncementUrl(target)) {
    try {
      result = await readOfficialHtml(target, Math.min(timeoutMs, 8_000));
      cache.set(target, { at: Date.now(), result });
      trimCache();
      return result;
    } catch (error) {
      directError = describeError(error);
    }
  }
  try {
    result = await requestOnce(target, timeoutMs);
    // 抓取服务限流时（status 190000010，正文整段为空）等一拍再试一次，
    // 不能把「服务没给我们正文」记成「原站没有正文」。
    if (!result.text && result.status === RATE_LIMITED_STATUS) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const retried = await requestOnce(target, timeoutMs);
      if (retried.text || retried.status !== RATE_LIMITED_STATUS) {
        result = retried;
      }
    }
  } catch (error) {
    result = {
      text: null,
      url: target,
      title: null,
      status: null,
      error: directError ?? describeError(error),
    };
  }

  if (result.text) {
    cache.set(target, { at: Date.now(), result });
    trimCache();
  }
  return result;
}
