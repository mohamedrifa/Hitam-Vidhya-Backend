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
  getCurrentStudent,
  updateStudentProfile

} = require('../controllers/studentAuthController');

//const { authenticate } = require('../middlewares/authMiddleware');
const { authenticateStudent } = require('../middlewares/studentsMiddleware');

// Public routes
router.post('/register', register);
router.post('/verify-otp', verifyOTP);
router.post('/resend-otp', resendOTP);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

// Protected routes
router.get('/student', authenticateStudent, getCurrentStudent);
router.post('/change-password', authenticateStudent, changePassword);

router.put('/update-profile',authenticateStudent,updateStudentProfile)

module.exports = router;