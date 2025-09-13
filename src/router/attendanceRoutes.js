// routes/attendance.js
const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');

// Get attendance by date
router.get('/', attendanceController.getAttendanceByDate);

// Mark or update attendance
router.post('/mark', attendanceController.markAttendance);

module.exports = router;
