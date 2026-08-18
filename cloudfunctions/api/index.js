'use strict';

const cloud = require('wx-server-sdk');
const validation = require('./lib/validation');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const command = db.command;

const collections = {
  users: db.collection('users'),
  dishes: db.collection('dishes'),
  orders: db.collection('orders'),
  config: db.collection('app_config')
};

function ok(data) { return { ok: true, data }; }
function fail(error) {
  const known = error instanceof validation.AppError;
  console.error('[api error]', error);
  return {
    ok: false,
    error: {
      code: known ? error.code : 'INTERNAL_ERROR',
      message: known ? error.message : '服务暂时不可用，请稍后重试'
    }
  };
}

async function getUser(openid) {
  try {
    const result = await collections.users.doc(openid).get();
    return result.data;
  } catch (error) {
    if (error && (error.errCode === -1 || /not exist/i.test(error.message || ''))) return null;
    throw error;
  }
}

async function ensureUser(openid) {
  const existing = await getUser(openid);
  if (existing) {
    await collections.users.doc(openid).update({ data: { lastSeenAt: db.serverDate() } });
    return existing;
  }
  const user = { nickname: '', avatarFileId: '', profileComplete: false };
  await collections.users.doc(openid).set({
    data: { ...user, createdAt: db.serverDate(), updatedAt: db.serverDate(), lastSeenAt: db.serverDate() }
  });
  return { _id: openid, ...user };
}

async function isAdmin(openid) {
  try {
    const result = await collections.config.doc('security').get();
    const ids = Array.isArray(result.data.adminOpenIds) ? result.data.adminOpenIds : [];
    return ids.includes(openid);
  } catch (error) {
    if (error && (error.errCode === -1 || /not exist/i.test(error.message || ''))) return false;
    throw error;
  }
}

async function requireAdmin(openid) {
  if (!(await isAdmin(openid))) throw new validation.AppError('FORBIDDEN', '没有管理员权限');
}

function publicProfile(user) {
  return {
    nickname: user.nickname || '',
    avatarFileId: user.avatarFileId || '',
    profileComplete: Boolean(user.profileComplete)
  };
}

async function bootstrap(openid) {
  const user = await ensureUser(openid);
  return { profile: publicProfile(user), isAdmin: await isAdmin(openid) };
}

async function saveProfile(openid, event) {
  const value = validation.profile(event);
  const previous = await ensureUser(openid);
  await collections.users.doc(openid).update({
    data: { ...value, profileComplete: true, updatedAt: db.serverDate(), lastSeenAt: db.serverDate() }
  });
  if (previous.avatarFileId && previous.avatarFileId !== value.avatarFileId) {
    try { await cloud.deleteFile({ fileList: [previous.avatarFileId] }); }
    catch (error) { console.warn('old avatar cleanup failed', error); }
  }
  return { ...value, profileComplete: true };
}

async function listMenu() {
  const result = await collections.dishes
    .where({ isActive: true })
    .orderBy('createdAt', 'desc')
    .field({ name: true, imageFileId: true })
    .limit(100)
    .get();
  return result.data.map(({ _id, name, imageFileId }) => ({ _id, name, imageFileId }));
}

async function submitOrder(openid, event) {
  const input = validation.order(event);
  const user = await ensureUser(openid);
  if (!user.profileComplete || !user.nickname || !user.avatarFileId) {
    throw new validation.AppError('PROFILE_REQUIRED', '请先设置头像和昵称');
  }
  const requestKey = `${openid}:${input.requestId}`;
  const existing = await collections.orders.where({ requestKey }).limit(1).get();
  if (existing.data.length) return { orderId: existing.data[0]._id, duplicated: true };

  const ids = input.items.map((item) => item.dishId);
  const dishesResult = await collections.dishes.where({ _id: command.in(ids), isActive: true }).get();
  const dishes = new Map(dishesResult.data.map((dish) => [dish._id, dish]));
  if (dishes.size !== ids.length) throw new validation.AppError('DISH_UNAVAILABLE', '部分菜品已下架，请返回菜单重新选择');

  const items = input.items.map((item) => {
    const current = dishes.get(item.dishId);
    return {
      dishId: item.dishId,
      name: current.name,
      imageFileId: current.imageFileId,
      recipeUrl: current.recipeUrl || '',
      quantity: item.quantity
    };
  });
  try {
    const result = await collections.orders.add({
      data: {
        ownerOpenId: openid,
        requestKey,
        userSnapshot: { nickname: user.nickname, avatarFileId: user.avatarFileId },
        items,
        remark: input.remark,
        createdAt: db.serverDate()
      }
    });
    return { orderId: result._id, duplicated: false };
  } catch (error) {
    // 唯一索引会拦截极短时间内的并发重试；返回已创建的订单即可。
    const duplicated = await collections.orders.where({ requestKey }).limit(1).get();
    if (duplicated.data.length) return { orderId: duplicated.data[0]._id, duplicated: true };
    throw error;
  }
}

async function listMyOrders(openid) {
  const result = await collections.orders.where({ ownerOpenId: openid }).orderBy('createdAt', 'desc').limit(50).get();
  return result.data.map((order) => ({
    _id: order._id,
    items: order.items.map(({ dishId, name, imageFileId, quantity }) => ({ dishId, name, imageFileId, quantity })),
    remark: order.remark || '',
    createdAt: order.createdAt
  }));
}

async function adminListOrders(openid) {
  await requireAdmin(openid);
  const result = await collections.orders.orderBy('createdAt', 'desc').limit(100).get();
  return result.data.map((order) => ({
    _id: order._id,
    userSnapshot: order.userSnapshot,
    items: order.items,
    remark: order.remark || '',
    createdAt: order.createdAt
  }));
}

async function adminListDishes(openid) {
  await requireAdmin(openid);
  const result = await collections.dishes.orderBy('updatedAt', 'desc').limit(100).get();
  return result.data;
}

async function adminGetDish(openid, event) {
  await requireAdmin(openid);
  const id = validation.text(event.id, '菜品编号', 100);
  const result = await collections.dishes.doc(id).get();
  return result.data;
}

async function adminSaveDish(openid, event) {
  await requireAdmin(openid);
  const value = validation.dish(event);
  const id = event.id ? validation.text(event.id, '菜品编号', 100) : '';
  if (!id) {
    const result = await collections.dishes.add({
      data: { ...value, createdAt: db.serverDate(), updatedAt: db.serverDate() }
    });
    return { id: result._id };
  }
  let previous;
  try { previous = (await collections.dishes.doc(id).get()).data; } catch (_) {
    throw new validation.AppError('NOT_FOUND', '菜品不存在');
  }
  await collections.dishes.doc(id).update({ data: { ...value, updatedAt: db.serverDate() } });
  if (previous.imageFileId && previous.imageFileId !== value.imageFileId) {
    try { await cloud.deleteFile({ fileList: [previous.imageFileId] }); }
    catch (error) { console.warn('old dish image cleanup failed', error); }
  }
  return { id };
}

async function adminToggleDish(openid, event) {
  await requireAdmin(openid);
  const id = validation.text(event.id, '菜品编号', 100);
  if (typeof event.isActive !== 'boolean') throw new validation.AppError('INVALID_INPUT', '上下架状态不正确');
  const result = await collections.dishes.doc(id).update({
    data: { isActive: event.isActive, updatedAt: db.serverDate() }
  });
  if (!result.stats.updated) throw new validation.AppError('NOT_FOUND', '菜品不存在');
  return { id, isActive: event.isActive };
}

const handlers = {
  bootstrap: (openid) => bootstrap(openid),
  saveProfile,
  listMenu: () => listMenu(),
  submitOrder,
  listMyOrders: (openid) => listMyOrders(openid),
  adminListOrders: (openid) => adminListOrders(openid),
  adminListDishes: (openid) => adminListDishes(openid),
  adminGetDish,
  adminSaveDish,
  adminToggleDish
};

exports.main = async (event = {}) => {
  try {
    const { OPENID } = cloud.getWXContext();
    if (!OPENID) throw new validation.AppError('UNAUTHORIZED', '无法识别当前微信用户');
    const handler = handlers[event.action];
    if (!handler) throw new validation.AppError('NOT_FOUND', '接口不存在');
    return ok(await handler(OPENID, event));
  } catch (error) {
    return fail(error);
  }
};
