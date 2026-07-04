const mongoose = require('mongoose');

const candidateSchema = new mongoose.Schema({
    name: { type: String, required: true },
    rawText: { type: String, required: true },
    skills: [String],
    matchScore: { type: Number, default: 0 },
    uploadedAt: { type: Date, default: Date.now }
});

// MongoDB Text Search Index
candidateSchema.index({ rawText: 'text' });

module.exports = mongoose.model('Candidate', candidateSchema);