module.exports = function generateEnrolmentId() {
  return 'ENR-' + Date.now().toString().slice(-6);
};
