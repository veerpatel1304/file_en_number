import './style.css';
import { createIcons, FileText, UploadCloud, Search, Edit3, Zap, Check, Download, X, FileCheck, ShieldCheck, Layout } from 'lucide';
import { processPDF } from './pdf-handler.js';

// Global error handling for easier debugging
window.onerror = function(message, source, lineno, colno, error) {
  alert(`Global Error: ${message}\nAt: ${source}:${lineno}`);
};

window.onunhandledrejection = function(event) {
  alert(`Unhandled Promise Rejection: ${event.reason}`);
};

// Initialize icons
createIcons({
  icons: { FileText, UploadCloud, Search, Edit3, Zap, Check, Download, X, FileCheck, ShieldCheck, Layout }
});

// State
let selectedFile = null;
let processedBlob = null;

console.log("PDF Enrollment Updater initialized.");

// Elements
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const browseBtn = document.getElementById('browse-btn');
const filePreview = document.getElementById('file-preview');
const filenameSpan = document.getElementById('filename');
const removeFileBtn = document.getElementById('remove-file');
const oldEnrollmentInput = document.getElementById('old-enrollment');
const newEnrollmentInput = document.getElementById('new-enrollment');
const processBtn = document.getElementById('process-btn');
const progressOverlay = document.getElementById('progress-overlay');
const progressBar = document.getElementById('progress-bar');
const progressText = document.getElementById('progress-text');
const resultSection = document.getElementById('result-section');
const downloadBtn = document.getElementById('download-btn');
const resetBtn = document.getElementById('reset-btn');

// Events
dropZone.addEventListener('click', () => fileInput.click());
browseBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  fileInput.click();
});

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  const files = e.dataTransfer.files;
  if (files.length > 0 && files[0].type === 'application/pdf') {
    handleFileSelect(files[0]);
  }
});

fileInput.addEventListener('change', (e) => {
  if (e.target.files.length > 0) {
    handleFileSelect(e.target.files[0]);
  }
});

removeFileBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  selectedFile = null;
  filePreview.classList.add('hidden');
  fileInput.value = '';
  updateProcessButton();
});

[oldEnrollmentInput, newEnrollmentInput].forEach(input => {
  input.addEventListener('input', updateProcessButton);
});

processBtn.addEventListener('click', async () => {
  const oldVal = oldEnrollmentInput.value.trim();
  const newVal = newEnrollmentInput.value.trim();

  console.log("Process button clicked", { oldVal, newVal, selectedFile });

  if (!selectedFile || !newVal) {
    console.warn("Requirements not met for processing.");
    return;
  }

  try {
    showProgress(true);
    console.log("Starting PDF processing...");
    processedBlob = await processPDF(selectedFile, oldVal, newVal, (percent, text) => {
      progressBar.style.width = `${percent}%`;
      progressText.innerText = text;
      console.log(`Progress: ${percent}% - ${text}`);
    });

    console.log("Scanning finished. Processing results...");
    showProgress(false);
    
    // Auto-download the file immediately
    const url = URL.createObjectURL(processedBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `updated_${selectedFile.name}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // URL.revokeObjectURL(url); // Don't revoke yet so the button still works
    
    // Still show the result section for manual download / verification
    resultSection.classList.remove('hidden');
    document.querySelector('.tool-section').classList.add('hidden');
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    
    console.log("Success! File downloaded and UI shown.");
  } catch (error) {
    showProgress(false);
    console.error("Full Processing Error:", error);
    alert(`❌ Error during processing:\n${error.message}\n\nTechnical details: ${error.stack ? error.stack.split('\n')[0] : 'N/A'}`);
  }
});

downloadBtn.addEventListener('click', () => {
  if (!processedBlob) return;
  const url = URL.createObjectURL(processedBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `updated_${selectedFile.name}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});

resetBtn.addEventListener('click', () => {
  selectedFile = null;
  processedBlob = null;
  filePreview.classList.add('hidden');
  oldEnrollmentInput.value = '';
  newEnrollmentInput.value = '';
  resultSection.classList.add('hidden');
  document.querySelector('.tool-section').classList.remove('hidden');
  updateProcessButton();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// Helpers
function handleFileSelect(file) {
  selectedFile = file;
  filenameSpan.innerText = file.name;
  filePreview.classList.remove('hidden');
  updateProcessButton();
}

function updateProcessButton() {
  const isReady = selectedFile && newEnrollmentInput.value.trim() !== '';
  processBtn.disabled = !isReady;
}

function showProgress(show) {
  if (show) {
    progressOverlay.classList.remove('hidden');
    progressBar.style.width = '0%';
    progressText.innerText = 'Initializing...';
  } else {
    progressOverlay.classList.add('hidden');
  }
}
