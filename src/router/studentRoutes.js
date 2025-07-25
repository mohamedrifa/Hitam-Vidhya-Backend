const express = require('express');
const { saveStudentEnrollment, getEnrolledUsers, checkEmail } = require('../controllers/studentController');
const { updateStudentProfile } = require('../controllers/studentController');
const router = express.Router();
const authenticate = require('../middlewares/authMiddleware').authenticate;

router.post('/',authenticate, saveStudentEnrollment);
router.put('/profile',authenticate, updateStudentProfile);
router.get('/enrolled_users',getEnrolledUsers);
router.post("/check-email",checkEmail)

module.exports = router;
