const Enquiry = require('../models/enquiry');
const nodemailer = require('nodemailer');
require("dotenv").config()

// 🔐 Email Transporter
const transporter = nodemailer.createTransport({
    host: 'smtp.hitamvidhya.com',
    port: 465,
    secure: true,
    auth: {
        user: process.env.INFO_MAIL,
        pass: process.env.INFO_PASS,
    },
});

// 📧 Send Email Utility
const sendEmail = async(to, subject, html) => {
    try {
        await transporter.sendMail({
            from: `HITAM VIDHYA <${process.env.INFO_MAIL}>`,
            to,
            subject,
            html,
        });
        return true;
    } catch (error) {
        console.error('❌ Email sending failed:', error);
        return false;
    }
};

// @desc    Create a new enquiry
// @route   POST /api/enquiries
// @access  Public
const createEnquiry = async(req, res) => {
    const { name, email, mobile, courseId, courseName, date, comments,time } = req.body;

    try {
        const enquiry = await Enquiry.create({
            name,
            email,
            mobile,
            courseID: courseId,
            courseName,
            date,
            time,
            comments,
            status: 'enquired',
        });

        const subjectToTeam = `New Course Enquiry – ${courseName}`;
        const subjectToApplicant = `Thank you for your enquiry about ${courseName}`;

        const teamMessage = `
      <h3>📩 New Enquiry Received</h3>
      <p><strong>Name:</strong> ${name}</p>
      <p><strong>Email:</strong> ${email}</p>
      <p><strong>Mobile:</strong> ${mobile}</p>
      <p><strong>Course:</strong> ${courseName}</p>
      <p><strong>Course ID:</strong> ${courseId}</p>
      <p><strong>Date:</strong> ${date}</p>
      <p><strong>Time:</strong> ${time}</p>
      <p><strong>Comments:</strong> ${comments}</p>
    `;

        const applicantMessage = `
      <h3>Hello ${name},</h3>
      <p>Thank you for your enquiry regarding <strong>${courseName}</strong>.</p>
      <p>Our admissions team will get in touch with you shortly.</p>
      <hr>
      <p><strong>Your Submitted Info:</strong></p>
      <ul>
        <li>📞 ${mobile}</li>
        <li>📧 ${email}</li>
        <li>📅 Preferred Date: ${date}</li>
        <li>📅 Preferred Date: ${time}</li>
      </ul>
      <p>Warm regards,<br/>HITAM Vidhya Team</p>
    `;

        await sendEmail(process.env.INFO_MAIL, subjectToTeam, teamMessage);
        await sendEmail(email, subjectToApplicant, applicantMessage);

        res.status(201).json({ success: true, enquiry });
    } catch (error) {
        console.error('❌ Error creating enquiry:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// @desc    Get all enquiries with filters and pagination
// @route   GET /api/enquiries
// @access  Private/Admin 
const getEnquiries = async(req, res) => {
    const { status, startDate, endDate, page = 1, limit = 10 } = req.query;
    

    const query = {};
    if (status) query.status = status;
    if (startDate && endDate) {
        query.date = {
            $gte: new Date(startDate),
            $lte: new Date(endDate)
        };
    }

    const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 },
        populate: 'courseID'
    };

    const enquiries = await Enquiry.paginate(query, options);

    res.json(enquiries);
};

// @desc    Update enquiry status
// @route   PUT /api/enquiries/:id
// @access  Private/Admin
const updateEnquiryStatus = async(req, res) => {
    const { status } = req.body;

    //validation status 
    const VALID_STATUSES = ['enquired', 'interested', 'not_interested', 'enrolled'];
    if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ message: '❌ Invalid status value' });
    }

    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) return res.status(404).json({ message: 'Enquiry not found' });

    enquiry.status = status;
    const updatedEnquiry = await enquiry.save();

    res.json(updatedEnquiry);
};

// @desc    Delete an enquiry
// @route   DELETE /api/enquiries/:id
// @access  Private/Admin
const deleteEnquiry = async(req, res) => {
    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) return res.status(404).json({ message: 'Enquiry not found' });

    await enquiry.deleteOne();

    res.json({ message: 'Enquiry removed' });
};

// @desc    Get enquiry stats (total, monthly, weekly, by status)
// @route   GET /api/enquiries/stats
// @access  Private/Admin
const getEnquiryStats = async (req, res) => {
  const now = new Date();

  // This month
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  // Last month
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

  // This week
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  endOfWeek.setHours(23, 59, 59, 999);

  try {
    const [
      totalEnquiriesThisMonth,
      weeklyEnquiries,
      enrolledCount,
      notInterestedCount,
      currentMonthEnrolled,
      lastMonthEnrolled
    ] = await Promise.all([
      Enquiry.countDocuments({ createdAt: { $gte: startOfMonth, $lte: endOfMonth } }),
      Enquiry.countDocuments({ createdAt: { $gte: startOfWeek, $lte: endOfWeek } }),
      Enquiry.countDocuments({ status: 'enrolled' }),
      Enquiry.countDocuments({ status: 'not_interested' }),
      Enquiry.countDocuments({ status: 'enrolled', createdAt: { $gte: startOfMonth, $lte: endOfMonth } }),
      Enquiry.countDocuments({ status: 'enrolled', createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth } }),
    ]);

    res.json({
      totalEnquiriesThisMonth,
      weeklyEnquiries,
      enrolledCount,
      notInterestedCount,
      currentMonthEnrolled,
      lastMonthEnrolled
    });
  } catch (error) {
    console.error('Error fetching enquiry stats:', error);
    res.status(500).json({ error: 'Failed to fetch enquiry stats' });
  }
};

module.exports = {
    createEnquiry,
    getEnquiries,
    updateEnquiryStatus,
    deleteEnquiry,
    getEnquiryStats
};