const mongoose = require('mongoose');
const mongoosePaginate = require('mongoose-paginate-v2');
const courseSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true
  },
  fees: {
    type: Number,
    required: true
  },
  type: {
    type: String,
    required: true
  },
  discount: {
    type: Number,
    default: 0
  },
  course_level: {
    type: String,
    required: true
  },
  category:{
    type:String,
    default:"NON IT"
  },
  duration: {
    type: String,
    required: true
  },
  days_left: {
    type: String
  },
  ratings: {
    type: Number,
    default: 0
  },
  description: {
    type: String,
    required: true
  },
  template_image: {
    type: String,
    default: 'default-course.jpg'
  },
  emi_option: {
    type: String,
    enum: ['none', '3 months', '6 months'],
    default: 'none',
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

courseSchema.plugin(mongoosePaginate);

module.exports = mongoose.models.Course || mongoose.model("Course", courseSchema);
