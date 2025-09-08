const mongoose = require('mongoose');                         // <-- add this
const { Types, isValidObjectId } = mongoose;
const bcrypt = require('bcryptjs');
const Instructor = require('../models/instructor');
const OTP = require('../models/otp');
const nodemailer = require('nodemailer');
require("dotenv").config();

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
    const { name, email, password, mobile,  courses = [], profilePic = '' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
    }

    const existingUser = await Instructor.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Instructor already exists' });
    }

    // keep only valid ObjectId strings; Mongoose is fine with strings
    const courseIds = (Array.isArray(courses) ? courses : [])
      .filter((id) => isValidObjectId(id));

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = new Instructor({
      name,
      email,
      password: hashedPassword,
      mobile,
      profilePic,
      isVerified: true,
      courses: courseIds, // array of ObjectId strings is OK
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

// ✅ Instructor Login (no JWT)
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
      return res.status(403).json({ success: false, message: 'Your account is not verified by admin yet' });
    }

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        isVerified: user.isVerified
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const updateInstructorByAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid instructor id' });
    }

    const {
      name,
      email,
      password,
      profilePic,
      courses,     // array of ids OR objects
      expertise,   // array of {id, name} (from your modal) - optional
      isVerified,  // optional boolean
    } = req.body;

    // Prevent duplicate emails if email is changing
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

    // Handle password update (optional)
    if (typeof password === 'string' && password.length > 0) {
      if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
      }
      updates.password = await bcrypt.hash(password, 12);
    }

    // Normalize courses (accepts courses:[id] OR expertise:[{id,name}])
    if (Array.isArray(courses) || Array.isArray(expertise)) {
      let candidate = [];
      if (Array.isArray(courses)) {
        candidate = courses.map(c => (typeof c === 'object' ? c?.id : c)).filter(Boolean);
      } else if (Array.isArray(expertise)) {
        candidate = expertise.map(c => c?.id || c).filter(Boolean);
      }
      const courseIds = candidate.filter((cid) => isValidObjectId(cid));
      updates.courses = courseIds; // allow empty [] to clear courses
    }

    const updated = await Instructor
      .findByIdAndUpdate(id, updates, { new: true, runValidators: true })
      .select('-password -__v')
      .populate('courses', 'name category'); // adjust fields as per your Course schema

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

    await sendEmail(user.email, 'Password Changed', `<p>Your password has been successfully updated.</p>`);

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ✅ Get Instructor Profile (no JWT, just by query param or email)
const getCurrentInstructor = async (req, res) => {
  try {
    const { email } = req.query; // 🔹 Example: /api/instructors/me?email=test@mail.com

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required in query' });
    }

    const user = await Instructor.findOne({ email }).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'Instructor not found' });
    }

    res.json({ success: true, data: user });
  } catch (error) {
    console.error('Get instructor error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  };

}
// ✅ Get All Instructors
// GET /api/instructors?search=&sort=-createdAt&withCourses=false
const getAllInstructors = async (req, res) => {
  try {
    const { search = "", sort = "-createdAt", withCourses = "false" } = req.query;

    const q = {};
    if (search) {
      const rx = new RegExp(search, "i");
      q.$or = [{ name: rx }, { email: rx }];
    }

    let query = Instructor.find(q)
      .select("-password -__v")   // hide sensitive/internal
      .sort(sort);

    if (withCourses === "true") {
      // Ensure your schema uses ref: 'Course' (or adjust the string below)
      query = query.populate("courses", "name category");
    }

    const instructors = await query.lean(); // faster plain objects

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


// ✅ Exports
module.exports = {
  addInstructorByAdmin,
  login,
  updateInstructorByAdmin,
  deleteInstructorByAdmin,
  forgotPassword,
  resetPassword,
  getCurrentInstructor,
  getAllInstructors
};
    