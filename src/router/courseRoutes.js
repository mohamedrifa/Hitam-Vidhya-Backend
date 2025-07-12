const express = require('express');
const router = express.Router();
const courseController = require('../controllers/courseController');
const { authenticate } = require('../middlewares/authMiddleware');

router.post('/', authenticate, courseController.createCourse);
router.get('/',courseController.getCourses);
router.get('/:id',courseController.getCourseById);
router.put('/:id', authenticate, courseController.updateCourse);
router.delete('/:id', authenticate, courseController.deleteCourse);

module.exports = router;