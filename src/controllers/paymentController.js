const crypto = require('crypto');
const razorpay = require('../config/razorpay');
const PaymentProgress = require('../models/PaymentProgress'); // ✅ Only this

// ---------------- CREATE ORDER ----------------
exports.createOrder = async (req, res) => {
  try {
    let { amount, email, studentId, courseId, paymentType } = req.body;

    if (!amount || isNaN(amount)) {
      return res.status(400).json({ error: 'Invalid amount' });
    }
    if (!paymentType || !['full', 'emi'].includes(paymentType)) {
      return res.status(400).json({ error: 'Invalid payment type' });
    }

    amount = Math.round(Number(amount));

    const options = {
      amount: amount * 100,
      currency: 'INR',
      receipt: `receipt_${Date.now()}`,
      notes: { email, studentId, courseId, paymentType },
    };

    const order = await razorpay.orders.create(options);

    // Create initial PaymentProgress record
    const paymentProgress = new PaymentProgress({
      studentId,
      enrolledCourseId: courseId,
      totalAmount: amount,
      totalPaid: 0,
      balanceAmount: amount,
      paymentType,
      emiPayments: [],
    });
    await paymentProgress.save();

    return res.status(200).json({
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      paymentProgressId: paymentProgress._id,
    });
  } catch (err) {
    console.error('Razorpay error:', err);
    return res.status(500).json({ error: 'Payment order creation failed' });
  }
};

// ---------------- VERIFY PAYMENT ----------------
exports.verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      paymentProgressId,
      amount,
    } = req.body;

    const generated_signature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(razorpay_order_id + '|' + razorpay_payment_id)
      .digest('hex');

    if (generated_signature !== razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Invalid signature' });
    }

    const progress = await PaymentProgress.findById(paymentProgressId);
    if (!progress) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }

    // Update progress
    progress.totalPaid += amount;
    progress.balanceAmount = Math.max(0, progress.totalAmount - progress.totalPaid);

    progress.emiPayments.push({
      month: new Date().getMonth() + 1,
      year: new Date().getFullYear(),
      dueDate: new Date(),
      paidDate: new Date(),
      amount,
      status: 'paid',
      transactionId: razorpay_payment_id,
    });

    await progress.save();

    return res.json({ success: true, message: 'Payment verified & recorded', progress });
  } catch (err) {
    console.error('Verify payment error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ---------------- GET PAYMENT STATUS ----------------
exports.getPaymentStatus = async (req, res) => {
  try {
    const { studentId, courseId } = req.params;

    const progress = await PaymentProgress.findOne({ studentId, enrolledCourseId: courseId });
    if (!progress) {
      return res.status(404).json({ success: false, message: 'No payment record found' });
    }

    return res.json({
      success: true,
      totalAmount: progress.totalAmount,
      totalPaid: progress.totalPaid,
      balanceAmount: progress.balanceAmount,
      paymentType: progress.paymentType,
      emiPayments: progress.emiPayments,
      paymentStatus: progress.paymentStatus,
    });
  } catch (err) {
    console.error('Get payment status error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
