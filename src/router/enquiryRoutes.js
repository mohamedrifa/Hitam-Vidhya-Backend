const express = require('express');
const router = express.Router();
const enquiryController = require('../controllers/enquiryController');
const { authenticate} = require('../middlewares/authMiddleware');

router.post('/', authenticate,enquiryController.createEnquiry);
router.get('/', authenticate, enquiryController.getEnquiries);
router.put('/:id', authenticate, enquiryController.updateEnquiryStatus);
router.delete('/:id', authenticate, enquiryController.deleteEnquiry);
router.get('/stats', authenticate, enquiryController.getEnquiryStats);

module.exports = router;