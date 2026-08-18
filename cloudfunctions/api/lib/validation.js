'use strict';

class AppError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}

function text(value, field, maxLength, required = true) {
  if (typeof value !== 'string') throw new AppError('INVALID_INPUT', `${field}格式不正确`);
  const result = value.trim();
  if (required && !result) throw new AppError('INVALID_INPUT', `请填写${field}`);
  if (result.length > maxLength) throw new AppError('INVALID_INPUT', `${field}内容过长`);
  return result;
}

function cloudFileId(value, field) {
  const result = text(value, field, 500);
  if (!result.startsWith('cloud://')) throw new AppError('INVALID_INPUT', `${field}必须上传到云存储`);
  return result;
}

function recipeUrl(value) {
  const result = text(value || '', '做法链接', 1000, false);
  if (!result) return '';
  let url;
  try { url = new URL(result); } catch (_) {
    throw new AppError('INVALID_INPUT', '做法链接格式不正确');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new AppError('INVALID_INPUT', '做法链接必须是HTTP或HTTPS地址');
  }
  return result;
}

function profile(input) {
  return {
    nickname: text(input.nickname, '昵称', 20),
    avatarFileId: cloudFileId(input.avatarFileId, '头像')
  };
}

function dish(input) {
  return {
    name: text(input.name, '菜名', 40),
    imageFileId: cloudFileId(input.imageFileId, '菜品图片'),
    recipeUrl: recipeUrl(input.recipeUrl),
    isActive: Boolean(input.isActive)
  };
}

function order(input) {
  const requestId = text(input.requestId, '请求编号', 100);
  const remark = text(input.remark || '', '备注', 200, false);
  if (!Array.isArray(input.items) || !input.items.length || input.items.length > 30) {
    throw new AppError('INVALID_INPUT', '请选择1至30道菜');
  }
  const seen = new Set();
  const items = input.items.map((item) => {
    const dishId = text(item && item.dishId, '菜品编号', 100);
    const quantity = Number(item && item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      throw new AppError('INVALID_INPUT', '菜品份数必须在1至20之间');
    }
    if (seen.has(dishId)) throw new AppError('INVALID_INPUT', '订单中存在重复菜品');
    seen.add(dishId);
    return { dishId, quantity };
  });
  return { requestId, remark, items };
}

module.exports = { AppError, text, cloudFileId, recipeUrl, profile, dish, order };
