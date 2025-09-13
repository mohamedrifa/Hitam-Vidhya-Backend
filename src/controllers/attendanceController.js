const Attendance = require('../models/Attendance');
const Student = require('../models/Student');

// Get attendance by date
const getAttendanceByDate = async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ message: 'Date is required' });

    const attendanceDate = new Date(date);

    // Populate student details on attendance
    const attendanceRecords = await Attendance.find({ date: attendanceDate }).populate('student');

    // If you want to show all students even without attendance, fetch that separately:
    const students = await Student.find({});

    // Combine attendance with students, assuming status null if no record for that student
    const results = students.map(student => {
      const attendance = attendanceRecords.find(a => a.student._id.toString() === student._id.toString());
      return {
        studentId: student._id,
        name: student.name,
        email: student.email,
        status: attendance ? attendance.status : null
      };
    });

    res.json(results);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Mark or update attendance by MongoDB ObjectId student reference
const markAttendance = async (req, res) => {
  try {
    const { date, attendances } = req.body;
    if (!date || !attendances)
      return res.status(400).json({ message: 'Date and attendances are required' });

    const attendanceDate = new Date(date);
    const results = [];

    for (const att of attendances) {
      // Validate student ObjectId presence
      const studentExists = await Student.exists({ _id: att.studentId });
      if (!studentExists) {
        return res.status(400).json({ message: `Student ID ${att.studentId} not found.` });
      }

      const updated = await Attendance.findOneAndUpdate(
        { date: attendanceDate, student: att.studentId },
        { status: att.status },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      results.push(updated);
    }

    res.json({ success: true, results });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getAttendanceByDate,
  markAttendance
};
