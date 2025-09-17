const Enquiry = require('../models/enquiry');
const nodemailer = require('nodemailer');
require("dotenv").config()
const { startOfMonth, endOfMonth, startOfWeek, endOfWeek, subMonths } = require('date-fns');
const EnrolledCourse = require('../models/enrolledCourse');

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
// @desc    Get all enquiries with filters and pagination
// @route   GET /api/enquiries
// @access  Private/Admin
const getEnquiries = async (req, res) => {
  try {
    const page  = Number(req.query.page)  || 1;
    const limit = Number(req.query.limit) || 10;
    const skip  = (page - 1) * limit;

    let filter = {};

    // STATUS FILTER
    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }

    // DATE FILTER (only if provided)
    if (req.query.startDate && req.query.endDate) {
      const start = new Date(req.query.startDate);
      const end = new Date(req.query.endDate);
      end.setHours(23, 59, 59, 999);

      // Filter on createdAt (submission date)
      filter.createdAt = { $gte: start, $lte: end };

      // If you want to filter on preferred date instead:
      // filter.date = { $gte: start, $lte: end };
    }

    console.log("🔍 Applied Filters:", filter);

    const [docs, totalDocs] = await Promise.all([
      Enquiry.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('courseID')
        .lean(),
      Enquiry.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(totalDocs / limit));

    return res.json({
      docs,
      totalDocs,
      limit,
      page,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
      nextPage: page < totalPages ? page + 1 : null,
      prevPage: page > 1 ? page - 1 : null,
    });

  } catch (err) {
    console.error('❌ Error fetching enquiries:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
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
// GET /enquiries/stats
const getEnquiryStats = async (req, res) => {
  try {
    const now = new Date();

    // Total Enquiries This Month
    const totalEnquiriesThisMonth = await Enquiry.countDocuments({
      createdAt: { $gte: startOfMonth(now), $lte: endOfMonth(now) }
    });

    // Weekly Enquiries
    const weeklyEnquiries = await Enquiry.countDocuments({
      createdAt: { $gte: startOfWeek(now), $lte: endOfWeek(now) }
    });

    // Enrolled Students
    const enrolledCount = await Enquiry.countDocuments({ status: 'enrolled' });

    // Not Interested
    const notInterestedCount = await Enquiry.countDocuments({ status: 'not_interested' });

    // Current Month Enrolled Courses
    const currentMonthEnrolled = await EnrolledCourse.countDocuments({
      createdAt: { $gte: startOfMonth(now), $lte: endOfMonth(now) }
    });

    // Last Month Enrolled Courses
    const lastMonth = subMonths(now, 1);
    const lastMonthEnrolled = await EnrolledCourse.countDocuments({
      createdAt: { $gte: startOfMonth(lastMonth), $lte: endOfMonth(lastMonth) }
    });

    res.json({
      totalEnquiriesThisMonth,
      weeklyEnquiries,
      enrolledCount,
      notInterestedCount,
      currentMonthEnrolled,
      lastMonthEnrolled
    });

  } catch (err) {
    console.error('Error fetching enquiry stats:', err);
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