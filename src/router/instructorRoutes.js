const express = require("express");
const router = express.Router();
const multer = require('multer');
const storage = multer.memoryStorage();
const upload = multer({ storage });
const instructorAuth = require("../middlewares/authInstructor");

const {
  addInstructorByAdmin,
  login,
  updateInstructorByAdmin,
  deleteInstructorByAdmin,
  updatePassword,
  forgotPassword,
  resetPassword,
  getCurrentInstructor,
  getAllInstructors,
  getStudentsByCourseId,
  updateStudentProgress,
  updateProfilePicture
  
} = require("../controllers/instructorController");

// Routes
router.post("/add", addInstructorByAdmin);        // ✅ function
router.post("/login", login);                     // ✅ function
router.post("/forgot-password", forgotPassword);  // ✅ function
router.post("/reset-password", resetPassword);    // ✅ function
router.get("/me", instructorAuth, getCurrentInstructor);          // ✅ function
router.get("/all", getAllInstructors);            // ✅ function
router.patch('/update/:id', updateInstructorByAdmin);
router.delete('/delete/:id', deleteInstructorByAdmin);
router.put('/password-change', instructorAuth, updatePassword);
router.put(
  '/profile/picture',
  instructorAuth,
  upload.single('file'),
  updateProfilePicture
);

router.get('/:id',instructorAuth, getStudentsByCourseId);            // ✅ function
router.post('/progress/update',instructorAuth, updateStudentProgress); // ✅ function

module.exports = router;

