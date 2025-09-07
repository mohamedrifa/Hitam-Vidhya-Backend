const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Instructor = require("../models/instructor");
const OTP = require("../models/otp");
const nodemailer = require("nodemailer");
require("dotenv").config();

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

// ✅ Admin: Add Instructor
const addInstructorByAdmin = async (req, res) => {
  try {
    const { name, email, password, bio, profilePic } = req.body;

    const existingUser = await Instructor.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: "Instructor already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = new Instructor({
      name,
      email,
      password: hashedPassword,
      bio,
      profilePic,
      isVerified: true, // ✅ directly verified by admin
    });

    await user.save();

    res.status(201).json({
      success: true,
      message: "Instructor added successfully",
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Add instructor error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ✅ Instructor Login (with JWT)
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await Instructor.findOne({ email });
    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    if (!user.isVerified) {
      return res.status(403).json({ success: false, message: "Your account is not verified by admin yet" });
    }

    // ✅ Create JWT
    const token = jwt.sign(
      { id: user._id, email: user.email, role: "instructor" },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      success: true,
      message: "Login successful",
      token, // return JWT token
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        isVerified: user.isVerified,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ success: false, message: "Server error" });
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

    await sendEmail(user.email, "Password Changed", `<p>Your password has been successfully updated.</p>`);

    res.json({ success: true, message: "Password updated successfully" });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ✅ Get Instructor Profile (protected by JWT)
const getCurrentInstructor = async (req, res) => {
  try {
    const user = await Instructor.findById(req.instructor.id).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "Instructor not found" });
    }

    res.json({ success: true, data: user });
  } catch (error) {
    console.error("Get instructor error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ✅ Get All Instructors (protected)
const getAllInstructors = async (req, res) => {
  try {
    const instructors = await Instructor.find().select("-password");
    res.json({
      success: true,
      count: instructors.length,
      data: instructors,
    });
  } catch (error) {
    console.error("Get all instructors error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ✅ Exports
module.exports = {
  addInstructorByAdmin,
  login,
  forgotPassword,
  resetPassword,
  getCurrentInstructor,
  getAllInstructors,
};
