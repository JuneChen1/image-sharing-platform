const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('stream');
const {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand
} = require('@aws-sdk/client-s3');
const { createS3Driver } = require('../../utils/storage/s3');

const KEY = '11111111-2222-4333-8444-555555555555/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.webp';

const streamToBuffer = async (stream) => {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
};

// 假的 S3：用 Map 當 bucket，行為盡量貼近真的：
// 已存在時 IfNoneMatch 會失敗、沒有 ListBucket 權限時缺檔回 403、刪除是冪等的
function fakeS3({ hasListBucket = true } = {}) {
  const store = new Map();
  const calls = [];
  const awsError = (name, status) => Object.assign(new Error(name), { name, $metadata: { httpStatusCode: status } });

  return {
    store,
    calls,
    async send(command) {
      calls.push(command);
      const input = command.input;
      if (command instanceof PutObjectCommand) {
        if (input.IfNoneMatch === '*' && store.has(input.Key)) throw awsError('PreconditionFailed', 412);
        store.set(input.Key, { body: input.Body, type: input.ContentType });
        return {};
      }
      if (command instanceof GetObjectCommand) {
        const item = store.get(input.Key);
        if (!item) throw hasListBucket ? awsError('NoSuchKey', 404) : awsError('AccessDenied', 403);
        return { Body: Readable.from([item.body]), ContentLength: item.body.length, ContentType: item.type };
      }
      if (command instanceof DeleteObjectCommand) {
        store.delete(input.Key);
        return {};
      }
      throw new Error('未預期的指令');
    }
  };
}

describe('storage（S3 驅動，用假的 S3 客戶端）', () => {
  it('沒有 bucket 名稱 → 建立時就丟錯', () => {
    assert.throws(() => createS3Driver({ client: fakeS3(), bucket: '' }), /bucket/);
  });

  it('save：存到 bucket 的 prefix 底下、帶 Content-Type、物件已存在就失敗', async () => {
    const client = fakeS3();
    const driver = createS3Driver({ client, bucket: 'b' });
    await driver.save(KEY, Buffer.from('data'), 'image/webp');

    const put = client.calls[0].input;
    assert.equal(put.Bucket, 'b');
    assert.equal(put.Key, `uploads/${KEY}`);
    assert.equal(put.ContentType, 'image/webp');
    assert.equal(put.IfNoneMatch, '*');

    await assert.rejects(() => driver.save(KEY, Buffer.from('again'), 'image/webp'));
    assert.deepEqual(client.store.get(`uploads/${KEY}`).body, Buffer.from('data'), '原本的內容沒被蓋掉');
  });

  it('prefix 可以自訂，結尾沒有斜線會自動補', async () => {
    const client = fakeS3();
    await createS3Driver({ client, bucket: 'b', prefix: 'custom' }).save(KEY, Buffer.from('x'), 'image/webp');
    assert.ok(client.store.has(`custom/${KEY}`));
  });

  it('read：找到回傳 { stream, size }；沒有這個物件回傳 null', async () => {
    const client = fakeS3();
    const driver = createS3Driver({ client, bucket: 'b' });
    assert.equal(await driver.read(KEY), null);

    await driver.save(KEY, Buffer.from('hello'), 'image/webp');
    const found = await driver.read(KEY);
    assert.equal(found.size, 5);
    assert.deepEqual(await streamToBuffer(found.stream), Buffer.from('hello'));
  });

  it('沒有 ListBucket 權限時缺檔會是 403：不當成「找不到」，要丟出來讓權限設定錯誤看得見', async () => {
    const driver = createS3Driver({ client: fakeS3({ hasListBucket: false }), bucket: 'b' });
    await assert.rejects(() => driver.read(KEY), (error) => error.name === 'AccessDenied');
  });

  it('remove：冪等，物件不存在也成功，一律回傳 true', async () => {
    const client = fakeS3();
    const driver = createS3Driver({ client, bucket: 'b' });
    await driver.save(KEY, Buffer.from('x'), 'image/webp');

    assert.equal(await driver.remove(KEY), true);
    assert.equal(client.store.size, 0);
    assert.equal(await driver.remove(KEY), true);
  });
});
