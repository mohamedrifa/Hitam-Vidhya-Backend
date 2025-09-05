const mongoose = require('mongoose');

const instructorSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true }, // ✅ store hashed password
  bio: { type: String },
  profilePic: { type: String }, // URL or file path to profile picture
  isVerified: { type: Boolean, default: false }, // ✅ for email verification
  courses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'enrolledCourse' }],
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Instructor', instructorSchema);
