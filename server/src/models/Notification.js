const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true
    },
    message: {
      type: String,
      required: true
    },
    type: {
      type: String,
      enum: ['order', 'offer', 'payment', 'refund', 'account', 'review', 'support', 'system'],
      default: 'system'
    },
    eventKey: {
      type: String
    },
    relatedId: {
      type: mongoose.Schema.Types.ObjectId
    },
    promotional: {
      type: Boolean,
      default: false
    },
    link: {
      type: String,
      default: '/my-orders'
    },
    isRead: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

notificationSchema.index(
  { user: 1, eventKey: 1 },
  { unique: true, partialFilterExpression: { eventKey: { $type: 'string' } } }
);
notificationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);

