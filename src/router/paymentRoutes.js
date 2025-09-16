const express = require("express");
const router = express.Router();

const {
  createOrder,       // Admin creates Razorpay order
  confirmPayment,    // Student confirms after successful payment
  getPaymentStatus,  // Get payment details
  startNextEmiOrder,
  verifyEmiPayment,
  startFullSettlementOrder,
  verifyFullPayment
} = require("../controllers/paymentController");

const { authenticateStudent } = require("../middlewares/studentsMiddleware");

// ---------------- ADMIN ROUTE ----------------
router.post("/create-order", createOrder);

// ---------------- STUDENT ROUTES ----------------
router.post("/confirm-payment", confirmPayment);
router.get("/status/:paymentProgressId", getPaymentStatus);
router.post('/emi/start', authenticateStudent, startNextEmiOrder);

router.post('/emi/verify', authenticateStudent, verifyEmiPayment);
// FULL
router.post('/full/start', authenticateStudent, startFullSettlementOrder);
router.post('/full/verify', authenticateStudent, verifyFullPayment);

module.exports = router;
