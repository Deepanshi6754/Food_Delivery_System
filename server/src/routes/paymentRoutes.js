const express = require('express');
const router = express.Router();
const {
  createRazorpayOrder,
  verifyPayment,
  markPaymentFailed
} = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.post('/create-order', createRazorpayOrder);
router.post('/verify', verifyPayment);
router.post('/failed', markPaymentFailed);

module.exports = router;

