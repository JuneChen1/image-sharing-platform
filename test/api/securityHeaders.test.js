const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setup } = require('../helpers/context');

const publicDir = path.join(__dirname, '../../public');

describe('安全標頭', () => {
  let ctx;

  before(async () => {
    ctx = await setup();
  });
  after(() => ctx.teardown());

  const targets = [
    ['首頁（靜態檔）', '/'],
    ['靜態 JS', '/js/auth.js'],
    ['API', '/api/v1/shared-photos'],
    ['健康檢查', '/health'],
    ['不存在的路徑（404）', '/no-such-route']
  ];

  for (const [label, url] of targets) {
    it(`${label}帶有安全標頭，且不透露 x-powered-by`, async () => {
      const { headers } = await ctx.api.get(url);
      assert.match(headers.get('content-security-policy'), /default-src 'self'/);
      assert.equal(headers.get('strict-transport-security'), 'max-age=86400');
      assert.equal(headers.get('x-content-type-options'), 'nosniff');
      assert.equal(headers.get('x-frame-options'), 'DENY');
      assert.equal(headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
      assert.equal(headers.get('x-powered-by'), null);
      // 正式阻擋，不是只回報
      assert.equal(headers.get('content-security-policy-report-only'), null);
    });
  }

  it('CSP 不放寬行內腳本、行內樣式與 eval', async () => {
    const { headers } = await ctx.api.get('/');
    assert.doesNotMatch(headers.get('content-security-policy'), /unsafe-inline|unsafe-eval/);
  });

  it('HTML 引用的外部腳本與樣式，來源都列在 CSP 裡', async () => {
    const { headers } = await ctx.api.get('/');
    const csp = headers.get('content-security-policy');
    const allowed = (name) => csp.split('; ').find((d) => d.startsWith(`${name} `)).split(' ');

    let checked = 0;
    for (const file of fs.readdirSync(publicDir).filter((f) => f.endsWith('.html'))) {
      const html = fs.readFileSync(path.join(publicDir, file), 'utf8');
      for (const [, tag, attrs] of html.matchAll(/<(script|link)\b([^>]*)>/g)) {
        const url = attrs.match(/\b(?:src|href)="(https?:\/\/[^"]+)"/)?.[1];
        if (!url) continue;
        const directive = tag === 'script' ? 'script-src' : 'style-src';
        assert.ok(
          allowed(directive).includes(new URL(url).origin),
          `${file}：${url} 不在 ${directive}`
        );
        checked += 1;
      }
    }
    assert.ok(checked > 0, '沒有掃到任何外部資源，檢查方式可能壞了');
  });
});
