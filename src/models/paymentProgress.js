const mongoose = require('mongoose');
const enrolledCourse = require('./enrolledCourse');

const studentProgressSchema = new mongoose.Schema({
  paymentId: { type: String, required: true },
  enrolledCourseId: {type: Schema.Types.ObjectId,  ref: enrolledCourse, required: true},
  paidAmount: {type: Number, required: true},
  paymentStatus: { type: String, enum: ['pending', 'paid'], required: true },
  paidAt: { type: Date, default: Date.now }
});

const studentProgress = mongoose.model('studentProgress', studentProgressSchema);

module.exports = studentProgress;