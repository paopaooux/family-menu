'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../cloudfunctions/api/index.js'), 'utf8');

test('public menu projects only name and image fields', () => {
  assert.match(source, /\.field\(\{ name: true, imageFileId: true \}\)/);
  assert.match(source, /return result\.data\.map\(\(\{ _id, name, imageFileId \}\)/);
});

test('personal order response explicitly strips recipe URLs', () => {
  assert.match(source, /items: order\.items\.map\(\(\{ dishId, name, imageFileId, quantity \}\)/);
});

test('admin handlers enforce server-side administrator checks', () => {
  const checks = source.match(/await requireAdmin\(openid\)/g) || [];
  assert.ok(checks.length >= 5, 'all administrator entrypoints should enforce authorization');
});
