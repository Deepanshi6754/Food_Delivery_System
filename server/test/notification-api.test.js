const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'fooddelight-notification-test-secret';

const app = require('../src/app');
const User = require('../src/models/User');
const Notification = require('../src/models/Notification');
const { createCustomerNotification } = require('../src/utils/customerNotification');

const request = async (baseUrl, path, { method = 'GET', token, body } = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: response.status, data: await response.json() };
};

async function run() {
  const mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  let server;
  try {
    await mongoose.connect(mongo.getUri());
    await Notification.init();

    const firstUser = await User.create({
      name: 'Notification Test',
      email: 'notification-test@example.com',
      phone: '1111111111'
    });
    const otherUser = await User.create({
      name: 'Other Test',
      email: 'other-test@example.com',
      phone: '2222222222'
    });
    const firstToken = jwt.sign({ id: firstUser._id }, process.env.JWT_SECRET);
    const otherToken = jwt.sign({ id: otherUser._id }, process.env.JWT_SECRET);

    const event = {
      userId: firstUser._id,
      title: 'Order Confirmed',
      message: 'Your order is confirmed.',
      type: 'order',
      eventKey: 'order:test:confirmed'
    };
    const [created, duplicate] = await Promise.all([
      createCustomerNotification(event),
      createCustomerNotification(event)
    ]);
    assert(created && duplicate, 'notification creation returns persisted record');
    assert.strictEqual(await Notification.countDocuments({ user: firstUser._id }), 1);
    assert.strictEqual(created._id.toString(), duplicate._id.toString());

    await createCustomerNotification({
      ...event,
      title: 'Payment Pending',
      type: 'payment',
      eventKey: 'payment:test:pending'
    });

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

    const ownNotifications = await request(baseUrl, '/notifications?page=1&limit=1', {
      token: firstToken
    });
    assert.strictEqual(ownNotifications.status, 200);
    assert.strictEqual(ownNotifications.data.unreadCount, 2);
    assert.strictEqual(ownNotifications.data.pagination.total, 2);
    assert.strictEqual(ownNotifications.data.pagination.pages, 2);
    assert.strictEqual(ownNotifications.data.data.length, 1);

    const otherNotifications = await request(baseUrl, '/notifications', { token: otherToken });
    assert.strictEqual(otherNotifications.data.count, 0, 'customers cannot see another account notifications');

    const ownNotificationId = (await Notification.findOne({ user: firstUser._id }))._id;
    const forbiddenRead = await request(baseUrl, `/notifications/${ownNotificationId}/read`, {
      method: 'PUT',
      token: otherToken
    });
    assert.strictEqual(forbiddenRead.status, 404, 'customers cannot mark another account notification read');

    const preferenceOff = await createCustomerNotification({
      ...event,
      title: 'Exclusive Coupon',
      type: 'offer',
      promotional: true,
      eventKey: 'offer:test:exclusive'
    });
    assert.strictEqual(preferenceOff, null, 'promotions are suppressed without explicit consent');

    const preferences = await request(baseUrl, '/notifications/preferences', {
      method: 'PUT',
      token: firstToken,
      body: { promotionalConsent: true, promotionalEnabled: true }
    });
    assert.strictEqual(preferences.status, 200);
    assert.strictEqual(preferences.data.data.promotionalConsent, true);

    await createCustomerNotification({
      ...event,
      title: 'Exclusive Coupon',
      type: 'offer',
      promotional: true,
      eventKey: 'offer:test:exclusive'
    });
    const offers = await request(baseUrl, '/notifications?category=offer', { token: firstToken });
    assert.strictEqual(offers.data.count, 1, 'consented offers are separately queryable');

    const read = await request(baseUrl, `/notifications/${ownNotificationId}/read`, {
      method: 'PUT',
      token: firstToken
    });
    assert.strictEqual(read.status, 200);
    assert.strictEqual(read.data.data.isRead, true);

    console.log('Notification API checks passed: persistence, concurrent deduplication, ownership, paging, read state, and offer consent.');
  } finally {
    if (server) await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
    await mongoose.disconnect();
    await mongo.stop();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
