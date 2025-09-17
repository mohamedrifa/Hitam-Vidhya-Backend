// controllers/attendance.controller.js
const mongoose = require("mongoose");
const Attendance = require("../models/Attendance");
const EnrolledCourse = require("../models/EnrolledCourse"); // the "enrollment" doc (student+course)
const Student = require("../models/Students");
const Course = require("../models/course"); // optional, only if you want to project course fields

function dayRangeUTC(isoDateStr) {
  const start = new Date(`${isoDateStr}T00:00:00.000Z`);
  const end = new Date(`${isoDateStr}T23:59:59.999Z`);
  return { start, end };
}

function isFutureISODate(isoDateStr) {
  const today = new Date().toISOString().slice(0, 10);
  return isoDateStr > today;
}

/**
 * GET /attendance/by-enrollment?date=YYYY-MM-DD&enrollmentId=<ObjectId>
 * Returns a single attendance object for that enrollment on that day (or status=null if not marked).
 */
const getAttendanceByDateAndEnrollment = async (req, res) => {
  try {
    const { date, enrollmentId } = req.query;
    if (!date) return res.status(400).json({ message: "Date is required" });
    if (!enrollmentId) return res.status(400).json({ message: "enrollmentId is required" });
    if (!mongoose.isValidObjectId(enrollmentId)) {
      return res.status(400).json({ message: "Invalid enrollmentId" });
    }
    if (isFutureISODate(date)) {
      return res.status(400).json({ message: "Cannot fetch attendance for a future date" });
    }

    // Ensure the enrollment exists and pull student/course info
    const enrollment = await EnrolledCourse.findById(enrollmentId)
      .populate({ path: "studentId", select: "name email", options: { lean: true } })
      .populate({ path: "courseId", select: "name category", options: { lean: true } })
      .lean();

    if (!enrollment) {
      return res.status(404).json({ message: "Enrollment not found" });
    }

    const { start, end } = dayRangeUTC(date);

    // Find attendance for that enrollment & day
    const att = await Attendance.findOne(
      { enrollment: enrollment._id, date: { $gte: start, $lt: end } },
      { status: 1, date: 1 }
    ).lean();

    return res.json({
      enrollmentId: String(enrollment._id),
      studentId: String(enrollment.studentId?._id || ""),
      studentName: enrollment.studentId?.name || "",
      studentEmail: enrollment.studentId?.email || "",
      courseId: String(enrollment.courseId?._id || ""),
      courseName: enrollment.courseId?.name || "",
      courseCategory: enrollment.courseId?.category || "",
      date,
      status: att?.status ?? null,
    });
  } catch (error) {
    console.error("getAttendanceByDateAndEnrollment error:", error);
    return res.status(500).json({ message: error.message || "Server error" });
  }
};
const markAttendanceByEnrollment = async (req, res) => {
  try {
    const { date, enrollmentId, status } = req.body;
    if (!date || !enrollmentId || !status) {
      return res.status(400).json({ message: "date, enrollmentId and status are required" });
    }
    if (!mongoose.isValidObjectId(enrollmentId)) {
      return res.status(400).json({ message: "Invalid enrollmentId" });
    }
    if (!["present", "absent"].includes(status)) {
      return res.status(400).json({ message: "status must be 'present' or 'absent'" });
    }
    if (isFutureISODate(date)) {
      return res.status(400).json({ message: "Cannot mark attendance for a future date" });
    }

    // Verify the enrollment exists so we can denormalize student/course
    const enrollment = await EnrolledCourse.findById(enrollmentId)
      .populate({ path: "studentId", select: "_id" })
      .populate({ path: "courseId", select: "_id" });

    if (!enrollment) {
      return res.status(404).json({ message: "Enrollment not found" });
    }

    // Normalize the stored date to UTC midnight for uniqueness
    const { start, end } = dayRangeUTC(date);

    const updated = await Attendance.findOneAndUpdate(
      { enrollment: enrollment._id, date: { $gte: start, $lt: end } },
      {
        $set: {
          status,
          enrollment: enrollment._id,
          student: enrollment.studentId?._id, // keep also by student if your schema has it
          course: enrollment.courseId?._id,   // optional denormalization
          date: start,
          updatedAt: new Date(),
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    return res.json({ success: true, data: updated });
  } catch (error) {
    console.error("markAttendanceByEnrollment error:", error);
    return res.status(500).json({ message: error.message || "Server error" });
  }
};

module.exports = {
  getAttendanceByDateAndEnrollment,
  markAttendanceByEnrollment,
};
