
// controllers/studentController.js
const Student = require('../models/students');
const Enquiry = require('../models/enquiry');
const generateEnrolmentId = require('../utils/enrolmentId');
const bcrypt = require('bcryptjs');
const User = require('../models/user');

const EnrolledCourse = require('../models/entrolledCourse');
const { v4: uuidv4 } = require('uuid');


// exports.saveStudent = async (req, res) => {
//   try {
//     const { enquiryId, data } = req.body;

//     // Ensure the user is authenticated
//     const loggedInUser = req.user;
//     if (!loggedInUser || !loggedInUser.email) {
//       return res.status(401).json({ error: 'Authentication required' });
//     }

//     const enquiry = await Enquiry.findById(enquiryId);
//     if (!enquiry) return res.status(404).json({ error: 'Enquiry not found' });

//     const existingStudent = await Student.findOne({
//       email: loggedInUser.email,
//       courseID: enquiry.courseID,
//     });

//     if (existingStudent) {
//       return res.status(400).json({ error: 'User already enrolled in this course' });
//     }

//     const hashedPassword = await bcrypt.hash(data.password, 12);

//     const studentData = {
//       ...data,
//       email: loggedInUser.email, // bind to logged-in user
//       password: hashedPassword,
//       courseID: enquiry.courseID,
//       courseName: enquiry.courseName,
//       enrolmentId: generateEnrolmentId(),
//       paymentStatus: data.paymentStatus || 'pending',
//     };


//     const student = new Student(studentData);
//     await student.save();

//     await Enquiry.findByIdAndUpdate(enquiryId, { status: 'enrolled' });

//     res.json(student);
//   } catch (err) {
//     console.error('Student save error:', err);
//     res.status(500).json({ error: 'Failed to save student' });
//   }
// };


exports.saveStudent = async (req, res) => {
  try {
    const { enquiryId } = req.body;

    if (!enquiryId) {
      return res.status(400).json({ error: 'Enquiry ID is required' });
    }

    const loggedInUser = req.user;
    if (!loggedInUser || !loggedInUser._id) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const enquiry = await Enquiry.findById(enquiryId);
    if (!enquiry) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }

    const existingEnrollment = await EnrolledCourse.findOne({
      studentId: loggedInUser._id,
      courseID: enquiry.courseID,
    });

    if (existingEnrollment) {
      return res.status(400).json({ error: 'User already enrolled in this course' });
    }

    const enrolledCourseData = {
      studentId: loggedInUser._id,
      enrollmentid: generateEnrolmentId(),
      courseID: enquiry.courseID,
      paymentId: uuidv4(),               // generate paymentId here or supply from payment system
      paymentStatus: 'paid'||'pending'           // default payment status
    };

    const enrolledCourse = new EnrolledCourse(enrolledCourseData);
    await enrolledCourse.save();

    await Enquiry.findByIdAndUpdate(enquiryId, { status: 'enrolled' });

    res.status(201).json(enrolledCourse);
  } catch (error) {
    console.error('Enrollment save error:', error);
    res.status(500).json({ error: 'Failed to save enrollment' });
  }
};

exports.updateStudentProfile = async (req, res) => {
  try {
    const userEmail = req.user.email;
    const user = await User.findOne({ email: userEmail });
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Allowed fields to update
    const allowed = ['name', 'mobile', 'alternateMobile', 'dob', 'profilePicture', 'address','parentDetails','educationDetails', 'linkedinProfile', 'twitterProfile', 'instagramProfile'];

    // Update User fields
    allowed.forEach(field => {
      if (req.body[field] !== undefined) user[field] = req.body[field];
    });
    await user.save();

    // Prepare update for Student documents
    const studentUpdate = {};
    allowed.forEach(field => {
      if (req.body[field] !== undefined) studentUpdate[field] = req.body[field];
    });

    // Update all student docs with this email
    await Student.updateMany(
      { email: userEmail },
      { $set: studentUpdate }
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

