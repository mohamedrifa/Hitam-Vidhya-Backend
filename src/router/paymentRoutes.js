const express = require('express');
const {
  createOrder,
  verifyPayment,
  getPaymentStatus
} = require('../controllers/paymentController');

const router = express.Router();

// ----------------- ROUTES -----------------

// @route   POST /api/payments/create
// @desc    Create Razorpay order (Full / EMI)
// @access  Public
router.post('/create', createOrder);

// @route   POST /api/payments/verify
// @desc    Verify Razorpay payment signature + update DB
// @access  Public
router.post('/verify', verifyPayment);

// @route   GET /api/payments/status/:studentId/:courseId
// @desc    Get student payment/EMI progress for a course
// @access  Public
router.get('/status/:studentId/:courseId', getPaymentStatus);

module.exports = router;
