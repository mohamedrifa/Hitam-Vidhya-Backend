const Student = require('../models/students');
const Enquiry = require('../models/enquiry');
const generateEnrolmentId = require('../utils/enrolmentId');
const bcrypt = require('bcryptjs');

exports.saveStudent = async (req, res) => {
  try {
    const { enquiryId, data } = req.body;
    const enquiry = await Enquiry.findById(enquiryId);
    if (!enquiry) return res.status(404).json({ error: 'Enquiry not found' });

    const hashedPassword = await bcrypt.hash(data.password, 12);


    const student = new Student({
      ...data,
      password: hashedPassword, // ✅ fixed spelling
      courseID: enquiry.courseID,
      courseName: enquiry.courseName,
      enrolmentId: generateEnrolmentId(),
      paymentStatus: 'paid'
    });

    await student.save();
    await Enquiry.findByIdAndUpdate(enquiryId, { status: 'enrolled' });
    res.json(student);
  } catch (err) {
    console.error('Student save error:', err);
    res.status(500).json({ error: 'Failed to save student' });
  }
};
