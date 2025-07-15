const express = require('express');
const { createOrder } = require('../controllers/paymentController');
const router = express.Router();

router.post('/', createOrder);
module.exports = router;
