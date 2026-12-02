import assert from 'node:assert/strict';
import test from 'node:test';
import { extractDeadlineFacts, verifyDeadline } from '../src/lib/tender-search';
import { countProjects, deriveStage, queryProjects } from '../src/storage/database/projects.service';
import { verifyAndPersist } from '../src/lib/collect';
import { classifyAnnouncement } from '../src/lib/announcement';

const cases = [
  ['5.1投标文件递交的截止时间（投标截止时间，下同）为2026年12月11日9时00分。', '2026-12-11T09:00:00+08:00'],
  ['7.1 投标截止时间为 ：2026年 12 月 24 日09时30分。', '2026-12-24T09:30:00+08:00'],
] as const;

for (const [text, expected] of cases) {
  test(expected, () => assert.equal(extractDeadlineFacts(text).bidDeadline, expected));
}

test('挂牌区间末端和保证金小时分别识别', () => {
  const facts = extractDeadlineFacts(
    '交纳竞买保证金的截止时间为2026年12月10日17时。挂牌时间分别：报名时间：2026年12月03日9时至2026年12月10日17时；挂牌时间：2026年12月03日9时 至2026年12月12日10时；',
  );
  assert.equal(facts.bidDeadline, '2026-12-12T10:00:00+08:00');
  assert.equal(facts.bidKind, 'listing');
  assert.equal(facts.depositDeadline, '2026-12-10T17:00:00+08:00');
});

test('开标时间或已作废日期不能当作投标截止', () => {
  assert.equal(extractDeadlineFacts('原投标截止时间为2026年12月11日9时，现更正为2026年12月18日9时。').bidDeadline, '2026-12-18T09:00:00+08:00');
  assert.equal(extractDeadlineFacts('原投标截止时间为2026年12月11日9时。').bidDeadline, null);
  assert.equal(extractDeadlineFacts('投标截止时间以系统公告为准，开标时间为2026年12月18日9时。').bidDeadline, null);
});

test('日期精度不足的记录不进入未截止机会', () => {
  assert.equal(deriveStage({ bidDeadline: '2099-12-01T23:59:59+08:00', changes: [] }), 'pending');
});

test('招标公告正文提及中标候选人时，仍按明确的公告标题分类', () => {
  assert.equal(classifyAnnouncement('配套工程招标公告', '公示中标候选人的具体办法'), 'tender');
});

test('核验优先读已知官方公告并识别已有空字段', async (t) => {
  const sourceUrl = 'https://ggzy.changzhou.gov.cn/wjfzx/jyxx/005003/005003001/20261117/3f694e2c-c349-4979-ad98-4f54d314314c.html';
  const request = t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(String(url), sourceUrl);
    return new Response(`<html><head><title>武进四期监理</title></head><body><div class="ewb-article"><p>${cases[0][0]}</p></div></body></html>`, {
      headers: { 'Content-Type': 'text/html;charset=UTF-8' },
    });
  });
  const result = await verifyDeadline({ title: '武进四期监理', sourceUrl, bidDeadline: null });
  assert.equal(request.mock.calls.length, 1);
  assert.equal(result.liveDeadline, cases[0][1]);
  assert.equal(result.evidence.reason, 'filled');
  assert.equal(result.evidence.evidenceUrl, sourceUrl);
});

test('核验优先用已归档的更正公告', async (t) => {
  const sourceUrl = 'https://ggzy.changzhou.gov.cn/test-original.html';
  const correction = 'https://ggzy.changzhou.gov.cn/test-correction.html';
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(String(url), correction);
    return new Response('<body><article>投标截止时间更正为2026年12月18日9时。</article></body>', {
      headers: { 'Content-Type': 'text/html;charset=UTF-8' },
    });
  });
  const result = await verifyDeadline({ title: '公告样例', sourceUrl, bidDeadline: null, relatedSourceUrls: [correction] });
  assert.equal(result.liveDeadline, '2026-12-18T09:00:00+08:00');
  assert.equal(result.evidence.evidenceUrl, correction);
});

test('官方公告同时更正递交截止和开标时间时提取主截止', () => {
  const facts = extractDeadlineFacts('提交投标文件截止时间、开标时间更正为2026-12-02 14:00（北京时间）。');
  assert.equal(facts.bidDeadline, '2026-12-02T14:00:00+08:00');
});

test('明确将提交时间由旧值调整为新值时使用新值', () => {
  const facts = extractDeadlineFacts('投标截止时间由2026年12月18日9时调整为2026年12月16日10时。');
  assert.equal(facts.bidDeadline, '2026-12-16T10:00:00+08:00');
});

test('核验写回存量后，未截止筛选和统计使用同一截止时间', async (t) => {
  const oldUrl = process.env.COZE_SUPABASE_URL;
  const oldKey = process.env.COZE_SUPABASE_ANON_KEY;
  process.env.COZE_SUPABASE_URL = 'http://127.0.0.1:9999';
  process.env.COZE_SUPABASE_ANON_KEY = 'test-only';
  t.after(() => {
    if (oldUrl === undefined) delete process.env.COZE_SUPABASE_URL;
    else process.env.COZE_SUPABASE_URL = oldUrl;
    if (oldKey === undefined) delete process.env.COZE_SUPABASE_ANON_KEY;
    else process.env.COZE_SUPABASE_ANON_KEY = oldKey;
  });
  t.mock.method(Date, 'now', () => Date.parse('2026-12-01T22:04:00+08:00'));
  const projects = cases.map((_, index) => ({
    id: String(index), archive_no: `CZTEST0${index}`, title: `测试标段 ${index} 招标公告`,
    tender_no: `B320411183900010800100${index}`, category: '配套工程', district: '武进区',
    source_url: `https://ggzy.changzhou.gov.cn/test-announcement-${index}.html`, bid_deadline: null,
  }));
  const correctionUrl = 'https://ggzy.changzhou.gov.cn/test-earlier-correction.html';
  let hasCorrection = false;
  t.mock.method(globalThis, 'fetch', async (input: string | URL, init?: RequestInit) => {
    const url = new URL(input);
    if (url.hostname === 'ggzy.changzhou.gov.cn') {
      const index = projects.findIndex((project) => project.source_url === url.href);
      const body = url.href === correctionUrl
        ? '投标截止时间更正为2026年12月10日9时。'
        : cases[index][0];
      return new Response(`<html><body><article>${body}</article></body></html>`, {
        headers: { 'Content-Type': 'text/html;charset=UTF-8' },
      });
    }
    assert.equal(url.hostname, '127.0.0.1');
    if (url.pathname === '/rest/v1/project_changes' && hasCorrection) {
      return Response.json([{
        id: 'correction', project_id: '0', title: '投标截止时间更正',
        kind: '更正', announced_at: '2026-12-01', source_url: correctionUrl,
      }]);
    }
    if (url.pathname !== '/rest/v1/projects') return Response.json([]);
    if (init?.method === 'HEAD') return new Response(null, { headers: { 'Content-Range': '0-1/2' } });
    const id = url.searchParams.get('id')?.slice(3);
    if (init?.method === 'PATCH') {
      const row = projects.find((project) => project.id === id);
      assert.ok(row);
      assert.equal(url.searchParams.get('bid_deadline'), row.bid_deadline ? `eq.${row.bid_deadline}` : 'is.null');
      Object.assign(row, JSON.parse(String(init.body)));
      return Response.json([{ id }]);
    }
    return Response.json(id === undefined ? projects : projects.filter((project) => project.id === id));
  });
  assert.equal((await queryProjects({ stage: 'pending' })).total, 2);
  for (const id of ['1', '0']) assert.equal((await verifyAndPersist(id))?.evidence.reason, 'filled');
  assert.equal((await queryProjects({ stage: 'pending' })).total, 0);
  const active = await queryProjects({ stage: 'open' });
  assert.equal(active.total, 2);
  assert.deepEqual(active.items.map((row) => row.bidDeadline), cases.map((row) => row[1]));
  assert.equal((await countProjects()).counts.tender, active.total);
  hasCorrection = true;
  assert.equal((await verifyAndPersist('0'))?.evidence.evidenceUrl, correctionUrl);
  assert.equal((await queryProjects({ stage: 'open' })).items[0].bidDeadline, '2026-12-10T09:00:00+08:00');
});
