// models/EnrolledCourse.js
const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const EnrolledCourseSchema = new Schema({
  studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
  courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },

  // Payment Info
  paymentId: { type: String, required: true, unique: true }, // Razorpay payment ID
  paymentStatus: { type: String, enum: ["paid", "pending", "failed"], default: "paid" },

  // If EMI / Full Payment tracking
  paymentType: { type: String, enum: ["fully paid", "EMI"], default: "fully paid" },
  amountPaid: { type: Number, default: 0 }, // ✅ store numeric amount

  enrolledAt: { type: Date, default: Date.now },
  
});

// ✅ Always export the model
module.exports =
  mongoose.models.EnrolledCourse || mongoose.model("EnrolledCourse", EnrolledCourseSchema);
