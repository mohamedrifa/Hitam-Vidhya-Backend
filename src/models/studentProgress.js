const mongoose = require("mongoose");

const studentProgressSchema = new mongoose.Schema({
  enrolledId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "EnrolledCourse",   // 👈 reference to enrollment
    required: true,
    unique: true             // one progress record per enrollment
  },
  progress: {
    type: Number,
    default: 0,
    min: 0,
    max: 100                 // max progress capped at 100%
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Auto-update updatedAt
studentProgressSchema.pre("save", function (next) {
  this.updatedAt = Date.now();
  next();
});

const StudentProgress = mongoose.model("StudentProgress", studentProgressSchema);

module.exports = StudentProgress;
