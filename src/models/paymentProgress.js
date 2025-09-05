const mongoose = require('mongoose');
const enrolledCourse = require('./enrolledCourse');

const paymentProgressSchema = new mongoose.Schema({
  paymentId: { type: String, required: true },
  enrolledCourseId: { type: mongoose.Schema.Types.ObjectId, ref: enrolledCourse, required: true },
  paidAmount: { type: Number, required: true },
  paymentStatus: { type: String, enum: ['pending', 'paid'], required: true },
  paidAt: { type: Date, default: Date.now },
  paymentType: { type: String, enum: ['emi', 'full'], required: true }
});

// Static method to get total EMI paid amount
paymentProgressSchema.statics.getTotalEmiPaidAmount = async function () {
  const [result] = await this.aggregate([
    { $match: { paymentType: 'emi', paymentStatus: 'paid' } },
    { $group: { _id: null, totalPaid: { $sum: "$paidAmount" } } }
  ]);
  return result?.totalPaid || 0;
};

module.exports = mongoose.model('paymentProgress', paymentProgressSchema);  