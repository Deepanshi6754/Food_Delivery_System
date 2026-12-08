const express = require('express');
const { createRefundRequest } = require('../controllers/refundController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/', protect, createRefundRequest);

module.exports = router;
