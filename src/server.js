const express = require('express');
const app = express();
const connectDB = require('./config/db');
require('dotenv').config();
const cors = require('cors');

const authRoute = require('./router/authRouter');
const enquiryRoute = require('./router/enquiryRoutes');
const courseRoute = require('./router/courseRoutes');
const imagekitRoutes = require('./router/imagekit');


app.use(express.json());
app.use(cors());

app.use('/api/auth', authRoute);
app.use('/api/courses', courseRoute);
app.use('/api/enquiries', enquiryRoute);
app.use('/api/imagekit', imagekitRoutes);


connectDB();

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});