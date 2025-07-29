const express = require('express');
const router = express.Router();
const enquiryController = require('../controllers/enquiryController');
const { authenticate} = require('../middlewares/authMiddleware');
const { authenticateStudent } = require('../middlewares/studentsMiddleware');

router.post('/',enquiryController.createEnquiry);
router.get('/', authenticateStudent, enquiryController.getEnquiries);
router.put('/:id', authenticateStudent, enquiryController.updateEnquiryStatus);
router.delete('/:id', authenticateStudent, enquiryController.deleteEnquiry);
router.get('/stats', authenticateStudent, enquiryController.getEnquiryStats);

module.exports = router;