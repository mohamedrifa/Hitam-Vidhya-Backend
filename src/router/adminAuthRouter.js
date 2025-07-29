const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/authMiddleware');
const { getCurrentAdmin, register, verifyOTP, resendOTP, login, forgotPassword, resetPassword, changePassword } = require('../controllers/adminAuthController');


// Public routes
router.post('/register', register);
router.post('/verify-otp', verifyOTP);
router.post('/resend-otp', resendOTP);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);


router.get('/', authenticate, getCurrentAdmin);
router.post('/change-password', authenticate, changePassword);

module.exports = router;