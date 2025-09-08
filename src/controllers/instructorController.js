const mongoose = require('mongoose');
const { isValidObjectId } = mongoose;
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
require('dotenv').config();

// Models
const Instructor = require('../models/instructor');
const OTP = require('../models/otp');
const Student = require('../models/student');
const EnrolledCourse = require('../models/enrolledCourse');
const Course = require('../models/course');
const StudentProgress = require('../models/studentProgress');

// Email transporter
const transporter = nodemailer.createTransport({
  host: 'smtp.hitamvidhya.com',
  port: 465,
  secure: true,
  auth: {
    user: process.env.SERVERBYT_EMAIL_USER,
    pass: process.env.SERVERBYT_EMAIL_PASSWORD,
  },
});

// Helper: send email
const sendEmail = async (emailto, subject, html) => {
  try {
    await transporter.sendMail({
      from: `"Hitam Vidhya" <${process.env.NOREPLY_EMAIL || 'noreply@hitamvidhya.com'}>`,
      to: emailto,
      subject,
      html,
    });
    return true;
  } catch (error) {
    console.error('Email sending failed:', error);
    return false;
  }
};

// ✅ Admin: Add Instructor
const addInstructorByAdmin = async (req, res) => {
  try {
    const { name, email, password, mobile, courses = [], profilePic = '' } = req.body;

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ success: false, message: 'Name, email, and password are required' });
    }

    const existingUser = await Instructor.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Instructor already exists' });
    }

    const courseIds = (Array.isArray(courses) ? courses : []).filter((id) => isValidObjectId(id));
    const hashedPassword = await bcrypt.hash(password, 12);

    const user = new Instructor({
      name,
      email,
      password: hashedPassword,
      mobile,
      profilePic,
      isVerified: true,
      courses: courseIds,
    });

    await user.save();

    return res.status(201).json({
      success: true,
      message: 'Instructor added successfully',
      data: { id: user._id, name: user.name, email: user.email },
    });
  } catch (error) {
    console.error('Add instructor error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Instructor Login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await Instructor.findOne({ email });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (!user.isVerified) {
      return res
        .status(403)
        .json({ success: false, message: 'Your account is not verified by admin yet' });
    }

    const token = jwt.sign(
      { id: user._id, email: user.email, role: 'instructor' },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        isVerified: user.isVerified,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Update Instructor (Admin only)
const updateInstructorByAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid instructor id' });
    }

    const { name, email, password, profilePic, courses, expertise, isVerified } = req.body;

    if (email) {
      const exists = await Instructor.findOne({ email, _id: { $ne: id } });
      if (exists) {
        return res.status(409).json({ success: false, message: 'Email already in use' });
      }
    }

    const updates = {};
    if (typeof name === 'string') updates.name = name;
    if (typeof email === 'string') updates.email = email;
    if (typeof profilePic === 'string') updates.profilePic = profilePic;
    if (typeof isVerified === 'boolean') updates.isVerified = isVerified;

    if (typeof password === 'string' && password.length > 0) {
      if (password.length < 6) {
        return res
          .status(400)
          .json({ success: false, message: 'Password must be at least 6 characters' });
      }
      updates.password = await bcrypt.hash(password, 12);
    }

    if (Array.isArray(courses) || Array.isArray(expertise)) {
      let candidate = [];
      if (Array.isArray(courses)) {
        candidate = courses.map((c) => (typeof c === 'object' ? c?.id : c)).filter(Boolean);
      } else if (Array.isArray(expertise)) {
        candidate = expertise.map((c) => c?.id || c).filter(Boolean);
      }
      updates.courses = candidate.filter((cid) => isValidObjectId(cid));
    }

    const updated = await Instructor.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    })
      .select('-password -__v')
      .populate('courses', 'name category');

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Instructor not found' });
    }

    return res.json({
      success: true,
      message: 'Instructor updated successfully',
      data: updated,
    });
  } catch (error) {
    console.error('Update instructor error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Delete Instructor (Admin only)
const deleteInstructorByAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid instructor id' });
    }

    const deleted = await Instructor.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Instructor not found' });
    }

    return res.json({
      success: true,
      message: 'Instructor deleted successfully',
      data: { id: deleted._id, email: deleted.email, name: deleted.name },
    });
  } catch (error) {
    console.error('Delete instructor error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Forgot Password
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await Instructor.findOne({ email });

    if (!user) {
      return res.status(404).json({ success: false, message: 'Instructor not found' });
    }

    await OTP.deleteMany({ email });

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const otpRecord = new OTP({ email, otp, expiresAt });
    await otpRecord.save();

    const emailSent = await sendEmail(
      email,
      'Password Reset OTP',
      `<p>Your OTP is: <strong>${otp}</strong>. It will expire in 10 minutes.</p>`
    );

    if (!emailSent) {
      return res.status(500).json({ success: false, message: 'Failed to send OTP' });
    }

    res.json({ success: true, message: 'OTP sent to your email' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Reset Password
const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    const user = await Instructor.findOne({ email });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Instructor not found' });
    }

    const otpRecord = await OTP.findOne({ email, otp, expiresAt: { $gt: new Date() } });
    if (!otpRecord) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP' });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    await OTP.deleteOne({ _id: otpRecord._id });

    await sendEmail(
      user.email,
      'Password Changed',
      `<p>Your password has been successfully updated.</p>`
    );

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Get Instructor Profile
const getCurrentInstructor = async (req, res) => {
  try {
    const user = await Instructor.findById(req.instructor.id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'Instructor not found' });
    }

    res.json({ success: true, data: user });
  } catch (error) {
    console.error('Get instructor error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Get All Instructors
const getAllInstructors = async (req, res) => {
  try {
    const { search = '', sort = '-createdAt', withCourses = 'false' } = req.query;

    const q = {};
    if (search) {
      const rx = new RegExp(search, 'i');
      q.$or = [{ name: rx }, { email: rx }];
    }

    let query = Instructor.find(q).select('-password -__v').sort(sort);

    if (withCourses === 'true') {
      query = query.populate('courses', 'name category');
    }

    const instructors = await query.lean();

    return res.json({
      success: true,
      count: instructors.length,
      data: instructors,
    });
  } catch (error) {
    console.error('Get all instructors error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Get Students by CourseId (Instructor only)
const getStudentsByCourseId = async (req, res) => {
  try {
    const { courseId } = req.params;

    if (!isValidObjectId(courseId)) {
      return res.status(400).json({ success: false, message: 'Invalid courseId' });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    // Restrict to instructor’s own course
    if (req.instructor && course.instructorId?.toString() !== req.instructor._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this course' });
    }

    const enrollments = await EnrolledCourse.find({ courseId })
      .populate('studentId', 'name email mobile profilePicture')
      .select('studentId paymentId paymentStatus createdAt');

    if (!enrollments.length) {
      return res.json({ success: true, message: 'No students enrolled yet', students: [] });
    }

    const students = enrollments.map((enroll) => ({
      _id: enroll.studentId._id,
      name: enroll.studentId.name,
      email: enroll.studentId.email,
      mobile: enroll.studentId.mobile,
      profilePicture: enroll.studentId.profilePicture,
      paymentId: enroll.paymentId,
      paymentStatus: enroll.paymentStatus,
      enrolledOn: enroll.createdAt,
    }));

    return res.json({
      success: true,
      course: { _id: course._id, title: course.title },
      count: students.length,
      students,
    });
  } catch (error) {
    console.error('Get students by courseId error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Update Student Progress (Instructor only)
const updateStudentProgress = async (req, res) => {
  try {
    const instructorId = req.instructor.id; // from JWT
    const { studentId, courseId, increment } = req.body;

    if (!studentId || !courseId || increment == null) {
      return res.status(400).json({ success: false, message: 'studentId, courseId and increment are required' });
    }

    if (increment <= 0) {
      return res.status(400).json({ success: false, message: 'Increment must be greater than 0' });
    }

    // Find enrollment
    const enrolled = await EnrolledCourse.findOne({ studentId, courseId }).populate("courseId", "instructorId");
    if (!enrolled) {
      return res.status(404).json({ success: false, message: 'Student is not enrolled in this course' });
    }

    // Ensure the instructor owns this course
    if (String(enrolled.courseId.instructorId) !== String(instructorId)) {
      return res.status(403).json({ success: false, message: 'You are not the instructor for this course' });
    }

    // Get or create progress doc
    let progressDoc = await StudentProgress.findOne({ enrolledId: enrolled._id });
    let newProgress;

    if (!progressDoc) {
      newProgress = Math.min(increment, 100);
      progressDoc = new StudentProgress({
        enrolledId: enrolled._id,
        progress: newProgress,
      });
    } else {
      newProgress = Math.min(progressDoc.progress + increment, 100);
      progressDoc.progress = newProgress;
      progressDoc.updatedAt = new Date();
    }

    await progressDoc.save();

    res.json({
      success: true,
      message: 'Progress updated successfully',
      data: {
        studentId,
        courseId,
        progress: progressDoc.progress,
        updatedAt: progressDoc.updatedAt,
      },
    });
  } catch (error) {
    console.error('Update progress error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Get Student Progress
const getStudentProgress = async (req, res) => {
  try {
    const { studentId, courseId } = req.query;

    if (!studentId || !courseId) {
      return res.status(400).json({ success: false, message: 'studentId and courseId are required' });
    }

    const enrolled = await EnrolledCourse.findOne({ studentId, courseId });
    if (!enrolled) {
      return res.status(404).json({ success: false, message: 'Enrollment not found' });
    }

    const progressDoc = await StudentProgress.findOne({ enrolledId: enrolled._id });

    if (!progressDoc) {
      return res.json({ success: true, progress: 0, message: 'No progress yet' });
    }

    res.json({
      success: true,
      progress: progressDoc.progress,
      updatedAt: progressDoc.updatedAt,
    });
  } catch (error) {
    console.error('Get progress error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Exports
module.exports = {
  addInstructorByAdmin,
  login,
  updateInstructorByAdmin,
  deleteInstructorByAdmin,
  forgotPassword,
  resetPassword,
  getCurrentInstructor,
  getAllInstructors,
  getStudentsByCourseId,
  updateStudentProgress,
  getStudentProgress,
};
