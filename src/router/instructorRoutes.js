const express = require("express");
const router = express.Router();

const {
  addInstructorByAdmin,
  login,
  forgotPassword,
  resetPassword,
  getCurrentInstructor,
  getAllInstructors,
} = require("../controllers/instructorController");

const instructorAuth = require("../middlewares/authInstructor");

// Public route
router.post("/login", login);
router.post("/add", addInstructorByAdmin);


// ✅ All the following require JWT
router.post("/forgot-password", instructorAuth, forgotPassword);
router.post("/reset-password", instructorAuth, resetPassword);
router.get("/me", instructorAuth, getCurrentInstructor);
router.get("/all", instructorAuth, getAllInstructors);

module.exports = router;
