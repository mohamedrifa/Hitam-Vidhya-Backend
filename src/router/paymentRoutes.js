const express = require("express");
const router = express.Router();

const {
  createOrder,       // Admin creates Razorpay order
  confirmPayment,    // Student confirms after successful payment
  getPaymentStatus,  // Get payment details
} = require("../controllers/paymentController");

// ---------------- ADMIN ROUTE ----------------
router.post("/", createOrder);

// ---------------- STUDENT ROUTES ----------------
router.post("/confirm-payment", confirmPayment);
router.get("/status/:paymentProgressId", getPaymentStatus);

module.exports = router;
