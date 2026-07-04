const express = require('express');
const router = express.Router();
const multer = require('multer');
const PDFParser = require('pdf2json'); // Standard backend-friendly pdf parser
const stringSimilarity = require('string-similarity');
const Candidate = require('../models/Candidate');

const upload = multer({ storage: multer.memoryStorage() });

// Local skills dictionary
function parseSkillsLocally(text) {
    const commonSkills = ['javascript', 'node.js', 'react', 'mongodb', 'express', 'python', 'django', 'flask', 'mysql', 'postgresql', 'java', 'aws', 'docker', 'kubernetes', 'html', 'css', 'git'];
    const textLower = text.toLowerCase();
    return commonSkills.filter(skill => textLower.includes(skill));
}

// Helper function to extract text from PDF buffer using pdf2json
function extractTextFromPdfBuffer(buffer) {
    return new Promise((resolve, reject) => {
        const pdfParser = new PDFParser(null, 1); // 1 means suppress raw text formatting, gives pure strings
        
        pdfParser.on("pdfParser_dataError", errData => reject(errData.parserError));
        pdfParser.on("pdfParser_dataReady", pdfData => {
            // pdfParser.getRawTextContent() directly returns full extracted text strings
            resolve(pdfParser.getRawTextContent());
        });

        pdfParser.parseBuffer(buffer);
    });
}

// ROUTE: BULK UPLOAD & RANKING (Purana data delete karne ke sath)
router.post('/upload', upload.array('resumes'), async (req, res) => {
    try {
        const files = req.files;
        const jobDescription = req.body.jobDescription || "";
        const jdLower = jobDescription.toLowerCase();
        
        if (!files || files.length === 0) {
            return res.status(400).json({ message: 'No files uploaded.' });
        }

        // ==========================================
        // 🔥 CRITICAL FIX: Naya batch upload karne se pehle 
        // database ka purana saara data saaf (delete) karein.
        // ==========================================
        await Candidate.deleteMany({}); 
        console.log("🗑 Previous database data wiped out successfully.");

        const savedCandidates = [];

        for (let file of files) {
            let extractedText = "";

            if (file.mimetype === 'application/pdf') {
                try {
                    extractedText = await extractTextFromPdfBuffer(file.buffer);
                } catch (pdfError) {
                    console.error(`Failed parsing PDF ${file.originalname}:`, pdfError);
                    extractedText = ""; 
                }
            } else {
                extractedText = file.buffer.toString('utf-8');
            }

            let score = 0;
            if (jdLower.trim() !== "" && extractedText.trim() !== "") {
                const similarity = stringSimilarity.compareTwoStrings(jdLower, extractedText.toLowerCase());
                score = parseFloat((similarity * 100).toFixed(2));
            }

            const detectedSkills = parseSkillsLocally(extractedText);

            const newCandidate = await Candidate.create({
                name: file.originalname,
                rawText: extractedText,
                skills: detectedSkills,
                matchScore: score
            });

            savedCandidates.push(newCandidate);
        }

        savedCandidates.sort((a, b) => b.matchScore - a.matchScore);
        res.status(200).json({ candidates: savedCandidates });

    } catch (error) {
        console.error("Error Processing File:", error);
        res.status(500).json({ message: 'Error processing files on server.' });
    }
});
// ROUTE: SMART SKILL SEARCH
router.get('/search', async (req, res) => {
    try {
        const searchSkills = req.query.skills;
        if (!searchSkills) {
            return res.status(400).json({ message: 'Search query is empty.' });
        }

        const matchedCandidates = await Candidate.find(
            { $text: { $search: searchSkills } },
            { score: { $meta: "textScore" } }
        ).sort({ score: { $meta: "textScore" } });

        const formattedCandidates = matchedCandidates.map(c => ({
            name: c.name,
            skills: c.skills,
            matchScore: Math.min(Math.round(c._doc.score * 20), 100)
        }));

        res.status(200).json({ candidates: formattedCandidates });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Search execution failed.' });
    }
});

// ROUTE: GLOBAL STATS
router.get('/stats', async (req, res) => {
    try {
        const total = await Candidate.countDocuments();
        res.status(200).json({ total });
    } catch (e) {
        res.status(500).json({ total: 0 });
    }
});

module.exports = router;