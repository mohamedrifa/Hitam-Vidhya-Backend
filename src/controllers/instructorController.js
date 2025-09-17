// controllers/instructorController.js
const mongoose = require('mongoose');
const { isValidObjectId } = mongoose;
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const ImageKit = require('imagekit');
const nodemailer = require('nodemailer');
require('dotenv').config();

// Models
const Instructor = require('../models/instructor');
const OTP = require('../models/otp');
const Student = require('../models/Students');
const EnrolledCourse = require('../models/EnrolledCourse');
const Course = require('../models/course');
const StudentProgress = require('../models/StudentProgress');

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
});

// Email transporter
const transporter = nodemailer.createTransport({
  host: "smtp.hitamvidhya.com",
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
      from: `"Hitam Vidhya" <${process.env.NOREPLY_EMAIL || "noreply@hitamvidhya.com"}>`,
      to: emailto,
      subject,
      html,
    });
    return true;
  } catch (error) {
    console.error("Email sending failed:", error);
    return false;
  }
};

/* ================== INSTRUCTOR CRUD ================== */

// ✅ Admin: Add Instructor
const addInstructorByAdmin = async (req, res) => {
  try {
    const { name, email, password, mobile, courses = [], profilePic = '', bio = '' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
    }

    const existingUser = await Instructor.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: "Instructor already exists" });
    }

    const courseIds = (Array.isArray(courses) ? courses : []).filter((id) => isValidObjectId(id));
    const hashedPassword = await bcrypt.hash(password, 12);

    const user = new Instructor({
      name,
      email,
      password: hashedPassword,
      mobile,
      bio,
      profilePic,
      courses: courseIds,
    });

    await user.save();

    res.status(201).json({
      success: true,
      message: "Instructor added successfully",
      data: { id: user._id, name: user.name, email: user.email },
    });
  } catch (error) {
    console.error("Add instructor error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ✅ Instructor Login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await Instructor.findOne({ email });
    if (!user) return res.status(401).json({ success: false, message: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ success: false, message: "Invalid credentials" });

    const token = jwt.sign(
      { id: user._id, email: user.email, role: 'instructor' },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token,
      data: { id: user._id, name: user.name, email: user.email, isVerified: user.isVerified },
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
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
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

/* ================== AUTH: PASSWORD ================== */

const updatePassword = async (req, res) => {
  try {
    const instructorId = req.instructor?.id;
    if (!instructorId) return res.status(401).json({ success: false, message: 'Not authorized' });

    const { currentPassword, newPassword, confirmPassword } = req.body || {};
    if (!currentPassword || !newPassword || !confirmPassword)
      return res.status(400).json({ success: false, message: 'All fields are required' });
    if (newPassword !== confirmPassword)
      return res.status(400).json({ success: false, message: 'New passwords do not match' });
    if (newPassword.length < 8)
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters' });
    if (newPassword === currentPassword)
      return res.status(400).json({ success: false, message: 'New password must be different from current password' });

    const instructor = await Instructor.findById(instructorId).select('+password');
    if (!instructor) return res.status(404).json({ success: false, message: 'Instructor not found' });

    const isMatch = await bcrypt.compare(currentPassword, instructor.password);
    if (!isMatch) return res.status(400).json({ success: false, message: 'Current password is incorrect' });

    // hash new password and save
    const salt = await bcrypt.genSalt(10);
    instructor.password = await bcrypt.hash(newPassword, salt);
    await instructor.save();

    return res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    console.error('Update password error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Forgot Password
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await Instructor.findOne({ email });

    if (!user) {
      return res.status(404).json({ success: false, message: "Instructor not found" });
    }

    await OTP.deleteMany({ email });

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const otpRecord = new OTP({ email, otp, expiresAt });
    await otpRecord.save();

    const emailSent = await sendEmail(
      email,
      "Password Reset OTP",
      `<p>Your OTP is: <strong>${otp}</strong>. It will expire in 10 minutes.</p>`
    );

    if (!emailSent) {
      return res.status(500).json({ success: false, message: "Failed to send OTP" });
    }

    res.json({ success: true, message: "OTP sent to your email" });
  } catch (error) {
    console.error("Forgot password error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ✅ Reset Password
const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    const user = await Instructor.findOne({ email });
    if (!user) {
      return res.status(404).json({ success: false, message: "Instructor not found" });
    }

    const otpRecord = await OTP.findOne({ email, otp, expiresAt: { $gt: new Date() } });
    if (!otpRecord) {
      return res.status(400).json({ success: false, message: "Invalid or expired OTP" });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    await OTP.deleteOne({ _id: otpRecord._id });

    await sendEmail(
      user.email,
      'Password Changed',
      `<p>Your password has been successfully updated.</p>`
    );

    res.json({ success: true, message: "Password updated successfully" });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

/* ================== GETTERS ================== */

// ✅ Get Instructor Profile
const getCurrentInstructor = async (req, res) => {
  try {
    const instructor = await Instructor.findById(req.instructor.id)
      .select("-password")
      .populate("courses", "name"); // only bring back course name

    if (!instructor) {
      return res.status(404).json({ success: false, message: "Instructor not found" });
    }

    res.json({ success: true, data: instructor });
  } catch (error) {
    console.error("Get instructor error:", error);
    res.status(500).json({ success: false, message: "Server error" });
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
    console.error("Get all instructors error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

/* ================== STUDENT HELPERS ================== */


const getStudentsByCourseId = async (req, res) => {
  try {
    const { id } = req.params; // courseId

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid course id" });
    }

    const courseObjectId = new mongoose.Types.ObjectId(id);

    // Use model-derived collection names to avoid pluralization mismatches
    const enrolledCol = EnrolledCourse.collection.name;        // e.g. "enrolledcourses"
    const usersCol     = mongoose.model("Student").collection.name;       // "users"
    const coursesCol   = mongoose.model("Course").collection.name;     // "courses"
    const progressCol  = StudentProgress.collection.name;      // "studentprogresses"

    const rows = await EnrolledCourse.aggregate([
      { $match: { courseId: courseObjectId } },

      // student
      { $lookup: {
          from: usersCol,
          localField: "studentId",
          foreignField: "_id",
          as: "student"
      }},
      { $unwind: "$student" },

      // course
      { $lookup: {
          from: coursesCol,
          localField: "courseId",
          foreignField: "_id",
          as: "course"
      }},
      { $unwind: "$course" },

      // progress (by enrollment _id)
      { $lookup: {
          from: progressCol,
          localField: "_id",
          foreignField: "enrolledId",
          as: "progressDoc"
      }},
      { $unwind: { path: "$progressDoc", preserveNullAndEmptyArrays: true } },

      // shape the response
      { $project: {
          _id: 1,
          student: {
            _id: "$student._id",
            name: "$student.name",
            email: "$student.email",
            mobile: "$student.mobile",
          },
          course: {
            _id: "$course._id",
            name: "$course.name",
            category: "$course.category",
          },
          progress: { $ifNull: ["$progressDoc.progress", 0] },
          progressUpdatedAt: "$progressDoc.updatedAt",
        }
      }
    ]);

    return res.json({
      success: true,
      count: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("Get students by course error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ✅ Update Student Progress
const updateStudentProgress = async (req, res) => {
  try {
    const { enrolledId, progress } = req.body;
    console.log(req.body);
    if (!isValidObjectId(enrolledId)) {
      return res.status(400).json({ success: false, message: "Invalid enrollment id" });
    }
    if (typeof progress !== "number" || progress < 0 || progress > 100) {
      return res.status(400).json({ success: false, message: "Progress must be a number between 0 and 100" });
    }

    const enrollment = await EnrolledCourse.findById(enrolledId);
    if (!enrollment) {
      return res.status(404).json({ success: false, message: "Enrollment not found" });
    }

    const updated = await StudentProgress.findOneAndUpdate(
      { enrolledId },
      { progress, updatedAt: new Date() },
      { new: true, upsert: true, runValidators: true }
    );

    return res.json({
      success: true,
      message: "Student progress updated",
      data: updated,
    });
  } catch (error) {
    console.error("Update student progress error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const updateProfilePicture = async (req, res) => {
  try {
    const instructorId = req.instructor?.id; // set by your auth middleware
    if (!instructorId) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image file provided' });
    }

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(req.file.mimetype)) {
      return res.status(400).json({ success: false, message: 'Unsupported file type' });
    }

    // Upload to ImageKit
    const uploadedImage = await imagekit.upload({
      file: req.file.buffer, // Buffer is fine (base64 also works)
      fileName: `profile_${instructorId}_${Date.now()}.jpg`,
      folder: '/hitam-vidhya-Instructors/profiles',
    });

    // Update Instructor document
    const updated = await Instructor.findByIdAndUpdate(
      instructorId,
      { profilePic: uploadedImage.url },
      { new: true, select: '-password' }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Instructor not found' });
    }

    return res.json({
      success: true,
      message: 'Profile picture uploaded successfully',
      data: { profilePic: updated.profilePic },
    });
  } catch (err) {
    console.error('Error uploading profile picture:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to upload and update profile picture',
    });
  }
};

/* ================== EXPORTS ================== */
module.exports = {
  addInstructorByAdmin,
  login,
  updatePassword,
  forgotPassword,
  resetPassword,
  getCurrentInstructor,
  getAllInstructors,
  updateInstructorByAdmin,
  deleteInstructorByAdmin,
  getStudentsByCourseId,
  updateStudentProgress,
  updateProfilePicture
};
