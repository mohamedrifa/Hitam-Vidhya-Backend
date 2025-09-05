const express = require('express');
const router = express.Router();
const instructorController = require('../controllers/instructorController');
const instructorAuth = require('../middlewares/instrutorAuthMiddleware');

// Registration & OTP
router.post('/register', instructorController.register);
router.post('/verify-otp', instructorController.verifyOTP);
router.post('/resend-otp', instructorController.resendOTP);

// Login
router.post('/login', instructorController.login);

// Forgot/Reset Password
router.post('/forgot-password', instructorController.forgotPassword);
router.post('/reset-password', instructorController.resetPassword);

// Get current instructor (protected)
router.get('/me', instructorAuth, instructorController.getCurrentInstructor);

module.exports = router;