const EnrolledCourse = require('../models/EnrolledCourse');
const { v4: uuidv4 } = require('uuid');
const Enquiry = require('../models/enquiry');


exports.createEnrollment = async (req, res) => {
  try {
    const { studentId, enrollmentid, courseID, paymentId, paymentStatus } = req.body;

    const newEnrollment = new EnrolledCourse({
      studentId,
      enrollmentid,
      courseID,
      paymentId,
      paymentStatus
    });

    const savedEnrollment = await newEnrollment.save();
    res.status(201).json(savedEnrollment);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};