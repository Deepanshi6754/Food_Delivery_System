const Notification = require('../models/Notification');
const User = require('../models/User');
const { emitUserNotification } = require('../config/socket');

const createCustomerNotification = async ({
  userId,
  title,
  message,
  type = 'system',
  link = '/notifications',
  eventKey,
  relatedId,
  promotional = false
}) => {
  if (!userId || !eventKey) {
    throw new Error('Customer notifications require a user and a deduplication event key.');
  }

  if (promotional) {
    const user = await User.findById(userId).select('notificationPreferences');
    if (
      !user ||
      user.notificationPreferences?.promotionalConsent !== true ||
      user.notificationPreferences?.promotionalEnabled !== true
    ) {
      return null;
    }
  }

  let result;
  try {
    result = await Notification.updateOne(
      { user: userId, eventKey },
      {
        $setOnInsert: {
          user: userId,
          title,
          message,
          type,
          link,
          eventKey,
          relatedId,
          promotional
        }
      },
      { upsert: true }
    );
  } catch (err) {
    if (err.code !== 11000) throw err;
    return Notification.findOne({ user: userId, eventKey });
  }

  if (!result.upsertedCount) {
    return Notification.findOne({ user: userId, eventKey });
  }

  const notification = await Notification.findById(result.upsertedId);
  if (notification) emitUserNotification(userId, notification);
  return notification;
};

module.exports = { createCustomerNotification };
