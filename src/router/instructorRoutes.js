const express = require("express");
const router = express.Router();

const {
  addInstructorByAdmin,
  login,
  updateInstructorByAdmin,
  deleteInstructorByAdmin,
  forgotPassword,
  resetPassword,
  getCurrentInstructor,
  getAllInstructors,
} = require("../controllers/instructorController");

// Routes
router.post("/add", addInstructorByAdmin);        // ✅ function
router.post("/login", login);                     // ✅ function
router.post("/forgot-password", forgotPassword);  // ✅ function
router.post("/reset-password", resetPassword);    // ✅ function
router.get("/me", getCurrentInstructor);          // ✅ function
router.get("/all", getAllInstructors);            // ✅ function
router.patch('/update/:id', updateInstructorByAdmin);
router.delete('/delete/:id', deleteInstructorByAdmin);
module.exports = router;
