const express = require('express');
const app = express();
const connectDB = require('./config/db');
require('dotenv').config();
const cors = require('cors');

const adminAuthRoute = require('./router/adminAuthRouter');
const studentAuthRoute = require('./router/studentAuthRouter');
const enquiryRoute = require('./router/enquiryRoutes');
const courseRoute = require('./router/courseRoutes');
const imagekitRoutes = require('./router/imagekit');
const studentRoute=require('./router/studentRoutes')
const paymentRoute=require("./router/paymentRoutes")
const instructorRoutes = require('./router/instructorRoutes');
const attendanceRoutes = require("./router/attendanceRoutes");



app.use(express.json());
app.use(cors());

app.use('/api/admin', adminAuthRoute);
app.use('/api/student', studentAuthRoute);
app.use('/api/courses', courseRoute);
app.use('/api/enquiries', enquiryRoute);
app.use('/api/imagekit', imagekitRoutes);
app.use('/api/enrol', studentRoute);
app.use('/api/create-order',paymentRoute );
app.use('/api/instructors', instructorRoutes);
app.use("/api/attendance", attendanceRoutes);





connectDB();

const PORT = process.env.PORT || 8000;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on port ${PORT}`);
});
