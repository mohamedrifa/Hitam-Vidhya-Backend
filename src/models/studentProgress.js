const mongoose = require('mongoose');
const enrolledCourse = require('./enrolledCourse');

const studentProgressSchema = new mongoose.Schema({
  enrolledId: {type: Schema.Types.ObjectId,  ref: enrolledCourse, required: true },
  progress: {type: Number, default: 0, min: 0, max: 100},
  updatedAt: { type: Date, default: Date.now }
});

const studentProgress = mongoose.model('studentProgress', studentProgressSchema);

module.exports = studentProgress;