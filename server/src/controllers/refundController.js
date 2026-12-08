const Order = require('../models/Order');
const Refund = require('../models/Refund');
const { createCustomerNotification } = require('../utils/customerNotification');

exports.createRefundRequest = async (req, res, next) => {
  try {
    const { orderId, reason } = req.body;
    if (!orderId || !reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Order ID and a refund reason are required.'
      });
    }

    const order = await Order.findOne({ _id: orderId, user: req.user._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    if (!['cancelled', 'delivered'].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Refunds can only be requested for cancelled or delivered orders.'
      });
    }
    if (order.payment.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'This order does not have a completed payment to refund.'
      });
    }

    const activeRefund = await Refund.findOne({
      order: order._id,
      status: { $in: ['pending', 'approved', 'processed'] }
    });
    if (activeRefund) {
      return res.status(409).json({
        success: false,
        message: 'A refund request already exists for this order.',
        data: activeRefund
      });
    }

    const refund = await Refund.create({
      order: order._id,
      orderNumber: order.orderNumber,
      customer: req.user._id,
      amount: order.pricing.finalAmount,
      reason: reason.trim(),
      status: 'pending'
    });

    await createCustomerNotification({
      userId: req.user._id,
      title: 'Refund Request Submitted',
      message: `Your refund request for order #${order.orderNumber} was submitted for review.`,
      type: 'refund',
      link: `/orders/${order._id}/track`,
      eventKey: `refund:${refund._id}:submitted`,
      relatedId: refund._id
    });

    return res.status(201).json({
      success: true,
      message: 'Refund request submitted.',
      data: refund
    });
  } catch (err) {
    next(err);
  }
};
