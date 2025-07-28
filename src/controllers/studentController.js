
// controllers/studentController.js
const Student = require('../models/students');
const Enquiry = require('../models/enquiry');

const Admin = require('../models/admin');

const EnrolledCourse = require('../models/enrolledCourse');
// Save enrollment after successful payment
exports.saveStudentEnrollment = async (req, res) => {
  try {
    const { email, paymentId, courseId } = req.body;

    const student = await Student.findOne({ email });
    if (!student) return res.status(404).json({ error: 'Invalid student' });

    const alreadyEnrolled = await EnrolledCourse.findOne({ studentId: student._id, courseId });
    if (alreadyEnrolled) {
      return res.status(400).json({ error: 'Already enrolled in this course' });
    }

    const enrolledCourse = new EnrolledCourse({
      studentId: student._id,
      courseId,
      paymentId,
      paymentStatus: 'paid',
    });

    await enrolledCourse.save();
    await Enquiry.findOneAndUpdate({ email }, { status: 'enrolled' });

    // Also update Student document (optional)
    student.enrolmentId.push(enrolledCourse._id);
    await student.save();

    res.status(201).json({ message: 'Enrollment successful', enrolledCourse });
  } catch (err) {
    console.error('Enrollment error:', err);
    res.status(500).json({ error: 'Enrollment failed' });
  }
};

exports.updateStudentProfile = async (req, res) => {
  try {
    const userEmail = req.user.email;
    const user = await Admin.findOne({ email: userEmail });

    if (!user) return res.status(404).json({ error: 'User not found' });

    // Fields allowed to update
    const allowed = [
      'name', 'mobile', 'alternateMobile', 'dob', 'profilePicture',
      'address', 'parentDetails', 'educationDetails',
      'linkedinProfile', 'twitterProfile', 'instagramProfile'
    ];

    // Update admin fields
    allowed.forEach(field => {
      if (req.body[field] !== undefined) user[field] = req.body[field];
    });

    await user.save();

    // Prepare student update object
    const studentUpdate = {};
    allowed.forEach(field => {
      if (req.body[field] !== undefined) studentUpdate[field] = req.body[field];
    });

    // Update corresponding student
    await Student.findOneAndUpdate(
      { email: userEmail },
      { $set: studentUpdate },
      { new: true }
    );

    res.json({ message: 'Profile updated successfully', user });

  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
};


exports.getEnrolledUsers = async (req, res) => {
  try {
    const enrolledUsers = await Student.find().lean();
    res.json(enrolledUsers);
  } catch (err) {
    console.error('Error fetching enrolled users:', err);
    res.status(500).json({ error: 'Failed to fetch enrolled users' });
  }
};

exports.checkEmail = async (req, res) => {

  
  try {
    const { email } = req.body;
    
    const student = await Student.findOne({ email });
    console.log(student) 
    if (!student) return res.status(401).json({ message: 'Not registered' });
    return res.status(200).json({ message: 'Verified' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
};


exports.getEnrolledCoursesByStudent = async (req, res) => {
  try {
    const studentId = req.user._id || req.user.id; // assuming auth middleware sets req.user

    const enrolledCourses = await EnrolledCourse.find({ studentId })
      .populate({
        path: 'courseId',
        select: 'name duration fees course_level category description' // customize as needed
      });

    res.status(200).json({
      success: true,
      count: enrolledCourses.length,
      data: enrolledCourses.map(enrollment => enrollment.courseId),
    });
  } catch (error) {
    console.error('Error fetching enrolled courses:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};