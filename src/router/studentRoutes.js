const express = require('express');
const { saveStudentEnrollment, getEnrolledUsers, checkEmail,updateStudentProfile, getEnrolledCoursesByStudent } = require('../controllers/studentController');

const router = express.Router();
const authenticate = require('../middlewares/authMiddleware').authenticate;

router.post('/',authenticate, saveStudentEnrollment);
router.put('/profile',authenticate, updateStudentProfile);
router.get('/enrolled-course',authenticate, getEnrolledCoursesByStudent);
router.post("/check-email",checkEmail)

module.exports = router;
