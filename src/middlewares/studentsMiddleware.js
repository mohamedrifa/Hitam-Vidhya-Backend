const jwt = require('jsonwebtoken');
const Student = require('../models/student');

const authenticateStudent = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'AUTH_REQUIRED'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    //console.log(" Decoded JWT:", decoded);

    // Find student and ensure verified
    const student = await Student.findOne({
      _id: decoded.id, // Use `id` as set during token signing
      verified: true
    });

    if (!student) {
      console.log(" Student not found with ID:", decoded.studentId);
      return res.status(401).json({
        success: false,
        message: 'Student not found',
        code: 'STUDENT_NOT_FOUND'
      });
    }

    //console.log(" Authenticated student:", student._id);
    req.student = student;
    req.token = token;
    next();

  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({
      success: false,
      message: 'Authentication failed',
      code: 'AUTH_FAILED'
    });
  }
};

module.exports = { authenticateStudent };
 