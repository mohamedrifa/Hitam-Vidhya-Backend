// models/Attendance.js
const mongoose = require("mongoose");

const AttendanceSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true }, // store UTC midnight
    enrollment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "EnrolledCourse",
      required: true,
    },
    // optional denormalization (only if you want these in controller)
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student" },
    course:  { type: mongoose.Schema.Types.ObjectId, ref: "Course"  },

    status: { type: String, enum: ["present", "absent"], required: true },
  },
  { timestamps: true }
);

// one record per enrollment per day
AttendanceSchema.index({ date: 1, enrollment: 1 }, { unique: true });

module.exports = mongoose.model("Attendance", AttendanceSchema);
