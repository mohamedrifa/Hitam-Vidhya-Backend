const ImageKit = require('imagekit');
const DEFAULT_PROFILE_PICTURE = 'default-profile.png';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
});
// controllers/studentController.js
const Student = require('../models/student');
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
    const userEmail = req.student.email;
    const user = await Student.findOne({ email: userEmail });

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
    res.status(500).json({ error: 'Failed to update profile.', err });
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


exports.updateProfilePicture = async (req, res) => {
  try {
    // Ensure image file is provided
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    // Upload image to ImageKit using file buffer
    const uploadedImage = await imagekit.upload({
      file: req.file.buffer.toString('base64'),
      fileName: `profile_${Date.now()}.jpg`,

      folder: '/hitam-vidhya-LMS/profiles',
    });

    // Update student profilePicture in DB
    const student = await Student.findByIdAndUpdate(
      req.student._id,
      { profilePicture: uploadedImage.url },
      { new: true }
    );

    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    res.json({
      message: 'Profile picture uploaded successfully',
      profilePicture: student.profilePicture,
    });
  } catch (err) {
    console.error('Error uploading profile picture:', err);
    res.status(500).json({ error: 'Failed to upload and update profile picture' });
  }
};


