const mongoose = require('mongoose');
const Student = require('./student');
const EnrolledCourse = require('./enrolledCourse');

const installmentSchema = new mongoose.Schema({
  month: { type: Number },
  year: { type: Number },
  amount: { type: Number, required: true },
  status: {
    type: String,
    enum: ['pending', 'paid', 'overdue'],
    default: 'pending',
  },
  paidAt: { type: Date },
  transactionId: { type: String },
});

const paymentPlanSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: Student,
    required: true,
  },
  courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: EnrolledCourse,
    required: true,
  },
  paymentType: {
    type: String,
    enum: ['full', 'emi'],
    required: true,
  },
  totalAmount: { type: Number, required: true },
  paidAmount: { type: Number, default: 0 },
  balanceAmount: { type: Number, required: true },
  installments: [installmentSchema],

  status: {
    type: String,
    enum: ['pending', 'in-progress', 'completed'],
    default: 'pending',
  },

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

// auto update status before save
paymentPlanSchema.pre('save', function (next) {
  this.balanceAmount = this.totalAmount - this.paidAmount;

  if (this.balanceAmount <= 0) {
    this.status = 'completed';
  } else if (this.paidAmount > 0) {
    this.status = 'in-progress';
  } else {
    this.status = 'pending';
  }

  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('PaymentPlan', paymentPlanSchema);
