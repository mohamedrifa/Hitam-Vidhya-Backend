const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  name: String,
  email: String,
  mobile: String,
  dob: String,
  address: String,
  education: String,
  password: { type: String, required: true },
  courseID: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
  courseName: String,
  paymentId: String,
  enrolmentId: { type: String, unique: true },
  paymentStatus: { type: String, enum: ['pending', 'paid'], default: 'pending' },
  joinedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Student', studentSchema);
