const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  
  gender: { type: String, enum: ['Male', 'Female', 'Other'], required: true  },
  email: { type: String, required: true, unique: true },
  mobile: { type: String, required: true, unique: true },
  alternateMobile: { type: String, unique: true },
  dob: { type: Date, required: true },
  
  profilePicture: { type: String, default: 'default-profile.png' },

  linkedinProfile: { type: String, unique: true},
  twitterProfile: { type: String, unique: true },
  instagramProfile: { type: String, unique: true },

  
  
  address: {
    current: { type: String, required: true },
    hometown: { type: String, required: true }
  },

  educationDetails: {
    tenth: {
      institutionName: { type: String, required: true },
      board: {type: String, required: true },
      percentage: { type: String, required: true }
    },
    twelfth: {
      institutionName: { type:String, required: true },
      board: { type:String, required: true },
      percentage: { type: String, required: true }
    },
    bachelors: {
      institutionName: { type: String, required: true },
      courseName: { type: String, required: true },
      cgpa: { type: String, required: true }
    }
  },

  
  parentDetails: {
   name: { type: String, required: true },
  
    relation: { type: String, required: true },
    mobile: { type: String, required: true },
    email: { type: String, required: true },
    occupation: { type: String, required: true },
    address: { type: String, required: true  }
  },


  
  password: { type: String, required: true },
  courseID: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
  courseName: String,
  paymentId: String,
  enrolmentId: { type: String, unique: true },
  paymentStatus: { type: String, enum: ['pending', 'paid'], default: 'pending' },
  joinedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Student', studentSchema);
