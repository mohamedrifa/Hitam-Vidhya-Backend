const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Instructor = require('../models/instructor');
const OTP = require('../models/otp');
require("dotenv").config();

// Email configuration
const transporter = nodemailer.createTransport({
  host: 'smtp.hitamvidhya.com',
  port: 465,
  secure: true,
  auth: {
    user: process.env.SERVERBYT_EMAIL_USER,
    pass: process.env.SERVERBYT_EMAIL_PASSWORD,
  },
});

// Helper functions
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

const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Register with OTP
const register = async (req, res) => {
  try {
    const { name, email, password, bio, profilePic } = req.body;

    // Check if instructor exists
    const existingUser = await Instructor.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Instructor already exists',
        code: 'USER_EXISTS'
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create instructor (not verified yet)
    const user = new Instructor({
      name,
      email,
      password: hashedPassword,
      bio,
      profilePic,
      isVerified: false
    });

    await user.save();

    // Generate OTP
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store OTP
    const otpRecord = new OTP({
      email,
      otp,
      expiresAt
    });

    await otpRecord.save();

    // Send OTP email
    const emailSent = await sendEmail(
      email,
      `Verification code for Instructor Access`,
      `
        <h1>Your Verification OTP</h1>
        <h1>Email Verification for ${email}</h1>
        <p>Your OTP code is: <strong>${otp}</strong></p>
        <p>This code will expire in 10 minutes.</p>
      `
    );

    if (!emailSent) {
      return res.status(500).json({
        success: false,
        message: 'Failed to send OTP email',
        code: 'EMAIL_FAILED'
      });
    }

    res.status(201).json({
      success: true,
      message: 'Instructor registered. Please check your email for OTP.',
      data: {
        id: user._id,
        email: user.email
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      code: 'SERVER_ERROR'
    });
  }
};

// Verify OTP
const verifyOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Email and OTP are required',
        code: 'EMAIL_OTP_REQUIRED'
      });
    }

    // Find instructor
    const user = await Instructor.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Instructor not found',
        code: 'USER_NOT_FOUND'
      });
    }

    // Check if already verified
    if (user.isVerified) {
      return res.status(400).json({
        success: false,
        message: 'Email is already verified',
        code: 'ALREADY_VERIFIED'
      });
    }

    // Find valid OTP
    const otpRecord = await OTP.findOne({
      email,
      otp,
      expiresAt: { $gt: new Date() }
    });

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP',
        code: 'INVALID_OTP'
      });
    }

    // Mark instructor as verified
    user.isVerified = true;
    await user.save();

    // Delete the OTP record (though TTL will handle it)
    await OTP.deleteOne({ _id: otpRecord._id });

    // Generate auth token
    const authToken = jwt.sign(
      { userId: user._id, role: 'instructor' },
      process.env.JWT_SECRET,
    );

    res.json({
      success: true,
      message: 'Email verified successfully',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          isVerified: user.isVerified
        },
        token: authToken
      }
    });
  } catch (error) {
    console.error('OTP verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      code: 'SERVER_ERROR'
    });
  }
};

// Resend OTP
const resendOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required',
        code: 'EMAIL_REQUIRED'
      });
    }

    // Find instructor
    const user = await Instructor.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Instructor not found',
        code: 'USER_NOT_FOUND'
      });
    }

    // Check if already verified
    if (user.isVerified) {
      return res.status(400).json({
        success: false,
        message: 'Email is already verified',
        code: 'ALREADY_VERIFIED'
      });
    }

    await OTP.deleteMany({ email });

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const otpRecord = new OTP({
      email,
      otp,
      expiresAt
    });

    await otpRecord.save();

    const emailSent = await sendEmail(
      email,
      `Verification code for Instructor Access`,
      `<h1>Your Verification OTP</h1>
        <h1>Email Verification for ${email}</h1>
        <p>Your OTP code is: <strong>${otp}</strong></p>
        <p>This code will expire in 10 minutes.</p>
        <p>`
    );

    if (!emailSent) {
      return res.status(500).json({
        success: false,
        message: 'Failed to send OTP email',
        code: 'EMAIL_FAILED'
      });
    }

    res.json({
      success: true,
      message: 'New OTP sent successfully'
    });
  } catch (error) {
    console.error('Resend OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      code: 'SERVER_ERROR'
    });
  }
};

// Login (updated to use OTP verification)
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
        code: 'CREDENTIALS_REQUIRED'
      });
    }

    // Find instructor
    const user = await Instructor.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS'
      });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS'
      });
    }

    // Check if email is verified
    if (!user.isVerified) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email first',
        code: 'EMAIL_NOT_VERIFIED'
      });
    }

    // Generate auth token
    const token = jwt.sign(
      { userId: user._id, role: 'instructor' },
      process.env.JWT_SECRET,
    );

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          isVerified: user.isVerified
        },
        token
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      code: 'SERVER_ERROR'
    });
  }
};

// Forgot Password with OTP
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required',
        code: 'EMAIL_REQUIRED'
      });
    }

    // Find instructor
    const user = await Instructor.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Instructor not found',
        code: 'USER_NOT_FOUND'
      });
    }

    // Delete any existing OTPs for this email
    await OTP.deleteMany({ email });

    // Generate OTP
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store OTP
    const otpRecord = new OTP({
      email,
      otp,
      expiresAt
    });

    await otpRecord.save();

    // Send OTP email
    const emailSent = await sendEmail(
      email,
      'Password Reset OTP',
      `
        <h1>Password Reset</h1>
        <p>Your OTP code is: <strong>${otp}</strong></p>
        <p>This code will expire in 10 minutes.</p>
      `
    );

    if (!emailSent) {
      return res.status(500).json({
        success: false,
        message: 'Failed to send OTP email',
        code: 'EMAIL_FAILED'
      });
    }

    res.json({
      success: true,
      message: 'Password reset OTP sent to your email'
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      code: 'SERVER_ERROR'
    });
  }
};

// Reset Password with OTP Verification
const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Email, OTP and new password are required',
        code: 'ALL_FIELDS_REQUIRED'
      });
    }

    // Find instructor
    const user = await Instructor.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Instructor not found',
        code: 'USER_NOT_FOUND'
      });
    }

    // Find valid OTP
    const otpRecord = await OTP.findOne({
      email,
      otp,
      expiresAt: { $gt: new Date() }
    });

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP',
        code: 'INVALID_OTP'
      });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Update password
    user.password = hashedPassword;
    await user.save();

    // Delete the OTP record
    await OTP.deleteOne({ _id: otpRecord._id });

    // Send confirmation email
    await sendEmail(
      user.email,
      'Password Changed',
      `<p>Your password has been successfully changed.</p>`
    );

    res.json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      code: 'SERVER_ERROR'
    });
  }
};

// Get current instructor
const getCurrentInstructor = async (req, res) => {
  try {
    const { userId } = req.instructor; // from JWT middleware

    const user = await Instructor.findById(userId).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Instructor not found',
        code: 'USER_NOT_FOUND'
      });
    }

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error('Get instructor error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      code: 'SERVER_ERROR'
    });
  }
};

module.exports = {
  register,
  verifyOTP,
  resendOTP,
  login,
  forgotPassword,
  resetPassword,
  getCurrentInstructor,
};