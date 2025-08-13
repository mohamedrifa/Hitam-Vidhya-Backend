// models/EnrolledCourse.js
const mongoose = require('mongoose');
const student = require('./student');
const Schema = mongoose.Schema;

const EnrolledCourseSchema = new Schema({
  studentId: { type: Schema.Types.ObjectId,ref:student, required: true },
  courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
  paymentId: { type: String, required: true },
  paymentStatus: { type: String, enum: ['pending', 'paid'], required: true },
  enrolledAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('EnrolledCourse', EnrolledCourseSchema);
