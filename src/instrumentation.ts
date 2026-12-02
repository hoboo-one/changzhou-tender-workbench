/**
 * 服务启动钩子：注册后台定时采集。
 * 服务端进程内只注册一次，热重载不会重复起定时器。
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  const store = globalThis as typeof globalThis & { __tenderCronStarted?: boolean };
  if (store.__tenderCronStarted) {
    return;
  }
  store.__tenderCronStarted = true;

  const { ensureLibraryNormalized, startCollectInBackground } = await import('@/lib/collect');

  const INTERVAL_MS = 30 * 60 * 1000;
  // 首轮尽快跑：新部署的库只有种子数据，等太久会让第一屏看起来「只有十几条」
  const FIRST_DELAY_MS = 15 * 1000;

  // 按当前规则回溯整理库内数据：清洗标题、剔除越界条目、回填官方标段编号并按编号合并重复台账
  ensureLibraryNormalized().catch(() => {
    // 整理失败不影响主流程，下一轮采集仍会正常入库
  });

  setTimeout(() => {
    startCollectInBackground('startup');
  }, FIRST_DELAY_MS);

  setInterval(() => {
    startCollectInBackground('schedule');
  }, INTERVAL_MS);
}
