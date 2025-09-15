const express = require("express");
const router = express.Router();

const {
  createOrder,       // Admin creates Razorpay order
  confirmPayment,    // Student confirms after successful payment
  getPaymentStatus,  // Get payment details
} = require("../controllers/paymentController");

// ---------------- ADMIN ROUTE ----------------
router.post("/create-order", createOrder);

// ---------------- STUDENT ROUTES ----------------
router.post("/confirm-payment", confirmPayment);
router.get("/status/:paymentProgressId", getPaymentStatus);


// router.post('/payments/create-order', pc.createOrder);       // expects: email, amount, courseId, paymentType, emiCount
// router.post('/payments/confirm-payment', pc.confirmPayment); // expects: paymentProgressId, amountPaid, gatewayPaymentId
// router.get('/payments/status/:paymentProgressId', pc.getPaymentStatus);

module.exports = router;
