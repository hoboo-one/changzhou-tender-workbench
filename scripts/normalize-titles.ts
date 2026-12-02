/* eslint-disable no-console */
/**
 * 一次性维护脚本：用 collect.ts 的清洗规则重写库内已有标题。
 * 站点后缀会被剥离，栏目页 / 结果公告 / 分类信息帖会被删除，重复标题只保留一条。
 * 用法：pnpm tsx scripts/normalize-titles.ts
 */
import { ensureLibraryNormalized } from '../src/lib/collect';

async function main(): Promise<void> {
  const result = await ensureLibraryNormalized();
  console.log(
    `改写 ${result.updated} 条标题，删除 ${result.removed} 条无效记录，回填 ${result.renumbered} 条官方标段编号，按编号合并 ${result.merged} 条重复台账`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
