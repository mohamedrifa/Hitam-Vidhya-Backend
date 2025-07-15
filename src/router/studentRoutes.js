const express = require('express');
const { saveStudent } = require('../controllers/studentController');
const router = express.Router();

router.post('/', saveStudent);
module.exports = router;
