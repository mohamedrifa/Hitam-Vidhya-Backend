const express = require('express')

const app = express()
const authRoute=require("./router/authRouter")
const connectDB = require("./config/db")
require("dotenv").config()
const cors = require('cors');
app.use(express.json())

app.use(cors());

app.use('/api/auth', authRoute)








connectDB()
const PORT = process.env.PORT || 8000;






app.listen(PORT, () => {

    console.log(`Server is running in ${PORT}`);

})