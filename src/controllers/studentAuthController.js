// controllers/authController.js
const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Student = require('../models/student');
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
const sendEmail = async (mailTo,subject, html) => {
  try {
    await transporter.sendMail({
      from: `"Hitam Vidhya" <${process.env.NOREPLY_EMAIL || 'noreply@hitamvidhya.com'}>`,
      to: mailTo,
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


const register = async (req, res) => {
  try {
    const {
      name,
      gender,
      email,
      mobile,
      alternateMobile,
      dob,
      profilePicture,
      linkedinProfile,
      twitterProfile,
      instagramProfile,
      address,
      educationDetails,
      parentDetails,
      password
    } = req.body;


    // Check if student already exists
    const existingStudent = await Student.findOne({ email });
    if (existingStudent) {
      return res.status(400).json({
        success: false,
        message: 'Student already exists with this email',
        code: 'STUDENT_EXISTS'
      });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create new student
    const student = new Student({
      name,
      gender,
      email,
      mobile,
      alternateMobile,
      dob,
      profilePicture,
      linkedinProfile,
      twitterProfile,
      instagramProfile,
      address,
      educationDetails,
      parentDetails,
      password: hashedPassword
    });

    await student.save();

    // Generate and store OTP
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 mins expiry

    const otpRecord = new OTP({
      email,
      otp,
      expiresAt
    });

    await otpRecord.save();

    // Send OTP email
    const emailSent = await sendEmail(
      email,
      'Your Verification OTP',
      `
        <h1>Email Verification</h1>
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

    if (!emailSent) {
      return res.status(500).json({
        success: false,
        message: 'Failed to send OTP email',
        code: 'EMAIL_FAILED'
      });
    }
    
    res.status(201).json({ 
      success: true,
      message: 'Student registered. Please check your email for OTP.',
      data: {
        id: student._id,
        email: student.email
      }
    });

  } catch (error) {     
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during registration',
      code: 'SERVER_ERROR'
    });
  }
};


const updateStudentProfile = async (req, res) => {
  try {
    const student = req.student;

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found',
        code: 'NOT_FOUND'
      });
    }

    // ✅ Directly updatable top-level fields
    const updatableFields = [
      'name',
      'gender',
      'mobile',
      'alternateMobile',
      'dob',
      'profilePicture',
      'linkedinProfile',
      'twitterProfile',
      'instagramProfile',
      'address',
      'parentDetails'
    ];

    // ✅ Apply flat field updates
    updatableFields.forEach(field => {
      if (req.body[field] !== undefined) {
        student[field] = req.body[field];
      }
    });

    // ✅ Safely update educationDetails subfields
    const ed = req.body.educationDetails;

    if (ed?.tenth) {
      student.educationDetails.tenth = {
        ...student.educationDetails.tenth,
        ...ed.tenth
      };
    }

    if (ed?.twelfth) {
      student.educationDetails.twelfth = {
        ...student.educationDetails.twelfth,
        ...ed.twelfth
      };
    }

    if (ed?.bachelors) {
      student.educationDetails.bachelors = {
        ...student.educationDetails.bachelors,
        ...ed.bachelors
      };
    }

    await student.save();

    res.status(200).json({
      success: true,
      message: 'Student profile updated successfully',
      data: {
        id: student._id,
        email: student.email
      }
    });

  } catch (error) {
    console.error('🔥 Update error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during update',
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
    
    // Find user
    const user = await Student.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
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
    
    // Mark user as verified
    user.isVerified = true;
    await user.save();
    
    // Delete the OTP record (though TTL will handle it)
    await OTP.deleteOne({ _id: otpRecord._id });
    
    // Generate auth token
    const authToken = jwt.sign(
      { studentId: user._id },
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
    
    // Find user
    const students = await Student.findOne({ email });
    if (!students) {
      return res.status(404).json({
        success: false,
        message: 'Student not found',
        code: 'Student_NOT_FOUND'
      });
    }
    
    // Check if already verified
    if (students.isVerified) {
      return res.status(400).json({
        success: false,
        message: 'Email is already verified',
        code: 'ALREADY_VERIFIED'
      });
    }
    
    // Delete any existing OTPs for this email
    await OTP.deleteMany({ email });
    
    // Generate new OTP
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
      'Your New Verification OTP',
      `
        <h1>Email Verification</h1>
        <p>Your new OTP code is: <strong>${otp}</strong></p>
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
    
    // Find student
    const students = await Student.findOne({ email });
    if (!students) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS'
      });
    }
    
    // Check password
    const isMatch = await bcrypt.compare(password, students.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS'
      });
    }
    
    // ✅ Check if email is verified using correct field
    if (!students.isVerified) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email first',
        code: 'EMAIL_NOT_VERIFIED'
      });
    }
    
    // Generate auth token
    const token = jwt.sign(
      { studentId: students._id },
      process.env.JWT_SECRET,
    
    );
    
    res.json({ 
      success: true,
      message: 'Login successful',
      data: {
        students: {
          id: students._id,
          name: students.name,
          email: students.email,
          verified: students.isVerified // 🟢 updated here too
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
    
    // Find user
    const students = await Student.findOne({ email });
    if (!students) {
      return res.status(404).json({
        success: false,
        message: 'Student not found',
        code: 'Student_NOT_FOUND'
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

    // Find user
    const students = await Student.findOne({ email });
    if (!students) {
      return res.status(404).json({
        success: false,
        message: 'Student not found',
        code: 'Student_NOT_FOUND'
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
    students.password = hashedPassword;
    await students.save();

    // Delete the OTP record
    await OTP.deleteOne({ _id: otpRecord._id });

    // Send confirmation email
    await sendEmail(
      students.email,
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

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const studentId = req.student._id; // From auth middleware
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current and new password are required',
        code: 'PASSWORDS_REQUIRED'
      });
    }

    // Find user
    const students = await Student.findById(studentId);
    if (!students) {
      return res.status(404).json({
        success: false,
        message: 'Student not found',
        code: 'Student_NOT_FOUND'
      });
    }

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, students.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect',
        code: 'INCORRECT_PASSWORD'
      });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Update password
    students.password = hashedPassword;
    await students.save();

    // Send confirmation email
    await sendEmail(
      students.email,
      'Password Changed',
      `<p>Your password has been successfully changed.</p>`
    );

    res.json({ 
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      code: 'SERVER_ERROR'
    });
  }
};

// Get current user
const getCurrentStudent= async (req, res) => {
  try {
    const studentId = req.student._id; // retrieved from authenticated middleware

    const students = await Student.findById(studentId).select('-password');
    if (!students) {
      return res.status(404).json({
        success: false,
        message: 'Student not found',
        code: 'Student_NOT_FOUND'
      });
    }
    
    res.json({
      success: true,
      data: students
    });
  } catch (error) {
    console.error('Get student error:', error);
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
  changePassword,
  getCurrentStudent,
  updateStudentProfile
};