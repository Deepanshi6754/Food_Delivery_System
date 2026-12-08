const Notification = require('../models/Notification');
const User = require('../models/User');
const { getIO } = require('../config/socket');

exports.getNotificationPreferences = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('notificationPreferences');
    res.status(200).json({
      success: true,
      data: user.notificationPreferences
    });
  } catch (err) {
    next(err);
  }
};

exports.updateNotificationPreferences = async (req, res, next) => {
  try {
    const { promotionalConsent, promotionalEnabled } = req.body;
    if (typeof promotionalConsent !== 'boolean' || typeof promotionalEnabled !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'Both promotional consent and notification preference must be provided as booleans.'
      });
    }

    req.user.notificationPreferences = {
      promotionalConsent,
      promotionalEnabled: promotionalConsent && promotionalEnabled
    };
    await req.user.save();

    res.status(200).json({
      success: true,
      data: req.user.notificationPreferences
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get user notifications
// @route   GET /api/notifications
// @access  Private
exports.getNotifications = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const query = { user: req.user._id };
    if (req.query.category && req.query.category !== 'all') {
      query.type = req.query.category;
    }
    if (req.query.category === 'offer') {
      query.promotional = true;
      if (
        req.user.notificationPreferences?.promotionalConsent !== true ||
        req.user.notificationPreferences?.promotionalEnabled !== true
      ) {
        query._id = null;
      }
    } else {
      query.promotional = { $ne: true };
    }

    const unreadQuery = { user: req.user._id, isRead: false };
    if (
      req.user.notificationPreferences?.promotionalConsent !== true ||
      req.user.notificationPreferences?.promotionalEnabled !== true
    ) {
      unreadQuery.promotional = { $ne: true };
    }

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Notification.countDocuments(query),
      Notification.countDocuments(unreadQuery)
    ]);

    res.status(200).json({
      success: true,
      unreadCount,
      count: notifications.length,
      data: notifications,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Mark single notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
exports.markAsRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { isRead: true },
      { returnDocument: 'after' }
    );

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }
    const io = getIO();
    if (io) {
      io.to(`user_${req.user._id}`).emit('notification:read', {
        notificationId: notification._id
      });
    }

    res.status(200).json({
      success: true,
      data: notification
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
exports.markAllAsRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ user: req.user._id }, { isRead: true });
    const io = getIO();
    if (io) {
      io.to(`user_${req.user._id}`).emit('notification:read', { all: true });
    }

    res.status(200).json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Clear all notifications
// @route   DELETE /api/notifications
// @access  Private
exports.clearNotifications = async (req, res, next) => {
  try {
    await Notification.deleteMany({ user: req.user._id });

    res.status(200).json({
      success: true,
      message: 'Notifications cleared'
    });
  } catch (err) {
    next(err);
  }
};

