/**
 * 按公告域名回填平台名称（source_name）。
 * 平台清单来自 assets/信息收集招标网址.xlsx，见 src/data/platforms.ts。
 * 用法：pnpm tsx scripts/backfill-platforms.ts
 */
import { detectPlatform } from '../src/data/platforms';
import {
  listProjectPlatformRows,
  updateProjectPlatformsByName,
} from '../src/storage/database/projects.service';

async function main() {
  const rows = await listProjectPlatformRows();
  const groups = new Map<string, string[]>();

  for (const row of rows) {
    const name = detectPlatform(row.sourceUrl ?? '', row.sourceName);
    if (name && name !== row.sourceName) {
      const list = groups.get(name) ?? [];
      list.push(row.id);
      groups.set(name, list);
    }
  }

  let changed = 0;
  for (const [name, ids] of groups) {
    await updateProjectPlatformsByName(name, ids);
    changed += ids.length;
    console.log(`  ${name} -> ${ids.length} 条`);
  }

  console.log(`扫描 ${rows.length} 条，回填平台名称 ${changed} 条`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
