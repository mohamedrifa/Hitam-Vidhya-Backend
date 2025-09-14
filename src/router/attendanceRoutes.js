// routes/attendance.js
const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');

// Get attendance by date
router.get('/', attendanceController.getAttendanceByDateAndEnrollment);

// Mark or update attendance
router.post('/mark', attendanceController.markAttendanceByEnrollment);

module.exports = router;
