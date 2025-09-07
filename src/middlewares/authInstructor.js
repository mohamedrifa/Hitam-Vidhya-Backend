const jwt = require("jsonwebtoken");
require("dotenv").config();

const instructorAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "No token provided" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.instructor = decoded; // attach instructor payload to req
    next();
  } catch (error) {
    console.error("JWT auth error:", error);
    return res.status(401).json({ success: false, message: "Invalid or expired token" });
  }
};

module.exports = instructorAuth;
