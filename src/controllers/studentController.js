// controllers/studentController.js
const mongoose = require('mongoose');
const crypto = require('crypto');
const ImageKit = require('imagekit');

const Student = require('../models/Students');
const Enquiry = require('../models/enquiry');
const EnrolledCourse = require('../models/EnrolledCourse');
const Course = require('../models/course');
const PaymentProgress = require("../models/PaymentProgress");
const StudentProgress = require("../models/StudentProgress");
const Attendance = require("../models/Attendance");
const { log } = require('console');

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
});

// -------------------- ENROLLMENT --------------------
exports.saveStudentEnrollment = async (req, res) => {
  try {
    const {
      email,
      paymentId,
      courseId: courseIdBody,
      courseID,           // alias support
      status,             // optional ("success" | "pending" | "failed")
      paymentType,        // "fully paid" | "EMI"
      amountPaid          // numeric
    } = req.body;

    const courseId = courseIdBody || courseID;

    // 1) Validate required fields
    if (!email || !paymentId || !courseId || !amountPaid) {
      return res.status(400).json({ error: 'email, paymentId, courseId, and amountPaid are required' });
    }

    // 2) Validate ObjectId
    if (!mongoose.isValidObjectId(courseId)) {
      return res.status(400).json({ error: 'Invalid courseId' });
    }

    // 3) Ensure student exists
    const student = await Student.findOne({ email });
    if (!student) return res.status(404).json({ error: 'Invalid student' });

    // 4) Ensure course exists
    const courseExists = await Course.exists({ _id: courseId });
    if (!courseExists) return res.status(404).json({ error: 'Course not found' });

    // 5) Prevent duplicates
    const alreadyEnrolled = await EnrolledCourse.findOne({ studentId: student._id, courseId });
    if (alreadyEnrolled) return res.status(400).json({ error: 'Already enrolled in this course' });

    const paymentUsed = await EnrolledCourse.findOne({ paymentId });
    if (paymentUsed) return res.status(400).json({ error: 'Payment already used' });

    // 6) Create enrollment
    const enrolledCourse = new EnrolledCourse({
      studentId: student._id,
      courseId,
      paymentId,
      paymentStatus: status === 'failed' ? 'failed' : (status === 'pending' ? 'pending' : 'paid'),
      paymentType: paymentType || "fully paid",
      amountPaid: amountPaid
    });
    await enrolledCourse.save();

    // 7) Link enrollment to student
    student.courseEnrolled.push(enrolledCourse._id);
    await student.save();

    // 8) Optional: mark enquiry as enrolled
    Enquiry.findOneAndUpdate({ email }, { status: 'enrolled' })
      .catch(err => console.warn('Enquiry update failed:', err?.message || err));

    return res.status(201).json({ message: 'Enrollment successful', enrolledCourse });
  } catch (err) {
    console.error('Enrollment error:', err);
    return res.status(500).json({ error: 'Enrollment failed', message: err.message });
  }
};

// -------------------- PROFILE --------------------
exports.updateStudentProfile = async (req, res) => {
  try {
    const userEmail = req.student.email;
    const user = await Student.findOne({ email: userEmail });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const allowed = [
      'name','mobile','alternateMobile','dob','profilePicture',
      'address','parentDetails','educationDetails',
      'linkedinProfile','twitterProfile','instagramProfile',
    ];

    allowed.forEach((field) => {
      if (req.body[field] !== undefined) user[field] = req.body[field];
    });

    await user.save();

    const studentUpdate = {};
    allowed.forEach((f) => { if (req.body[f] !== undefined) studentUpdate[f] = req.body[f]; });
    await Student.findOneAndUpdate({ email: userEmail }, { $set: studentUpdate }, { new: true });

    return res.json({ message: 'Profile updated successfully', user });
  } catch (err) {
    console.error('Update profile error:', err);
    return res.status(500).json({ error: 'Failed to update profile.', details: err.message });
  }
};

// -------------------- FETCH USERS --------------------
exports.getEnrolledUsers = async (req, res) => {
  try {
    // Only fetch students who have at least one enrolled course
    const enrolledUsers = await Student.find({ courseEnrolled: { $exists: true, $not: { $size: 0 } } })
      .populate('courseEnrolled')
      .lean();

    return res.json(enrolledUsers);
  } catch (err) {
    console.error('Error fetching enrolled users:', err);
    return res.status(500).json({ error: 'Failed to fetch enrolled users' });
  }
};

exports.getAdminStudents = async (req, res) => {
  try {
    const {
      q,
      courseId,
      courseName,
      paymentStatus,
      paymentType,
      isVerified,
      page = 1,
      limit = 20,
      sort = "recent",
    } = req.query;
    console.log(req.query);

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

    // Base match (search + verification)
    const match = {};
    if (typeof isVerified !== "undefined") {
      match.isVerified = String(isVerified).toLowerCase() === "true";
    }

    if (q) {
      const regex = new RegExp(q.trim(), "i");
      match.$or = [
        { name: regex },
        { email: regex },
        { mobile: regex },
        { "address.current": regex },
        { "address.hometown": regex },
      ];
    }

    // Aggregation
    const pipeline = [
      { $match: match },

      // Only users with at least one enrolled course
      {
        $match: {
          courseEnrolled: { $exists: true, $type: "array", $ne: [] },
        },
      },

      // Expand enrolled course documents
      {
        $lookup: {
          from: EnrolledCourse.collection.name,
          localField: "courseEnrolled",
          foreignField: "_id",
          as: "enrolledDocs",
        },
      },

      // Attach course objects
      {
        $lookup: {
          from: Course.collection.name,
          let: { courseIds: "$enrolledDocs.courseId" },
          pipeline: [
            { $match: { $expr: { $in: ["$_id", "$$courseIds"] } } },
            { $project: { name: 1, fees: 1, type: 1, discount: 1, course_level: 1, category: 1, duration: 1, emi_option: 1 } },
          ],
          as: "courseDocs",
        },
      },

      // Attach payment progress grouped by course
      {
        $lookup: {
          from: PaymentProgress.collection.name,
          localField: "_id",
          foreignField: "studentId",
          as: "paymentDocs",
        },
      },

      // Build a normalized "enrollments" array combining enrolledDocs + courseDocs + paymentDocs
      {
        $addFields: {
          enrollments: {
            $map: {
              input: "$enrolledDocs",
              as: "en",
              in: {
                _id: "$$en._id",
                courseId: "$$en.courseId",
                paymentId: "$$en.paymentId",
                // enrolledCourse-level status/type/amount
                paymentStatus: "$$en.paymentStatus", // paid | pending | failed
                paymentTypeLabel: "$$en.paymentType", // "fully paid" | "EMI"
                amountPaid: { $ifNull: ["$$en.amountPaid", 0] },
                enrolledAt: "$$en.enrolledAt",

                // Attach course fields by matching courseId
                course: {
                  $let: {
                    vars: {
                      c: {
                        $first: {
                          $filter: {
                            input: "$courseDocs",
                            as: "c",
                            cond: { $eq: ["$$c._id", "$$en.courseId"] },
                          },
                        },
                      },
                    },
                    in: {
                      _id: "$$c._id",
                      name: "$$c.name",
                      fees: "$$c.fees",
                      type: "$$c.type",
                      discount: "$$c.discount",
                      course_level: "$$c.course_level",
                      category: "$$c.category",
                      duration: "$$c.duration",
                      emi_option: "$$c.emi_option",
                    },
                  },
                },

                // Attach payment progress by (studentId, courseId)
                paymentProgress: {
                  $let: {
                    vars: {
                      p: {
                        $first: {
                          $filter: {
                            input: "$paymentDocs",
                            as: "p",
                            cond: { $eq: ["$$p.courseId", "$$en.courseId"] },
                          },
                        },
                      },
                    },
                    in: {
                      _id: "$$p._id",
                      paymentId: "$$p.paymentId",
                      paymentType: "$$p.paymentType", // full | emi
                      totalAmount: "$$p.totalAmount",
                      totalPaid: { $ifNull: ["$$p.totalPaid", 0] },
                      balanceAmount: "$$p.balanceAmount",
                      totalAmountBase: "$$p.totalAmountBase",
                      gstAmount: "$$p.gstAmount",
                      // Next pending installment (if any)
                      nextInstallment: {
                        $let: {
                          vars: {
                            next: {
                              $first: {
                                $filter: {
                                  input: { $ifNull: ["$$p.emiPayments", []] },
                                  as: "e",
                                  cond: { $eq: ["$$e.status", "pending"] },
                                },
                              },
                            },
                          },
                          in: {
                            installmentNo: "$$next.installmentNo",
                            amount: "$$next.amount",
                            dueDate: "$$next.dueDate",
                          },
                        },
                      },
                      lastPaymentOn: {
                        $let: {
                          vars: {
                            last: {
                              $max: {
                                $map: {
                                  input: { $ifNull: ["$$p.emiPayments", []] },
                                  as: "e",
                                  in: {
                                    $cond: [
                                      { $eq: ["$$e.status", "paid"] },
                                      "$$e.paidOn",
                                      null,
                                    ],
                                  },
                                },
                              },
                            },
                          },
                          in: "$$last",
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },

      // Optional: filter by courseId / courseName / paymentStatus / paymentType across enrollments
      ...(courseId
        ? [
            {
              $addFields: {
                enrollments: {
                  $filter: {
                    input: "$enrollments",
                    as: "en",
                    cond: { $eq: ["$$en.courseId", new mongoose.Types.ObjectId(courseId)] },
                  },
                },
              },
            },
            { $match: { "enrollments.0": { $exists: true } } },
          ]
        : []),

      ...(courseName
        ? [
            {
              $addFields: {
                enrollments: {
                  $filter: {
                    input: "$enrollments",
                    as: "en",
                    cond: {
                      $regexMatch: {
                        input: { $ifNull: ["$$en.course.name", ""] },
                        regex: new RegExp(courseName, "i"),
                      },
                    },
                  },
                },
              },
            },
            { $match: { "enrollments.0": { $exists: true } } },
          ]
        : []),

      ...(paymentType
        ? [
            {
              $addFields: {
                enrollments: {
                  $filter: {
                    input: "$enrollments",
                    as: "en",
                    cond: {
                      $eq: ["$$en.paymentProgress.paymentType", paymentType], // full | emi
                    },
                  },
                },
              },
            },
            { $match: { "enrollments.0": { $exists: true } } },
          ]
        : []),

      ...(paymentStatus
        ? [
            {
              $addFields: {
                enrollments: {
                  $filter: {
                    input: "$enrollments",
                    as: "en",
                    cond: (function () {
                      // Normalize status from payment progress:
                      // paid: balanceAmount <= 0
                      // pending: totalPaid == 0
                      // partial: totalPaid > 0 && balanceAmount > 0
                      // failed: enrolledCourse.paymentStatus == failed
                      if (paymentStatus === "failed") {
                        return { $eq: ["$$en.paymentStatus", "failed"] };
                      }
                      if (paymentStatus === "paid") {
                        return { $lte: ["$$en.paymentProgress.balanceAmount", 0] };
                      }
                      if (paymentStatus === "partial") {
                        return {
                          $and: [
                            { $gt: ["$$en.paymentProgress.totalPaid", 0] },
                            { $gt: ["$$en.paymentProgress.balanceAmount", 0] },
                          ],
                        };
                      }
                      // pending (default)
                      return {
                        $or: [
                          { $eq: ["$$en.paymentProgress.totalPaid", 0] },
                          { $eq: ["$$en.paymentStatus", "pending"] },
                        ],
                      };
                    })(),
                  },
                },
              },
            },
            { $match: { "enrollments.0": { $exists: true } } },
          ]
        : []),

      // Shape final student object
      {
        $project: {
          _id: 1,
          name: 1,
          email: 1,
          mobile: 1,
          gender: 1,
          dob: 1,   
          isVerified: 1,
          profilePicture: 1,
          joinedAt: 1,
          address: 1,
          // admin-focused enrollment array
          enrollments: 1,
          // quick totals across all courses (for table columns)
          totals: {
            totalCourses: { $size: "$enrollments" },
            totalPaid: {
              $sum: {
                $map: {
                  input: "$enrollments",
                  as: "en",
                  in: { $ifNull: ["$$en.paymentProgress.totalPaid", 0] },
                },
              },
            },
            totalBalance: {
              $sum: {
                $map: {
                  input: "$enrollments",
                  as: "en",
                  in: { $ifNull: ["$$en.paymentProgress.balanceAmount", 0] },
                },
              },
            },
          },
        },
      },

      // Sorting
      ...(function () {
        // Map sort keys → fields
        switch (sort) {
          case "name":
            return [{ $sort: { name: 1, _id: 1 } }];
          case "amountPaid":
            return [{ $sort: { "totals.totalPaid": 1, _id: 1 } }];
          case "-amountPaid":
            return [{ $sort: { "totals.totalPaid": -1, _id: 1 } }];
          case "recent":
          default:
            return [{ $sort: { joinedAt: -1, _id: -1 } }];
        }
      })(),

      // Pagination via facet for count + data
      {
        $facet: {
          data: [{ $skip: (pageNum - 1) * pageSize }, { $limit: pageSize }],
          meta: [{ $count: "total" }],
        },
      },
      {
        $addFields: {
          total: { $ifNull: [{ $arrayElemAt: ["$meta.total", 0] }, 0] },
        },
      },
      {
        $project: { meta: 0 },
      },
    ];

    const [result] = await Student.aggregate(pipeline);
    const total = result?.total || 0;
    const data = result?.data || [];

    console.log(`Admin students fetched: ${data.length} records (total: ${total})`);
    return res.json({
      page: pageNum,
      limit: pageSize,
      total,
      hasMore: pageNum * pageSize < total,
      students: data,
    });
  } catch (err) {
    console.error("Error fetching admin students:", err);
    return res.status(500).json({ error: "Failed to fetch admin students", message: err.message });
  }
};

// -------------------- EMAIL CHECK --------------------
exports.checkEmail = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const student = await Student.findOne({ email }).select('_id email isVerified');
    if (!student) return res.status(401).json({ message: 'Not registered' });
    return res.status(200).json({ message: 'Verified' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
};

// -------------------- FETCH COURSES --------------------
exports.getEnrolledCoursesWithDetails = async (req, res) => {
  try {
    // 1) Resolve the student id
    const rawId = req.student?._id || req.student?.id;
    if (!rawId) {
      return res.status(400).json({ success: false, message: "Student not found in request" });
    }
    const studentId = new mongoose.Types.ObjectId(rawId);

    // 2) Enrollments with course populated
    const enrollments = await EnrolledCourse.find({ studentId })
      .select("_id studentId courseId paymentId paymentStatus paymentType amountPaid enrolledAt")
      .populate({
        path: "courseId",
        select:
          "_id name fees type discount course_level category duration days_left ratings description template_image emi_option createdAt",
        model: Course,
      })
      .lean();

    if (!enrollments.length) {
      return res.status(200).json({ success: true, count: 0, data: [] });
    }

    // 3) Helper id sets
    const enrollmentIds = enrollments.map((e) => e._id);
    const courseIds = enrollments.map((e) => e.courseId?._id || e.courseId);

    // 4) Student progress
    const studentProgressList = await StudentProgress.find({
      enrolledId: { $in: enrollmentIds },
    })
      .select("_id enrolledId progress updatedAt")
      .lean();

    // 5) Payment progress
    const paymentProgressList = await PaymentProgress.find({
      studentId,
      courseId: { $in: courseIds },
    })
      .select(
        "_id studentId courseId enrolledCourseId paymentId totalAmount totalAmountBase gstAmount totalPaid balanceAmount paymentType emiPayments createdAt updatedAt"
      )
      .lean();

    // 6) Attendance (all records for these enrollments, newest first)
    const attendanceDocs = await Attendance.find({
      enrollment: { $in: enrollmentIds },
    })
      .select("_id enrollment date status createdAt updatedAt")
      .sort({ date: -1 })
      .lean();

    // Index maps
    const progressByEnrollmentId = new Map(
      studentProgressList.map((sp) => [sp.enrolledId.toString(), sp])
    );

    const paymentByCourseId = new Map(
      paymentProgressList.map((pp) => [pp.courseId.toString(), pp])
    );

    const attendanceByEnrollmentId = new Map(); // enrollmentId -> [attendance...]
    for (const doc of attendanceDocs) {
      const key = doc.enrollment.toString();
      if (!attendanceByEnrollmentId.has(key)) attendanceByEnrollmentId.set(key, []);
      attendanceByEnrollmentId.get(key).push(doc);
    }

    // 7) Shape final payload per enrollment
    const data = enrollments.map((enroll) => {
      const enrollmentIdStr = enroll._id.toString();
      const courseObj =
        enroll.courseId && typeof enroll.courseId === "object" ? enroll.courseId : null;
      const courseIdStr = (courseObj?._id || enroll.courseId)?.toString();

      const progress = progressByEnrollmentId.get(enrollmentIdStr) || null;
      const payment = courseIdStr ? paymentByCourseId.get(courseIdStr) || null : null;

      // Attendance summary + recent 10
      const att = attendanceByEnrollmentId.get(enrollmentIdStr) || [];
      const presentCount = att.reduce((acc, a) => acc + (a.status === "present" ? 1 : 0), 0);
      const totalDays = att.length;
      const absentCount = Math.max(0, totalDays - presentCount);
      const percentage = totalDays ? Math.round((presentCount / totalDays) * 100) : 0;
      const lastMarkedDate = att[0]?.date || null;
      const recent = att.slice(0, 10).map((a) => ({
        _id: a._id,
        date: a.date,
        status: a.status,
      }));

      return {
        // Enrollment basics
        _id: enroll._id,
        studentId: enroll.studentId,
        courseId: courseIdStr ? new mongoose.Types.ObjectId(courseIdStr) : null,
        paymentId: enroll.paymentId,
        paymentStatus: enroll.paymentStatus,
        paymentType: enroll.paymentType, // "fully paid" | "EMI"
        amountPaid: enroll.amountPaid,
        enrolledAt: enroll.enrolledAt,

        // Course
        course: courseObj || null,

        // Student progress
        studentProgress: progress
          ? {
              _id: progress._id,
              enrolledId: progress.enrolledId,
              progress: progress.progress,
              updatedAt: progress.updatedAt,
            }
          : null,

        // Payment progress
        paymentProgress: payment
          ? {
              _id: payment._id,
              paymentId: payment.paymentId,
              totalAmount: payment.totalAmount,
              totalAmountBase: payment.totalAmountBase,
              gstAmount: payment.gstAmount,
              totalPaid: payment.totalPaid,
              balanceAmount: payment.balanceAmount,
              paymentType: payment.paymentType, // "full" | "emi"
              enrolledCourseId: payment.enrolledCourseId || null,
              emiPayments: payment.emiPayments || [],
              createdAt: payment.createdAt,
              updatedAt: payment.updatedAt,
            }
          : null,

        // ✅ Attendance
        attendance: {
          summary: {
            totalDays,
            presentCount,
            absentCount,
            percentage,
            lastMarkedDate,
          },
          recent, // last 10 records, newest first
        },
      };
    });

    return res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    console.error("Error fetching enrolled courses with full details:", error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: "Server Error" });
    }
  }
};

// -------------------- PROFILE PICTURE --------------------
exports.updateProfilePicture = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image file provided' });

    const uploadedImage = await imagekit.upload({
      file: req.file.buffer.toString('base64'),
      fileName: `profile_${Date.now()}.jpg`,
      folder: '/hitam-vidhya-LMS/profiles',
    });

    const student = await Student.findByIdAndUpdate(
      req.student._id,
      { profilePicture: uploadedImage.url },
      { new: true }
    );

    if (!student) return res.status(404).json({ error: 'Student not found' });

    return res.json({
      message: 'Profile picture uploaded successfully',
      profilePicture: student.profilePicture,
    });
  } catch (err) {
    console.error('Error uploading profile picture:', err);
    return res.status(500).json({ error: 'Failed to upload and update profile picture' });
  }
};
