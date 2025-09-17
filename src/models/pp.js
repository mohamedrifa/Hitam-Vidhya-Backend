// models/PaymentProgress.js
const mongoose = require("mongoose");

const emiSchema = new mongoose.Schema({
  installmentNo: { type: Number, required: true },

  // Detailed breakdown (rupees)
  amountBase: { type: Number, required: false, default: 0 }, // base without GST (optional)
  gstAmount: { type: Number, required: false, default: 0 },  // GST for this installment (optional)
  amount: { type: Number, required: true },                  // gross (base + GST) to be paid

  status: { type: String, enum: ["pending", "paid"], default: "pending" },
  paidOn: { type: Date, default: null },

  // Scheduling & reminders
  dueDate: { type: Date, default: null },
  remindersSent: { type: Number, default: 0 },         // if you later add weekly overdue reminders
  preDueReminderSent: { type: Boolean, default: false } // for T-3 days reminder
});

const paymentProgressSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },

    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },

    enrolledCourseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "EnrolledCourse",
    },

    // Razorpay Order ID (order_xxx)
    paymentId: { type: String, required: true },

    // Totals (rupees). We store GST-inclusive totals to match gateway.
    totalAmount: { type: Number, required: true },   // gross total (base + GST)
    totalAmountBase: { type: Number, default: 0 },   // base total (optional)
    gstAmount: { type: Number, default: 0 },         // total GST (optional)

    totalPaid: { type: Number, default: 0 },         // gross paid so far
    balanceAmount: { type: Number, required: true }, // gross balance remaining

    paymentType: { type: String, enum: ["full", "emi"], required: true },
    emiPayments: [emiSchema],
  },
  { timestamps: true }
);

// Prevent duplicates (1 student + 1 course)
paymentProgressSchema.index({ studentId: 1, courseId: 1 }, { unique: true });

module.exports = mongoose.model("PaymentProgress", paymentProgressSchema);
