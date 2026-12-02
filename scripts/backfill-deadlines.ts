/**
 * 存量截止时间回填 / 复核。
 *
 *   pnpm tsx scripts/backfill-deadlines.ts                 # 缺截止时间的台账，取近期 40 条
 *   pnpm tsx scripts/backfill-deadlines.ts --limit 200      # 放宽条数
 *   pnpm tsx scripts/backfill-deadlines.ts --mode recheck --days 45
 *
 * recheck 会把已有值也按原公告正文复核：原文更晚则按原文修正，
 * 原文更早则不覆盖（可能检索到的是较早一轮公告）。
 *
 * 定向复核某几条：--ids uuid1,uuid2（忽略 limit / mode 的筛选，直接抓这几条）
 */
import { backfillDeadlines } from '../src/lib/collect';

function readArg(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  if (index >= 0 && process.argv[index + 1]) {
    return process.argv[index + 1];
  }
  return fallback;
}

async function main() {
  const limit = Number(readArg('limit', '40'));
  const concurrency = Number(readArg('concurrency', '3'));
  const days = Number(readArg('days', '60'));
  const mode = readArg('mode', 'missing') === 'recheck' ? 'recheck' : 'missing';
  const ids = readArg('ids', '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const startedAt = Date.now();
  const dryRun = process.argv.includes('--dry-run');
  const result = await backfillDeadlines({ limit, concurrency, mode, days, ids, dryRun });
  console.log(
    JSON.stringify(
      {
        mode,
        dryRun,
        limit,
        concurrency,
        ids: ids.length > 0 ? ids : undefined,
        elapsedSeconds: ((Date.now() - startedAt) / 1000).toFixed(1),
        ...result,
      },
      null,
      2,
    ),
  );
}

main();
