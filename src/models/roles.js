const mongoose = require('mongoose');

const rolesSchema = new mongoose.Schema({
    role:{enum:['admin','student','instructor'],required:true,unique:true}
});
module.exports = mongoose.model('Role', rolesSchema);