const instructor = require("../models/instructor");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const instructorAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer "))
      return res.status(401).json({ success:false, message:"No token provided" });

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.instructor = { id: decoded.id || decoded._id || decoded.instructorId };
    if (!req.instructor.id)
      return res.status(401).json({ success:false, message:"Invalid token payload" });

    next();
  } catch (e) {
    console.error("JWT auth error:", e);
    return res.status(401).json({ success:false, message:"Invalid or expired token" });
  }
};

module.exports = instructorAuth;
