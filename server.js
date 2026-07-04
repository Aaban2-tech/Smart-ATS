const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const resumeRoutes = require('./routes/resumeRoutes');

const app = express();

app.use(cors());
app.use(express.json());

// Routes Connection
app.use('/api/resumes', resumeRoutes);

// MongoDB Local Connection
mongoose.connect('mongodb://localhost:27017/smartats')
    .then(() => console.log('✔ MongoDB Connected locally.'))
    .catch(err => console.error('❌ Database Connection Error:', err));

const PORT = 5000;
app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));