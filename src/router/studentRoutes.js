const express = require('express');
const router = express.Router();
const studentController = require('../controllers/studentController');
const { authenticateStudent } = require('../middlewares/studentsMiddleware');
const { authenticate } = require('../middlewares/authMiddleware');
const multer = require('multer');
const storage = multer.memoryStorage();
const upload = multer({ storage });


// Save enrollment after successful payment
router.post('/enroll', studentController.saveStudentEnrollment);


// Update student profile (auth required)
router.put('/profile/update', authenticateStudent, studentController.updateStudentProfile);

// Get all enrolled users (Admin only or secured access)
router.get('/enrolled-users', studentController.getEnrolledUsers);

// Check if student email exists
router.post('/check-email', studentController.checkEmail);

router.get("/all-students",authenticate, studentController.getAdminStudents);

// Get enrolled courses by student (auth required)
router.get('/my-courses', authenticateStudent, studentController.getEnrolledCoursesWithDetails);


router.put(
  '/profile/picture',
  authenticateStudent,
  upload.single('file'),
  studentController.updateProfilePicture
);

// ✅ Add this line at the bottom
module.exports = router;
