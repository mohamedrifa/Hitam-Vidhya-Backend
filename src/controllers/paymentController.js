// controllers/paymentController.js
const mongoose = require("mongoose");
const razorpay = require("../config/razorpay");
const Student = require("../models/Student");
const Course = require("../models/Course");
const EnrolledCourse = require("../models/EnrolledCourse");
const PaymentProgress = require("../models/PaymentProgress");

// ========= Embedded Mailer (your SMTP) =========
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: "smtp.hitamvidhya.com",
  port: 465,
  secure: true,
  auth: {
    user: process.env.SERVERBYT_EMAIL_USER,
    pass: process.env.SERVERBYT_EMAIL_PASSWORD,
  },
});

const sendEmail = async (mailTo, subject, html) => {
  try {
    await transporter.sendMail({
      from: `"Hitam Vidhya" <${process.env.NOREPLY_EMAIL || "noreply@hitamvidhya.com"}>`,
      to: mailTo,
      subject,
      html,
    });
    return true;
  } catch (error) {
    console.error("Email sending failed:", error);
    return false;
  }
};

// ========= Money & Date Helpers =========
const GST_RATE = 0.18;
const toPaise = (rupees) => Math.round(Number(rupees) * 100);
const toRupees = (paise) => Math.round(Number(paise)) / 100;

function splitInPaise(totalPaise, parts) {
  const base = Math.floor(totalPaise / parts);
  const arr = Array(parts).fill(base);
  let rem = totalPaise - base * parts;
  for (let i = 0; i < rem; i++) arr[i] += 1;
  return arr;
}

function addMonths(date, months) {
  const d = new Date(date);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() < day) d.setDate(0);
  return d;
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function daysBetween(a, b) {
  const d1 = startOfDay(a);
  const d2 = startOfDay(b);
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
}

function inr(n) {
  return `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// ========= HTML builders (no change) =========
function buildReceiptEmail({
  studentName,
  courseName,
  paymentType,
  amountPaid,
  totalPaid,
  balanceAmount,
  installmentNo,
  orderId,
  gatewayPaymentId,
}) {
  return `
  <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.5;color:#111">
    <div style="max-width:640px;margin:24px auto;padding:24px;border:1px solid #eee;border-radius:12px">
      <h2 style="margin:0 0 12px">Payment Receipt</h2>
      <ul>
        <li><strong>Student:</strong> ${studentName || "-"}</li>
        <li><strong>Course:</strong> ${courseName || "-"}</li>
        <li><strong>Razorpay Order ID:</strong> ${orderId || "-"}</li>
        ${gatewayPaymentId ? `<li><strong>Gateway Payment ID:</strong> ${gatewayPaymentId}</li>` : ""}
        ${installmentNo ? `<li><strong>Installment:</strong> #${installmentNo}</li>` : ""}
        <li><strong>Payment type:</strong> ${paymentType.toUpperCase()}</li>
        <li><strong>Amount paid:</strong> ${inr(amountPaid)}</li>
        <li><strong>Total paid so far:</strong> ${inr(totalPaid)}</li>
        <li><strong>Balance remaining:</strong> ${inr(balanceAmount)}</li>
      </ul>
    </div>
  </div>`;
}

function buildNextInstallmentEmail({ studentName, courseName, next, orderId, prefix = "" }) {
  if (!next) return "";
  return `
  <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.5;color:#111">
    <div style="max-width:640px;margin:24px auto;padding:24px;border:1px solid #eee;border-radius:12px">
      <h2 style="margin:0 0 12px">${prefix}Upcoming EMI Installment</h2>
      <ul>
        <li><strong>Student:</strong> ${studentName || "-"}</li>
        <li><strong>Course:</strong> ${courseName || "-"}</li>
        <li><strong>Razorpay Order ID:</strong> ${orderId || "-"}</li>
        <li><strong>Installment:</strong> #${next.installmentNo}</li>
        <li><strong>Amount:</strong> ${inr(next.amount)}</li>
        <li><strong>Due date:</strong> ${next.dueDate ? new Date(next.dueDate).toDateString() : "-"}</li>
      </ul>
    </div>
  </div>`;
}

function buildEmiClosedEmail({ studentName, courseName, orderId }) {
  return `
  <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.5;color:#111">
    <div style="max-width:640px;margin:24px auto;padding:24px;border:1px solid #eee;border-radius:12px">
      <h2 style="margin:0 0 12px">EMI Closed 🎉</h2>
      <ul>
        <li><strong>Student:</strong> ${studentName || "-"}</li>
        <li><strong>Course:</strong> ${courseName || "-"}</li>
        <li><strong>Razorpay Order ID:</strong> ${orderId || "-"}</li>
      </ul>
      <p>Your EMI has been fully paid. Thank you!</p>
    </div>
  </div>`;
}

// ========= Opportunistic T-3 Reminder (no cron) =========
async function maybeSendThreeDaysBeforeReminder(paymentProgress) {
  try {
    if (!paymentProgress || paymentProgress.paymentType !== "emi") return;

    const next = paymentProgress.emiPayments?.find((e) => e.status === "pending");
    if (!next || !next.dueDate) return;
    if (next.preDueReminderSent) return;

    const today = new Date();
    const diff = daysBetween(today, new Date(next.dueDate));
    if (diff !== 3) return; // only on exactly T-3

    const [student, course] = await Promise.all([
      Student.findById(paymentProgress.studentId).select("name email"),
      Course.findById(paymentProgress.courseId).select("name"),
    ]);
    if (!student || !course) return;

    const html = buildNextInstallmentEmail({
      studentName: student.name,
      courseName: course.name,
      next,
      orderId: paymentProgress.paymentId,
      prefix: "Reminder: ",
    });

    await sendEmail(
      student.email,
      `Upcoming EMI #${next.installmentNo} (in 3 days) - ${course.name}`,
      html
    );

    next.preDueReminderSent = true;
    await paymentProgress.save();
  } catch (e) {
    console.error("Pre-due (T-3) reminder failed:", e.message);
  }
}

// ==================== CREATE ORDER (ADMIN) ====================
exports.createOrder = async (req, res) => {
  try {
    const { email, amount, courseId, paymentType, emiCount, firstDueDate } = req.body;

    if (!email || amount == null || !courseId)
      return res.status(400).json({ error: "email, amount, and courseId are required" });

    if (!["full", "emi"].includes(paymentType))
      return res.status(400).json({ error: "Invalid payment type" });

    if (!mongoose.isValidObjectId(courseId))
      return res.status(400).json({ error: "Invalid courseId" });

    const student = await Student.findOne({ email }).select("name email");
    if (!student) return res.status(404).json({ error: "Invalid student" });

    const course = await Course.findById(courseId).select("name");
    if (!course) return res.status(404).json({ error: "Course not found" });

    // Amounts
    const baseAmountPaise = toPaise(amount);
    const gstPaise = Math.round(baseAmountPaise * GST_RATE);
    const totalGrossPaise = baseAmountPaise + gstPaise;

    // Razorpay order (GST-inclusive)
    const order = await razorpay.orders.create({
      amount: totalGrossPaise,
      currency: "INR",
      receipt: `receipt_${Date.now()}`,
      notes: {
        email,
        studentId: student._id.toString(),
        courseId,
        paymentType,
        gstRate: GST_RATE.toString(),
      },
    });

    // EMI schedule (GST-inclusive per installment + due dates)
    let emiPayments = [];
    if (paymentType === "emi") {
      const count = emiCount && Number(emiCount) > 1 ? Number(emiCount) : 3;

      const baseParts = splitInPaise(baseAmountPaise, count);
      let parts = baseParts.map((base) => {
        const gst = Math.round(base * GST_RATE);
        return { base, gst, gross: base + gst };
      });

      const grossSum = parts.reduce((s, p) => s + p.gross, 0);
      const diff = totalGrossPaise - grossSum;
      if (diff !== 0) parts[0].gross += diff;

      const now = new Date();
      const startDue = firstDueDate ? new Date(firstDueDate) : addMonths(now, 1);

      emiPayments = parts.map((p, idx) => ({
        installmentNo: idx + 1,
        amountBase: toRupees(p.base),
        gstAmount: toRupees(p.gst),
        amount: toRupees(p.gross),
        status: "pending",
        paidOn: null,
        dueDate: addMonths(startDue, idx),
        remindersSent: 0,
        preDueReminderSent: false,
      }));
    }

    // Persist
    const paymentProgress = await PaymentProgress.findOneAndUpdate(
      { studentId: student._id, courseId },
      {
        $set: {
          totalAmount: toRupees(totalGrossPaise),
          balanceAmount: toRupees(totalGrossPaise),
          totalAmountBase: toRupees(baseAmountPaise),
          gstAmount: toRupees(gstPaise),
          paymentType,
          emiPayments,
          paymentId: order.id, // Razorpay Order ID
        },
        $setOnInsert: { totalPaid: 0 },
      },
      { new: true, upsert: true }
    );

    // ⛔️ No email on order creation
    // ⛔️ Do not trigger T-3 reminder here either
    // (Reminders will be checked on confirmPayment/getPaymentStatus)

    return res.status(201).json({
      message: "Order created successfully (GST-inclusive)",
      razorpayOrder: order,
      paymentProgress,
    });
  } catch (err) {
    console.error("createOrder error:", err);
    return res.status(500).json({ error: "Failed to create order", message: err.message });
  }
};

// ==================== CONFIRM PAYMENT (STUDENT) ====================
exports.confirmPayment = async (req, res) => {
  try {
    const { paymentProgressId, amountPaid, gatewayPaymentId } = req.body;

    if (!paymentProgressId || amountPaid == null)
      return res.status(400).json({ error: "paymentProgressId and amountPaid are required" });

    const paymentProgress = await PaymentProgress.findById(paymentProgressId);
    if (!paymentProgress) return res.status(404).json({ error: "Payment record not found" });
    if (!paymentProgress.courseId)
      return res.status(400).json({ error: "PaymentProgress has no courseId" });

    const student = await Student.findById(paymentProgress.studentId).select("name email");
    const course = await Course.findById(paymentProgress.courseId).select("name");

    // EnrolledCourse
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

    // Exact math
    const paidPaise = toPaise(amountPaid);
    const totalAmountPaise = toPaise(paymentProgress.totalAmount);
    const totalPaidPaise = toPaise(paymentProgress.totalPaid || 0);

    let usedInstallmentNo = null;

    if (paymentProgress.paymentType === "full") {
      if (paidPaise !== totalAmountPaise)
        return res.status(400).json({ error: `Expected payment amount: ${paymentProgress.totalAmount}` });
      paymentProgress.totalPaid = toRupees(totalPaidPaise + paidPaise);
    } else {
      const nextInstallment = paymentProgress.emiPayments.find((e) => e.status === "pending");
      if (!nextInstallment)
        return res.status(400).json({ error: "All installments already paid" });

      const expectedPaise = toPaise(nextInstallment.amount);
      if (paidPaise !== expectedPaise)
        return res.status(400).json({ error: `Expected installment amount: ${nextInstallment.amount}` });

      nextInstallment.status = "paid";
      nextInstallment.paidOn = new Date();
      usedInstallmentNo = nextInstallment.installmentNo;

      paymentProgress.totalPaid = toRupees(totalPaidPaise + paidPaise);
    }

    // Balance & enrollment
    const newBalancePaise = totalAmountPaise - toPaise(paymentProgress.totalPaid);
    paymentProgress.balanceAmount = toRupees(Math.max(0, newBalancePaise));

    enrolledCourse.amountPaid = paymentProgress.totalPaid;
    enrolledCourse.paymentStatus = paymentProgress.balanceAmount <= 0 ? "paid" : "pending";

    if (!paymentProgress.enrolledCourseId) {
      paymentProgress.enrolledCourseId = enrolledCourse._id;
    }

    const sDoc = await Student.findById(paymentProgress.studentId);
    if (!sDoc.courseEnrolled.includes(enrolledCourse._id)) {
      sDoc.courseEnrolled.push(enrolledCourse._id);
      await sDoc.save();
    }

    await enrolledCourse.save();
    await paymentProgress.save();

    // Email: Receipt
    try {
      const html = buildReceiptEmail({
        studentName: student?.name,
        courseName: course?.name,
        paymentType: paymentProgress.paymentType,
        amountPaid,
        totalPaid: paymentProgress.totalPaid,
        balanceAmount: paymentProgress.balanceAmount,
        installmentNo: usedInstallmentNo,
        orderId: paymentProgress.paymentId, // Razorpay Order ID
        gatewayPaymentId,
      });
      await sendEmail(student.email, `Payment receipt - ${course?.name || "Course"}`, html);
    } catch (e) {
      console.error("Email (receipt) failed:", e.message);
    }

    // Next installment heads-up (immediate) or EMI closed
    if (paymentProgress.paymentType === "emi") {
      const upcoming = paymentProgress.emiPayments.find((e) => e.status === "pending");
      if (upcoming) {
        try {
          const htmlNext = buildNextInstallmentEmail({
            studentName: student?.name,
            courseName: course?.name,
            next: upcoming,
            orderId: paymentProgress.paymentId,
          });
          await sendEmail(
            student.email,
            `Upcoming EMI #${upcoming.installmentNo} - ${course?.name || "Course"}`,
            htmlNext
          );
        } catch (e) {
          console.error("Email (next installment immediate) failed:", e.message);
        }
      } else if (paymentProgress.balanceAmount <= 0) {
        try {
          const htmlClosed = buildEmiClosedEmail({
            studentName: student?.name,
            courseName: course?.name,
            orderId: paymentProgress.paymentId,
          });
          await sendEmail(student.email, `EMI closed - ${course?.name || "Course"}`, htmlClosed);
        } catch (e) {
          console.error("Email (emi closed) failed:", e.message);
        }
      }
    }

    // T-3 reminder check (after payment)
    await maybeSendThreeDaysBeforeReminder(paymentProgress);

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

// ==================== GET PAYMENT STATUS ====================
exports.getPaymentStatus = async (req, res) => {
  try {
    const { paymentProgressId } = req.params;

    const paymentProgress = await PaymentProgress.findById(paymentProgressId)
      .populate("studentId", "name email")
      .populate({
        path: "enrolledCourseId",
        populate: { path: "courseId", select: "name" },
      });

    if (!paymentProgress)
      return res.status(404).json({ error: "Payment record not found" });

    // Opportunistic T-3 reminder on status fetch
    await maybeSendThreeDaysBeforeReminder(paymentProgress);

    return res.status(200).json(paymentProgress);
  } catch (err) {
    console.error("getPaymentStatus error:", err);
    return res.status(500).json({ error: "Failed to fetch payment status", message: err.message });
  }
};
