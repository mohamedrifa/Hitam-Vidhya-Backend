
const Enquiry = require('../models/enquiry');

// @desc    Create a new enquiry
// @route   POST /api/enquiries
// @access  Public
const createEnquiry = async (req, res) => {
  const { name, email, mobile, courseId, courseName, date, comments } = req.body;

  console.log(req.body);
  

  const enquiry = await Enquiry.create({
    name,
    email,
    mobile,
    courseID:courseId,
    courseName,
    date,
    comments,
    status: 'enquired'
  });

  res.status(201).json(enquiry);
};

// @desc    Get all enquiries with filters
// @route   GET /api/enquiries
// @access  Private/Admin
const getEnquiries = async (req, res) => {
  const { status, startDate, endDate, page = 1, limit = 10 } = req.query;

  let query = {};
  
  // Status filter
  if (status) {
    query.status = status;
  }

  // Date range filter
  if (startDate && endDate) {
    query.createdAt = {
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
const updateEnquiryStatus = async (req, res) => {
  const { status } = req.body;

  const enquiry = await Enquiry.findById(req.params.id);

  if (!enquiry) {
    res.status(404);
    throw new Error('Enquiry not found');
  }

  enquiry.status = status;
  const updatedEnquiry = await enquiry.save();

  res.json(updatedEnquiry);
};

// @desc    Delete an enquiry
// @route   DELETE /api/enquiries/:id
// @access  Private/Admin
const deleteEnquiry = async (req, res) => {
  const enquiry = await Enquiry.findById(req.params.id);

  if (!enquiry) {
    res.status(404);
    throw new Error('Enquiry not found');
  }

  await enquiry.remove();

  res.json({ message: 'Enquiry removed' });
};

// @desc    Get enquiry statistics
// @route   GET /api/enquiries/stats
// @access  Private/Admin
const getEnquiryStats = async (req, res) => {
  // Current month stats
  const currentMonthStart = new Date();
  currentMonthStart.setDate(1);
  currentMonthStart.setHours(0, 0, 0, 0);

  const currentMonthEnd = new Date();
  currentMonthEnd.setMonth(currentMonthEnd.getMonth() + 1);
  currentMonthEnd.setDate(0);
  currentMonthEnd.setHours(23, 59, 59, 999);

  // Current week stats
  const currentWeekStart = new Date();
  currentWeekStart.setDate(currentWeekStart.getDate() - currentWeekStart.getDay());
  currentWeekStart.setHours(0, 0, 0, 0);

  const currentWeekEnd = new Date();
  currentWeekEnd.setDate(currentWeekStart.getDate() + 6);
  currentWeekEnd.setHours(23, 59, 59, 999);

  // All time stats
  const [totalEnquiries, monthlyEnquiries, weeklyEnquiries] = await Promise.all([
    Enquiry.countDocuments(),
    Enquiry.countDocuments({
      createdAt: { $gte: currentMonthStart, $lte: currentMonthEnd }
    }),
    Enquiry.countDocuments({
      createdAt: { $gte: currentWeekStart, $lte: currentWeekEnd }
    })
  ]);

  // Status counts
  const statusCounts = await Enquiry.aggregate([
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 }
      }
    }
  ]);

  const statusStats = {};
  statusCounts.forEach(stat => {
    statusStats[stat._id] = stat.count;
  });

  res.json({
    totalEnquiries,
    monthlyEnquiries,
    weeklyEnquiries,
    statusStats
  });
};

module.exports = {
  createEnquiry,
  getEnquiries,
  updateEnquiryStatus,
  deleteEnquiry,
  getEnquiryStats
};