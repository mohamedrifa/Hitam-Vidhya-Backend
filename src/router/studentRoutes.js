const express = require('express');
const { saveStudent, getEnrolledUsers } = require('../controllers/studentController');
const { updateStudentProfile } = require('../controllers/studentController');
const router = express.Router();
const authenticate = require('../middlewares/authMiddleware').authenticate;

router.post('/',authenticate, saveStudent);
router.put('/profile',authenticate, updateStudentProfile);
router.get('/enrolled_users',getEnrolledUsers);

module.exports = router;
