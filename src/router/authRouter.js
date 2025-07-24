// routes/authRoutes.js
const express = require('express');
const router = express.Router();
const {
  register,
  verifyOTP,
  resendOTP,
  login,
  forgotPassword,
  resetPassword,
  changePassword,
  getCurrentUser
} = require('../controllers/authController');

const { authenticate } = require('../middlewares/authMiddleware');

// Public routes
router.post('/register', register);
// router.post('/verify-otp', verifyOTP);
// router.post('/resend-otp', resendOTP);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

// Protected routes
router.get('/user', authenticate, getCurrentUser);
router.post('/change-password', authenticate, changePassword);

module.exports = router;