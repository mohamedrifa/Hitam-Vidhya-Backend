// controllers/studentController.js
const mongoose = require('mongoose');
const crypto = require('crypto');
const ImageKit = require('imagekit');

const Student = require('../models/student');
const Enquiry = require('../models/enquiry');
const EnrolledCourse = require('../models/enrolledCourse');
const Course = require('../models/course');

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
});

// -------------------- ENROLLMENT --------------------
exports.saveStudentEnrollment = async (req, res) => {
  try {
    const {
      email,
      paymentId,
      courseId: courseIdBody,
      courseID,           // alias support
      status,             // optional ("success" | "pending" | "failed")
      paymentType,        // "fully paid" | "EMI"
      amountPaid          // numeric
    } = req.body;

    const courseId = courseIdBody || courseID;

    // 1) Validate required fields
    if (!email || !paymentId || !courseId || !amountPaid) {
      return res.status(400).json({ error: 'email, paymentId, courseId, and amountPaid are required' });
    }

    // 2) Validate ObjectId
    if (!mongoose.isValidObjectId(courseId)) {
      return res.status(400).json({ error: 'Invalid courseId' });
    }

    // 3) Ensure student exists
    const student = await Student.findOne({ email });
    if (!student) return res.status(404).json({ error: 'Invalid student' });

    // 4) Ensure course exists
    const courseExists = await Course.exists({ _id: courseId });
    if (!courseExists) return res.status(404).json({ error: 'Course not found' });

    // 5) Prevent duplicates
    const alreadyEnrolled = await EnrolledCourse.findOne({ studentId: student._id, courseId });
    if (alreadyEnrolled) return res.status(400).json({ error: 'Already enrolled in this course' });

    const paymentUsed = await EnrolledCourse.findOne({ paymentId });
    if (paymentUsed) return res.status(400).json({ error: 'Payment already used' });

    // 6) Create enrollment
    const enrolledCourse = new EnrolledCourse({
      studentId: student._id,
      courseId,
      paymentId,
      paymentStatus: status === 'failed' ? 'failed' : (status === 'pending' ? 'pending' : 'paid'),
      paymentType: paymentType || "fully paid",
      amountPaid: amountPaid
    });
    await enrolledCourse.save();

    // 7) Link enrollment to student
    student.courseEnrolled.push(enrolledCourse._id);
    await student.save();

    // 8) Optional: mark enquiry as enrolled
    Enquiry.findOneAndUpdate({ email }, { status: 'enrolled' })
      .catch(err => console.warn('Enquiry update failed:', err?.message || err));

    return res.status(201).json({ message: 'Enrollment successful', enrolledCourse });
  } catch (err) {
    console.error('Enrollment error:', err);
    return res.status(500).json({ error: 'Enrollment failed', message: err.message });
  }
};

// -------------------- PROFILE --------------------
exports.updateStudentProfile = async (req, res) => {
  try {
    const userEmail = req.student.email;
    const user = await Student.findOne({ email: userEmail });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const allowed = [
      'name','mobile','alternateMobile','dob','profilePicture',
      'address','parentDetails','educationDetails',
      'linkedinProfile','twitterProfile','instagramProfile',
    ];

    allowed.forEach((field) => {
      if (req.body[field] !== undefined) user[field] = req.body[field];
    });

    await user.save();

    const studentUpdate = {};
    allowed.forEach((f) => { if (req.body[f] !== undefined) studentUpdate[f] = req.body[f]; });
    await Student.findOneAndUpdate({ email: userEmail }, { $set: studentUpdate }, { new: true });

    return res.json({ message: 'Profile updated successfully', user });
  } catch (err) {
    console.error('Update profile error:', err);
    return res.status(500).json({ error: 'Failed to update profile.', details: err.message });
  }
};

// -------------------- FETCH USERS --------------------
exports.getEnrolledUsers = async (req, res) => {
  try {
    // Only fetch students who have at least one enrolled course
    const enrolledUsers = await Student.find({ courseEnrolled: { $exists: true, $not: { $size: 0 } } })
      .populate('courseEnrolled')
      .lean();

    return res.json(enrolledUsers);
  } catch (err) {
    console.error('Error fetching enrolled users:', err);
    return res.status(500).json({ error: 'Failed to fetch enrolled users' });
  }
};

// -------------------- EMAIL CHECK --------------------
exports.checkEmail = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const student = await Student.findOne({ email }).select('_id email isVerified');
    if (!student) return res.status(401).json({ message: 'Not registered' });
    return res.status(200).json({ message: 'Verified' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
};

// -------------------- FETCH COURSES --------------------
exports.getEnrolledCoursesByStudent = async (req, res) => {
  try {
    const rawId = req.student._id || req.student.id;
    const studentId = new mongoose.Types.ObjectId(rawId);

    const enrollments = await EnrolledCourse.find({ studentId }).select(
      '_id studentId courseId paymentId paymentStatus paymentType amountPaid'
    );

    if (enrollments.length === 0) {
      return res.status(200).json({ success: true, count: 0, data: [] });
    }

    const courseIds = enrollments.map((e) => e.courseId);
    const courses = await Course.find({ _id: { $in: courseIds } });

    const result = enrollments.map((enroll) => {
      const courseDetail = courses.find((c) => c._id.toString() === enroll.courseId.toString());
      return {
        _id: enroll._id,
        studentId: enroll.studentId,
        paymentId: enroll.paymentId,
        paymentStatus: enroll.paymentStatus,
        paymentType: enroll.paymentType,
        amountPaid: enroll.amountPaid,
        course: courseDetail || null,
      };
    });

    return res.status(200).json({ success: true, count: result.length, data: result });
  } catch (error) {
    console.error('Error fetching enrolled courses with course data:', error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: 'Server Error' });
    }
  }
};

// -------------------- PROFILE PICTURE --------------------
exports.updateProfilePicture = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image file provided' });

    const uploadedImage = await imagekit.upload({
      file: req.file.buffer.toString('base64'),
      fileName: `profile_${Date.now()}.jpg`,
      folder: '/hitam-vidhya-LMS/profiles',
    });

    const student = await Student.findByIdAndUpdate(
      req.student._id,
      { profilePicture: uploadedImage.url },
      { new: true }
    );

    if (!student) return res.status(404).json({ error: 'Student not found' });

    return res.json({
      message: 'Profile picture uploaded successfully',
      profilePicture: student.profilePicture,
    });
  } catch (err) {
    console.error('Error uploading profile picture:', err);
    return res.status(500).json({ error: 'Failed to upload and update profile picture' });
  }
};
