
const Course = require('../models/course');

const createCourse = async (req, res) => {
  const {
    name,
    fees,
    type,
    discount,
    course_level,
    duration,
    category,
    days_left,
    ratings,
    description,
    template_image,
    emi_option, // 👈 add this
  } = req.body;

  const courseExists = await Course.findOne({ name });
  if (courseExists) {
    return res.status(400).json({ success: false, message: 'Course already exists' });
  }

  const course = await Course.create({
    name,
    fees,
    type,
    discount,
    course_level,
    category,
    duration,
    days_left,
    ratings,
    description,
    template_image,
    emi_option, // 👈 include it
  });

  res.status(201).json({ success: true, data: course });
};

// @desc    Get all courses
// @route   GET /api/courses
// @access  Public
const getCourses = async (req, res) => {
  const {
    page = 1,
    limit = 100,
    search,
    sortField = 'createdAt',
    sortOrder = 'desc',
    type,
    level,
    category // ✅ added category support
  } = req.query;

  let query = {};

  // Search filter
  if (search) {
    query.name = { $regex: search, $options: 'i' };
  }

  // Type filter
  if (type) {
    query.type = type;
  }

  // Level filter
  if (level) {
    query.course_level = level;
  }

  // ✅ Category filter
  if (category) {
    query.category = category;
  }

  // Sort options
  const sort = {};
  if (sortField) {
    sort[sortField] = sortOrder === 'desc' ? -1 : 1;
  }

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort,
  };

  try {
    const courses = await Course.paginate(query, options);

    res.json({
      success: true,
      data: courses.docs,
      pagination: {
        totalDocs: courses.totalDocs,
        limit: courses.limit,
        totalPages: courses.totalPages,
        page: courses.page,
        pagingCounter: courses.pagingCounter,
        hasPrevPage: courses.hasPrevPage,
        hasNextPage: courses.hasNextPage,
        prevPage: courses.prevPage,
        nextPage: courses.nextPage
      }
    });
  } catch (error) {
    console.error("Error fetching courses:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};


const getCourseById = async (req, res) => {
  const course = await Course.findById(req.params.id);

  if (course) {
    res.json(course);
  } else {
    res.status(404);
    throw new Error('Course not found');
  }
};

const updateCourse = async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) return res.status(404).json({ success: false, message: 'Course not found' });

  course.category       = req.body.category       ?? course.category;
  course.name           = req.body.name           ?? course.name;
  course.fees           = req.body.fees           ?? course.fees;
  course.type           = req.body.type           ?? course.type;
  course.discount       = req.body.discount       ?? course.discount;
  course.course_level   = req.body.course_level   ?? course.course_level;
  course.duration       = req.body.duration       ?? course.duration;
  course.days_left      = req.body.days_left      ?? course.days_left;
  course.ratings        = req.body.ratings        ?? course.ratings;
  course.description    = req.body.description    ?? course.description;
  course.template_image = req.body.template_image ?? course.template_image;
  course.emi_option     = req.body.emi_option     ?? course.emi_option; // 👈 allow updates

  const updatedCourse = await course.save();
  res.json({ success: true, data: updatedCourse });
};

// @desc    Delete a course
// @route   DELETE /api/courses/:id
// @access  Private/Admin
const deleteCourse = async (req, res) => {
  const course = await Course.findById(req.params.id);

  if (course) {
    await course.deleteOne();
    res.json({ message: 'Course removed' });
  } else {
    res.status(404);
    throw new Error('Course not found');
  }
};

module.exports = {
  createCourse,
  getCourses,
  getCourseById,
  updateCourse,
  deleteCourse
};