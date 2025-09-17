const jwt = require('jsonwebtoken');
const Student = require('../models/Students');

const authenticateStudent = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'AUTH_REQUIRED',
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 🔧 Use `isVerified` here
    const student = await Student.findOne({
      _id: decoded.studentId,
      isVerified: true,
    });

    if (!student) {
      console.log('Student not found with ID:', decoded.studentId);
      return res.status(401).json({
        success: false,
        message: 'Student not found or not verified',
        code: 'STUDENT_NOT_FOUND',
      });
    }

    req.student = student;
    req.token = token;
    next();

  } catch (error) {
    console.error('Authentication error:', error.message);
    res.status(401).json({
      success: false,
      message: 'Invalid or expired token',
      code: 'AUTH_FAILED',
    });
  }
};

module.exports = { authenticateStudent };
