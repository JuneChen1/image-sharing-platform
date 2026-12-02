const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

// 儲存層在載入時就決定驅動與資料夾，所以先指到暫存資料夾
const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'picshare-storage-test-'));
process.env.STORAGE_DRIVER = 'local';
process.env.UPLOADS_DIR = uploadsDir;
const storage = require('../../utils/storage');

const streamToBuffer = async (stream) => {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
};

describe('storage（本機磁碟驅動）', () => {
  after(() => fs.rmSync(uploadsDir, { recursive: true, force: true }));

  it('newKey：<使用者 id>/<uuid>.webp，每次都不一樣；publicUrl 是 /uploads/<key>', () => {
    const userId = crypto.randomUUID();
    const a = storage.newKey(userId);
    const b = storage.newKey(userId);
    assert.ok(storage.isValidKey(a));
    assert.ok(a.startsWith(`${userId}/`) && a.endsWith('.webp'));
    assert.notEqual(a, b);
    assert.equal(storage.publicUrl(a), `/uploads/${a}`);
  });

  it('isValidKey：嚴格比對格式，擋掉路徑穿越與其他副檔名', () => {
    const uuid = crypto.randomUUID();
    assert.equal(storage.isValidKey(`${uuid}/${crypto.randomUUID()}.webp`), true);
    for (const bad of [
      `${uuid}/${crypto.randomUUID()}.jpg`,
      `${uuid}/../../etc/passwd`,
      `../${crypto.randomUUID()}.webp`,
      `${uuid}/${crypto.randomUUID()}.WEBP`,
      'abc/def.webp',
      '',
      null,
      undefined,
      42
    ]) {
      assert.equal(storage.isValidKey(bad), false, String(bad));
    }
  });

  it('save → read → remove 一輪', async () => {
    const key = storage.newKey(crypto.randomUUID());
    const data = Buffer.from('fake webp bytes');

    await storage.save(key, data);
    assert.ok(fs.existsSync(path.join(uploadsDir, key)));

    const found = await storage.read(key);
    assert.equal(found.size, data.length);
    assert.deepEqual(await streamToBuffer(found.stream), data);

    assert.equal(await storage.remove(key), true);
    assert.equal(await storage.read(key), null);
    assert.equal(await storage.remove(key), false, '重複刪除不當成錯誤，回傳 false');
  });

  it('同一個 key 不能存兩次（不會蓋掉別人的圖）', async () => {
    const key = storage.newKey(crypto.randomUUID());
    await storage.save(key, Buffer.from('first'));
    await assert.rejects(() => storage.save(key, Buffer.from('second')));
    assert.deepEqual(await streamToBuffer((await storage.read(key)).stream), Buffer.from('first'));
  });

  it('格式不合法的 key：save 丟錯，read／remove 當作找不到', async () => {
    await assert.rejects(() => storage.save('../evil.webp', Buffer.from('x')), /不合法/);
    assert.equal(await storage.read('../evil.webp'), null);
    assert.equal(await storage.remove('../evil.webp'), false);
  });

  it('removeMany：略過 null／undefined，其他的都刪掉，不會丟錯', async () => {
    const userId = crypto.randomUUID();
    const keys = [storage.newKey(userId), storage.newKey(userId)];
    for (const key of keys) await storage.save(key, Buffer.from('x'));

    await storage.removeMany([keys[0], null, undefined, 'not-a-valid-key', keys[1]]);
    for (const key of keys) assert.equal(await storage.read(key), null);
  });
});
