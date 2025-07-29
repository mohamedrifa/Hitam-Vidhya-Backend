const express = require('express');
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });
const { saveStudentEnrollment, getEnrolledUsers, checkEmail,updateStudentProfile, getEnrolledCoursesByStudent, updateProfilePicture } = require('../controllers/studentController');

const router = express.Router();
const authenticate = require('../middlewares/studentsMiddleware').authenticateStudent;

router.post('/',authenticate, saveStudentEnrollment);
router.put('/profile',authenticate, updateStudentProfile);
router.get('/enrolled-course',authenticate, getEnrolledCoursesByStudent);
router.post("/check-email",checkEmail)

router.post('/upload-profile-picture', authenticate, upload.single('image'), updateProfilePicture);

module.exports = router;
