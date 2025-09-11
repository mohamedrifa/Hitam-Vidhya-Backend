// controllers/paymentController.js
const mongoose = require("mongoose");
const razorpay = require("../config/razorpay");
const Student = require("../models/Student");
const Course = require("../models/Course");
const Enquiry = require("../models/Enquiry");
const EnrolledCourse = require("../models/EnrolledCourse");
const PaymentProgress = require("../models/PaymentProgress");

// -------------------- CREATE ORDER (ADMIN) --------------------
exports.createOrder = async (req, res) => {
  try {
    const { email, amount, courseId, paymentType, emiCount } = req.body;

    if (!email || !amount || !courseId)
      return res.status(400).json({ error: "email, amount, and courseId are required" });

    if (!["full", "emi"].includes(paymentType))
      return res.status(400).json({ error: "Invalid payment type" });

    if (!mongoose.isValidObjectId(courseId))
      return res.status(400).json({ error: "Invalid courseId" });

    const student = await Student.findOne({ email });
    if (!student) return res.status(404).json({ error: "Invalid student" });

    const courseExists = await Course.exists({ _id: courseId });
    if (!courseExists) return res.status(404).json({ error: "Course not found" });

    // Create Razorpay order
    const order = await razorpay.orders.create({
      amount: Math.round(amount) * 100,
      currency: "INR",
      receipt: `receipt_${Date.now()}`,
      notes: { email, studentId: student._id.toString(), courseId, paymentType },
    });

    // EMI calculations
    let emiPayments = [];
    if (paymentType === "emi") {
      const count = emiCount && emiCount > 1 ? emiCount : 3;
      const perInstallment = Math.floor(amount / count);
      let remaining = amount;

      for (let i = 1; i <= count; i++) {
        const installmentAmount = i === count ? remaining : perInstallment;
        emiPayments.push({ installmentNo: i, amount: installmentAmount, status: "pending", paidOn: null });
        remaining -= installmentAmount;
      }
    }

    // Create or update PaymentProgress
    const paymentProgress = await PaymentProgress.findOneAndUpdate(
      { studentId: student._id, courseId },
      {
        $set: {
          totalAmount: amount,
          paymentType,
          balanceAmount: amount,
          emiPayments,
          paymentId: order.id,
        },
        $setOnInsert: { totalPaid: 0 },
      },
      { new: true, upsert: true }
    );

    return res.status(201).json({
      message: "Order created successfully",
      razorpayOrder: order,
      paymentProgress,
    });
  } catch (err) {
    console.error("createOrder error:", err);
    return res.status(500).json({ error: "Failed to create order", message: err.message });
  }
};

// -------------------- CONFIRM PAYMENT (STUDENT) --------------------
exports.confirmPayment = async (req, res) => {
  try {
    const { paymentProgressId, amountPaid } = req.body;

    if (!paymentProgressId || !amountPaid)
      return res.status(400).json({ error: "paymentProgressId and amountPaid are required" });

    const paymentProgress = await PaymentProgress.findById(paymentProgressId);
    if (!paymentProgress) return res.status(404).json({ error: "Payment record not found" });

    if (!paymentProgress.courseId)
      return res.status(400).json({ error: "PaymentProgress has no courseId" });

    // Find or create EnrolledCourse
    let enrolledCourse = await EnrolledCourse.findOne({
      studentId: paymentProgress.studentId,
      courseId: paymentProgress.courseId,
    });

    if (!enrolledCourse) {
      enrolledCourse = new EnrolledCourse({
        studentId: paymentProgress.studentId,
        courseId: paymentProgress.courseId,
        paymentId: paymentProgress.paymentId,
        paymentStatus: "pending",
        paymentType: paymentProgress.paymentType === "emi" ? "EMI" : "fully paid",
        amountPaid: 0,
      });
    }

    // Process payment
    if (paymentProgress.paymentType === "full") {
      paymentProgress.totalPaid += amountPaid;
    }

    if (paymentProgress.paymentType === "emi") {
      const nextInstallment = paymentProgress.emiPayments.find(e => e.status === "pending");
      if (!nextInstallment) return res.status(400).json({ error: "All installments already paid" });
      if (amountPaid !== nextInstallment.amount) return res.status(400).json({ error: `Expected installment amount: ${nextInstallment.amount}` });

      nextInstallment.status = "paid";
      nextInstallment.paidOn = new Date();
      paymentProgress.totalPaid += amountPaid;
    }

    paymentProgress.balanceAmount = paymentProgress.totalAmount - paymentProgress.totalPaid;

    // Update EnrolledCourse
    enrolledCourse.amountPaid = paymentProgress.totalPaid;
    enrolledCourse.paymentStatus = paymentProgress.balanceAmount <= 0 ? "paid" : "pending";

    // Save enrolledCourseId in PaymentProgress if not present
    if (!paymentProgress.enrolledCourseId) paymentProgress.enrolledCourseId = enrolledCourse._id;

    // Link enrollment to student
    const student = await Student.findById(paymentProgress.studentId);
    if (!student.courseEnrolled.includes(enrolledCourse._id)) {
      student.courseEnrolled.push(enrolledCourse._id);
      await student.save();
    }

    await enrolledCourse.save();
    await paymentProgress.save();

    return res.status(200).json({
      message: "Payment confirmed and student enrolled",
      enrolledCourse,
      paymentProgress,
    });
  } catch (err) {
    console.error("confirmPayment error:", err);
    return res.status(500).json({ error: "Failed to confirm payment", message: err.message });
  }
};

// -------------------- GET PAYMENT STATUS --------------------
exports.getPaymentStatus = async (req, res) => {
  try {
    const { paymentProgressId } = req.params;

    const paymentProgress = await PaymentProgress.findById(paymentProgressId)
      .populate("studentId", "name email")
      .populate({
        path: "enrolledCourseId",
        populate: { path: "courseId", select: "courseName" },
      });

    if (!paymentProgress) return res.status(404).json({ error: "Payment record not found" });

    return res.status(200).json(paymentProgress);
  } catch (err) {
    console.error("getPaymentStatus error:", err);
    return res.status(500).json({ error: "Failed to fetch payment status", message: err.message });
  }
};
