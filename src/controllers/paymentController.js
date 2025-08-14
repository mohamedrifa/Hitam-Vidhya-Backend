// controllers/payments.js
const razorpay = require('../config/razorpay');

exports.createOrder = async (req, res) => {
  try {
    let { amount, email, courseID } = req.body;

    // Safety checks
    if (!amount || isNaN(amount)) {
      return res.status(400).json({ error: 'Invalid amount' });
    }
    amount = Math.round(Number(amount)); // ensure integer rupees

    const options = {
      amount: amount * 100,     // paise
      currency: 'INR',
      receipt: `receipt_${Date.now()}`,
      notes: {
        email: email || '',
        courseID: courseID || '',
      },
    };

    const order = await razorpay.orders.create(options);

    // Return only what you need on the client
    return res.status(200).json({
      id: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (err) {
    console.error('Razorpay error:', err);
    return res.status(500).json({ error: 'Payment order creation failed' });
  }
};
