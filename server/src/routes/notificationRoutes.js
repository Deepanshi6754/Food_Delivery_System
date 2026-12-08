const express = require('express');
const router = express.Router();
const {
  getNotificationPreferences,
  updateNotificationPreferences,
  getNotifications,
  markAsRead,
  markAllAsRead,
  clearNotifications
} = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/preferences', getNotificationPreferences);
router.put('/preferences', updateNotificationPreferences);
router.get('/', getNotifications);
router.put('/:id/read', markAsRead);
router.put('/read-all', markAllAsRead);
router.delete('/', clearNotifications);

module.exports = router;

