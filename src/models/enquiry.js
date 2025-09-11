const mongoose = require('mongoose');
const mongoosePaginate = require('mongoose-paginate-v2');
const enquirySchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true
    },
    mobile: {
        type: String,
        required: true
    },
    courseID: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: true
    },
    courseName: {
        type: String,
        required: true
    },
    date: {
        type: Date,
        required: true
    },
    comments: {
        type: String
    },
    time:{
        type:String
    },
    status: {
        type: String,
        enum: ['enquired', 'interested', 'not_interested', 'enrolled'],
        default: 'enquired'
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

enquirySchema.plugin(mongoosePaginate);

module.exports = mongoose.models.Enquiry || mongoose.model('Enquiry', enquirySchema);