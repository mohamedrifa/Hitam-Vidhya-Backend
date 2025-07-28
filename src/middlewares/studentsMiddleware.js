const jwt = require('jsonwebtoken');
const Student = require('../models/students');

const authenticateStudent = async (req, res, next) => {
  try {
    // Get token from Authorization header
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'AUTH_REQUIRED'
      });
    }

    // Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Find student and ensure verified
    const student = await Student.findOne({
      _id: decoded.studentId, // Use `id` as set during token signing
      isVerified: true
    });

    if (!student) {
      return res.status(401).json({
        success: false,
        message: 'Student not found or not verified',
        code: 'STUDENT_NOT_FOUND'
      });
    }

    // Attach student info to request object
    req.student = student;
    req.token = token;
    next();
  } catch (error) {
    console.error('Authentication error:', error);

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Session expired, please login again',
        code: 'TOKEN_EXPIRED'
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token',
        code: 'INVALID_TOKEN'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Authentication failed',
      code: 'AUTH_FAILED'
    });
  }
};

module.exports = { authenticateStudent };
