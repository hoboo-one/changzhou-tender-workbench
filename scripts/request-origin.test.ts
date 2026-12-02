import assert from 'node:assert/strict';
import test from 'node:test';
import { isSameOriginRequest, safeReturnPath } from '../src/lib/request-origin';
import { createSession, findUserIdByToken } from '../src/storage/database/sessions.service';

const url = 'https://workbench.example/api/sync';

test('写入接口允许浏览器同源请求', () => {
  assert.equal(isSameOriginRequest(new Request(url, {
    headers: { 'sec-fetch-site': 'same-origin' },
  })), true);
  assert.equal(isSameOriginRequest(new Request(url, {
    headers: { origin: 'https://workbench.example' },
  })), true);
});

test('写入接口要求可验证的请求来源', () => {
  assert.equal(isSameOriginRequest(new Request(url)), false);
  assert.equal(isSameOriginRequest(new Request(url, { headers: { origin: 'null' } })), false);
  assert.equal(isSameOriginRequest(new Request(url, {
    headers: { 'sec-fetch-site': 'cross-site' },
  })), false);
});

test('登录返回地址只接受本站路径', () => {
  assert.equal(safeReturnPath('/projects/example?tab=source'), '/projects/example?tab=source');
  assert.equal(safeReturnPath('https://elsewhere.example'), '/');
  assert.equal(safeReturnPath('//elsewhere.example'), '/');
});

test('会话 Cookie 可正常登录，数据库只持有摘要', async (t) => {
  const config = { COZE_SUPABASE_URL: 'http://127.0.0.1:9999', COZE_SUPABASE_ANON_KEY: 'local-test' };
  for (const [key, value] of Object.entries(config)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
  let stored: { token: string; user_id: string; expires_at: string } | undefined;
  t.mock.method(globalThis, 'fetch', async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    assert.equal(url.pathname, '/rest/v1/work_sessions');
    if (init?.method === 'POST') {
      stored = JSON.parse(String(init.body));
      return new Response(null, { status: 201 });
    }
    return Response.json(stored && url.searchParams.get('token') === `eq.${stored.token}` ? [stored] : []);
  });
  const session = await createSession('test-user');
  assert.match(stored?.token ?? '', /^sha256:[a-f0-9]{64}$/);
  assert.notEqual(stored?.token, session.token);
  assert.equal(await findUserIdByToken(session.token), 'test-user');
});
