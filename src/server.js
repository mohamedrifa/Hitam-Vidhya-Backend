const express = require('express')
const app = express()
const connectDB = require("./config/db")
require("dotenv").config()
const cors = require('cors');
const authRoute=require("./router/authRouter")
const enquiryRoute=require('./router/enquiryRoutes')
const courseRoute = require("./router/courseRoutes")

app.use(express.json())
app.use(cors());




app.use('/api/auth', authRoute)
app.use("/api/courses",courseRoute)
app.use('/api/enquiries',enquiryRoute)








connectDB()
const PORT = process.env.PORT || 8000;






app.listen(PORT, () => {

    console.log(`Server is running in ${PORT}`);

})