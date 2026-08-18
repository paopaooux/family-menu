'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const validation = require('../cloudfunctions/api/lib/validation');

test('accepts a complete profile and trims the nickname', () => {
  assert.deepEqual(validation.profile({
    nickname: '  小王  ',
    avatarFileId: 'cloud://env/avatars/user.jpg'
  }), {
    nickname: '小王',
    avatarFileId: 'cloud://env/avatars/user.jpg'
  });
});

test('rejects non-cloud avatar files', () => {
  assert.throws(
    () => validation.profile({ nickname: '小王', avatarFileId: 'https://example.com/a.jpg' }),
    /必须上传到云存储/
  );
});

test('accepts HTTP recipe URLs and empty recipe URLs', () => {
  assert.equal(validation.recipeUrl('https://www.xiaohongshu.com/explore/123'), 'https://www.xiaohongshu.com/explore/123');
  assert.equal(validation.recipeUrl(''), '');
});

test('rejects executable or malformed recipe URLs', () => {
  assert.throws(() => validation.recipeUrl('javascript:alert(1)'), /HTTP或HTTPS/);
  assert.throws(() => validation.recipeUrl('小红书链接'), /格式不正确/);
});

test('normalizes a valid order', () => {
  assert.deepEqual(validation.order({
    requestId: 'request-1',
    remark: ' 少辣 ',
    items: [{ dishId: 'dish-1', quantity: 2 }]
  }), {
    requestId: 'request-1',
    remark: '少辣',
    items: [{ dishId: 'dish-1', quantity: 2 }]
  });
});

test('rejects empty, duplicated, or out-of-range order items', () => {
  assert.throws(() => validation.order({ requestId: '1', remark: '', items: [] }), /请选择1至30道菜/);
  assert.throws(() => validation.order({
    requestId: '1', remark: '', items: [
      { dishId: 'dish-1', quantity: 1 },
      { dishId: 'dish-1', quantity: 2 }
    ]
  }), /重复菜品/);
  assert.throws(() => validation.order({
    requestId: '1', remark: '', items: [{ dishId: 'dish-1', quantity: 21 }]
  }), /1至20/);
});
