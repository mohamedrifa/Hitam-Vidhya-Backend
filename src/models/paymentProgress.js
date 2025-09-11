const mongoose = require("mongoose");

const emiSchema = new mongoose.Schema({
  installmentNo: { type: Number, required: true },
  amount: { type: Number, required: true },
  status: { type: String, enum: ["pending", "paid"], default: "pending" },
  paidOn: { type: Date, default: null },
});

const paymentProgressSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },

    courseId: { // ✅ renamed from CourseId to courseId
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course", // or EnrolledCourse? Usually store the actual Course
      required: true,
    },

    enrolledCourseId: { // optional: will store once student enrolled
      type: mongoose.Schema.Types.ObjectId,
      ref: "EnrolledCourse",
    },

    paymentId: { type: String, required: true },

    totalAmount: { type: Number, required: true },
    totalPaid: { type: Number, default: 0 },
    balanceAmount: { type: Number, required: true },

    paymentType: { type: String, enum: ["full", "emi"], required: true },
    emiPayments: [emiSchema],
  },
  { timestamps: true }
);

// Prevent duplicates (1 student + 1 course)
paymentProgressSchema.index(
  { studentId: 1, courseId: 1 },
  { unique: true }
);

module.exports = mongoose.model("PaymentProgress", paymentProgressSchema);
