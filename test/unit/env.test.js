const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { getMissingEnvs, getPositiveIntEnv, getEmailListEnv } = require('../../utils/env');

const KEYS = ['DATABASE_URL', 'JWT_SECRET', 'JWT_EXPIRES_DAY', 'T_INT', 'T_LIST'];

describe('utils/env', () => {
  let saved;
  let warnings;
  let originalWarn;

  beforeEach(() => {
    saved = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));
    KEYS.forEach((key) => delete process.env[key]);
    warnings = [];
    originalWarn = console.warn;
    console.warn = (...args) => warnings.push(args.join(' '));
  });

  afterEach(() => {
    console.warn = originalWarn;
    KEYS.forEach((key) => {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    });
  });

  it('getMissingEnvs：只列出缺少的必填項目；Unsplash 金鑰不是必填', () => {
    assert.deepEqual(getMissingEnvs(), ['DATABASE_URL', 'JWT_SECRET', 'JWT_EXPIRES_DAY']);
    process.env.DATABASE_URL = 'x';
    process.env.JWT_SECRET = 'x';
    process.env.JWT_EXPIRES_DAY = '1d';
    assert.deepEqual(getMissingEnvs(), []);
  });

  it('getPositiveIntEnv：正整數才採用，其他用預設值', () => {
    assert.equal(getPositiveIntEnv('T_INT', 7), 7);
    for (const value of ['0', '-3', 'abc', '1.5', '']) {
      process.env.T_INT = value;
      assert.equal(getPositiveIntEnv('T_INT', 7), 7, value);
    }
    process.env.T_INT = '25';
    assert.equal(getPositiveIntEnv('T_INT', 7), 25);
  });

  describe('getEmailListEnv', () => {
    it('沒設定或只有空白 → 空陣列', () => {
      assert.deepEqual(getEmailListEnv('T_LIST'), []);
      process.env.T_LIST = '   ';
      assert.deepEqual(getEmailListEnv('T_LIST'), []);
    });

    it('逗號、分號、空白都能分隔；不分大小寫去重（保留第一次的寫法）', () => {
      process.env.T_LIST = 'a@example.test, B@Example.test;c@example.test  d@example.test,,A@EXAMPLE.test';
      assert.deepEqual(getEmailListEnv('T_LIST'), [
        'a@example.test',
        'B@Example.test',
        'c@example.test',
        'd@example.test'
      ]);
    });

    it('格式錯誤的略過並記一筆警告，其他照用', () => {
      process.env.T_LIST = 'good@example.test,not-an-email';
      assert.deepEqual(getEmailListEnv('T_LIST'), ['good@example.test']);
      assert.equal(warnings.length, 1);
      assert.match(warnings[0], /T_LIST/);
      assert.match(warnings[0], /not-an-email/);
    });
  });
});
