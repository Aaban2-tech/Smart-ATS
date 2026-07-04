// ==================== SMART ATS - FRONTEND ENGINE ====================

const BACKEND_URL = 'http://localhost:5000/api'; // Apnay Node.js backend port ke mutabiq change kar lein

// DOM Elements Picking
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('file-input');
const fileListContainer = document.getElementById('file-list-container');
const fileList = document.getElementById('file-list');
const processBtn = document.getElementById('process-btn');
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
const candidatesTableBody = document.getElementById('candidates-table-body');
const resultsCount = document.getElementById('results-count');
const totalCountBadge = document.getElementById('total-count');

// Store files in an array to easily manage/upload them
let selectedFiles = [];

// ==================== 1. DRAG & DROP HANDLING ====================

dropzone.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', (e) => {
    addFilesToArray(e.target.files);
});

dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.style.borderColor = '#6366f1';
    dropzone.style.backgroundColor = 'rgba(99, 102, 241, 0.03)';
});

dropzone.addEventListener('dragleave', () => {
    dropzone.style.borderColor = '#374151';
    dropzone.style.backgroundColor = '#030712';
});

dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.style.borderColor = '#374151';
    dropzone.style.backgroundColor = '#030712';
    addFilesToArray(e.dataTransfer.files);
});

function addFilesToArray(files) {
    if (files.length === 0) return;
    
    // Multiple files append karna array mein
    Array.from(files).forEach(file => {
        // Double files checking to avoid duplicates
        if (!selectedFiles.some(f => f.name === file.name && f.size === file.size)) {
            selectedFiles.push(file);
        }
    });
    
    renderSelectedFiles();
}

// Render selected tokens in UI
function renderSelectedFiles() {
    if (selectedFiles.length > 0) {
        fileListContainer.classList.remove('hidden');
        fileList.innerHTML = '';
        selectedFiles.forEach((file, index) => {
            fileList.innerHTML += `
                <div class="flex justify-between items-center bg-[#030712] border border-[#1f2937] p-2.5 rounded-lg mb-1.5 text-sm">
                    <span class="truncate pr-4">${file.name}</span>
                    <span onclick="removeFile(${index})" style="color: #ef4444; cursor: pointer; font-weight: bold; font-size: 12px;">Remove</span>
                </div>
            `;
        });
    } else {
        fileListContainer.classList.add('hidden');
    }
}

function removeFile(index) {
    selectedFiles.splice(index, 1);
    renderSelectedFiles();
}

// ==================== 2. PROCESS & RANK FILES (UPLOAD) ====================

processBtn.addEventListener('click', async () => {
    if (selectedFiles.length === 0) {
        alert('Please select or drop at least one resume first.');
        return;
    }

    const jdText = document.getElementById('jd-input').value;
    
    // Multi-part form data processing for files
    const formData = new FormData();
    selectedFiles.forEach(file => {
        formData.append('resumes', file);
    });
    formData.append('jobDescription', jdText);

    // UI Loading State Change
    processBtn.innerText = 'Processing Files...';
    processBtn.disabled = true;
    processBtn.style.opacity = '0.6';

    try {
        const response = await fetch(`${BACKEND_URL}/resumes/upload`, {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (response.ok) {
            alert('All resumes processed and ranked successfully!');
            selectedFiles = []; // Reset list
            renderSelectedFiles();
            document.getElementById('jd-input').value = ''; // Reset JD
            
            // Render the ranked candidates in table directly
            updateCandidatesTable(data.candidates);
            updateGlobalStats();
        } else {
            alert(`Error: ${data.message || 'Something went wrong.'}`);
        }
    } catch (error) {
        console.error('Upload Error:', error);
        alert('Could not connect to the backend server.');
    } finally {
        processBtn.innerText = 'Process & Rank Resumes';
        processBtn.disabled = false;
        processBtn.style.opacity = '1';
    }
});

// ==================== 3. SMART SKILL SEARCH ====================

searchBtn.addEventListener('click', async () => {
    const query = searchInput.value.trim();
    if (!query) {
        alert('Please enter some skills to search (e.g. Node.js, React).');
        return;
    }

    try {
        const response = await fetch(`${BACKEND_URL}/resumes/search?skills=${encodeURIComponent(query)}`);
        const data = await response.json();

        if (response.ok) {
            updateCandidatesTable(data.candidates);
        } else {
            alert(`Search Error: ${data.message}`);
        }
    } catch (error) {
        console.error('Search Error:', error);
        alert('Failed to execute search query.');
    }
});

// Optional: Enter key listener for search input
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') searchBtn.click();
});

// ==================== 4. DOM INJECTION FUNCTIONS ====================

function updateCandidatesTable(candidates) {
    if (!candidates || candidates.length === 0) {
        candidatesTableBody.innerHTML = `
            <tr>
                <td colspan="3" class="text-center empty-text" style="color: #6b7280; padding: 48px 0;">
                    No candidates matched the current criteria.
                </td>
            </tr>
        `;
        resultsCount.innerText = '0 Found';
        return;
    }

    resultsCount.innerText = `${candidates.length} Found`;
    candidatesTableBody.innerHTML = ''; // Reset empty message

    candidates.forEach(candidate => {
        // Dynamically style based on score intensity
        let scoreColor = '#6b7280'; // fallback
        if (candidate.matchScore >= 80) scoreColor = '#22c55e'; // Green
        else if (candidate.matchScore >= 50) scoreColor = '#eab308'; // Yellow
        else if (candidate.matchScore > 0) scoreColor = '#ef4444'; // Red

        // Join arrays if skills came as array, or fallback if string
        const displayedSkills = Array.isArray(candidate.skills) 
            ? candidate.skills.join(', ') 
            : candidate.skills || 'None detected';

        candidatesTableBody.innerHTML += `
            <tr>
                <td style="font-weight: 600; color: #ffffff;">${candidate.name}</td>
                <td class="text-center" style="color: ${scoreColor}; font-weight: 700; font-size: 15px;">
                    ${candidate.matchScore}%
                </td>
                <td style="color: #94a3b8; max-width: 400px; class="truncate">${displayedSkills}</td>
            </tr>
        `;
    });
}

async function updateGlobalStats() {
    try {
        const response = await fetch(`${BACKEND_URL}/resumes/stats`);
        const data = await response.json();
        if(response.ok && data.total !== undefined) {
            totalCountBadge.innerText = data.total;
        }
    } catch (e) {
        console.log('Stats fetch failed silently.');
    }
}

// Initial count load when browser boots
updateGlobalStats();