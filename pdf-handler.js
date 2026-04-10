import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';

// Import worker via Vite's special syntax to ensure it works locally
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';

// Set up worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export async function processPDF(file, oldEnrollment, newEnrollment, onProgress) {
  try {
    console.log("processPDF started", { file: file.name, oldEnrollment, newEnrollment });
    const arrayBuffer = await file.arrayBuffer();
    console.log("ArrayBuffer loaded", arrayBuffer.byteLength);
  onProgress(5, "Analyzing PDF structure...");
  
  // Clone ArrayBuffer because pdf.js might transfer and detach the original buffer
  const arrayBufferForPdfJs = arrayBuffer.slice(0);
  
  let detectedEnrollment = oldEnrollment;
  if (!detectedEnrollment) {
    onProgress(5, "Auto-detecting enrollment number...");
    detectedEnrollment = await autoDetectEnrollment(arrayBufferForPdfJs);
    if (!detectedEnrollment) {
      throw new Error("Could not auto-detect the enrollment number. Please enter it manually in Step 2.");
    }
    console.log("Auto-detected enrollment Number: ", detectedEnrollment);
  }

  const locations = await findTextLocations(arrayBufferForPdfJs, detectedEnrollment, (pageIndex, totalPages) => {
    const percent = 5 + Math.floor((pageIndex / totalPages) * 35);
    onProgress(percent, `Scanning page ${pageIndex + 1} of ${totalPages}...`);
  });
  
  if (locations.length === 0) {
    throw new Error(`Enrollment number "${detectedEnrollment}" not found in the PDF.`);
  }

  // 2. Modify PDF using pdf-lib
  onProgress(40, "Loading PDF for modification...");
  const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  onProgress(60, "Replacing numbers...");
  
  for (const loc of locations) {
    const page = pages[loc.pageIndex];
    const { width, height } = page.getSize();
    
    // Convert PDF.js coordinates (bottom-left) to pdf-lib (bottom-left)
    // Actually both use bottom-left, but pdf.js coordinates might need scaling if viewport differs
    // Most PDFs use 72 DPI.
    
    // PDF.js transform[0] is the exact internal font size
    // We scale it down slightly so the Helvetica replacement doesn't look overly bold
    const fontSize = loc.fontSize * 0.95; 
    
    // We erase the ENTIRE text block that pdf.js found.
    // This perfectly prevents "leftover fragments" and solves overlap issues 
    // when the new number is longer/shorter than the old one.
    page.drawRectangle({
      x: loc.x,
      y: loc.y - (fontSize * 0.05), // A tiny bit of descent padding 
      width: loc.width + 4, // Erase the full block area
      height: fontSize * 0.85, // Cap-height
      color: rgb(1, 1, 1), 
    });

    // Replace the exact number within the string, and rewrite the whole line natively
    const replacedStr = loc.str.replace(detectedEnrollment, newEnrollment);

    // Draw the new, perfectly formatted line
    page.drawText(replacedStr, {
      x: loc.x,
      y: loc.y,
      size: fontSize,
      font: font,
      color: rgb(0, 0, 0),
    });
  }

  onProgress(90, "Saving updated document...");
  const pdfBytes = await pdfDoc.save();
  
  onProgress(100, "Done!");
  return new Blob([pdfBytes], { type: 'application/pdf' });
  } catch (err) {
    console.error("Error in processPDF:", err);
    throw err;
  }
}

async function findTextLocations(arrayBuffer, searchText, onStep) {
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const locations = [];
  const normalizedSearch = searchText.trim();

  for (let i = 1; i <= pdf.numPages; i++) {
    if (onStep) onStep(i - 1, pdf.numPages);
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    
    for (const item of textContent.items) {
      if (item.str.trim().includes(normalizedSearch)) {
        const x = item.transform[4];
        const y = item.transform[5];
        
        locations.push({
          pageIndex: i - 1,
          x: x,
          y: y,
          width: item.width,
          height: item.height,
          fontSize: Math.abs(item.transform[0]), // Extract accurate internal font scale
          str: item.str
        });
      }
    }
    // Clean up page resources to prevent memory bloat
    page.cleanup();
  }

  return locations;
}

async function autoDetectEnrollment(arrayBuffer) {
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
  const pdf = await loadingTask.promise;
  
  // Regex to find 9 to 16 digit numbers, optionally prefixed by keywords
  const regex = /(?:ENROLLMENT NO\.?|ID)?:?\s*([0-9]{9,16})/i;
  const broadRegex = /(?<!\d\.)\b(\d{9,16})\b(?!\.\d)/;

  // First pass: look closely for indicators like "Enrollment", "ID"
  for (let i = 1; i <= Math.min(pdf.numPages, 3); i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    for (const item of textContent.items) {
      const match = item.str.match(regex);
      if (match && match[1]) {
        page.cleanup();
        return match[1];
      }
    }
    page.cleanup();
  }

  // Second pass: just find the first long number (9-16 digits)
  for (let i = 1; i <= Math.min(pdf.numPages, 3); i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    for (const item of textContent.items) {
      const match = item.str.match(broadRegex);
      if (match && match[1]) {
        page.cleanup();
        return match[1];
      }
    }
    page.cleanup();
  }

  return null;
}
