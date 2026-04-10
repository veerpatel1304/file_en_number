import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fs from 'fs/promises';

async function generatePDF1() {
  const pdfDoc = await PDFDocument.create();
  const timesRomanFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  
  const page1 = pdfDoc.addPage([600, 800]);
  
  // Simulated Header
  page1.drawLine({
    start: { x: 50, y: 750 },
    end: { x: 550, y: 750 },
    thickness: 1,
    color: rgb(0, 0, 0),
  });
  
  page1.drawText('ENROLLMENT NO.:230240413107006', {
    x: 50,
    y: 735,
    size: 12,
    font: timesRomanFont,
    color: rgb(0, 0, 0),
  });
  
  page1.drawText('Page | 1', {
    x: 500,
    y: 735,
    size: 10,
    font: timesRomanFont,
    color: rgb(0.5, 0.5, 0.5),
  });

  // Body content
  page1.drawText('This is a test document with the enrollment number in the header.', {
    x: 50,
    y: 600,
    size: 15,
  });

  const pdfBytes = await pdfDoc.save();
  await fs.writeFile('test_header_format.pdf', pdfBytes);
  console.log('Created test_header_format.pdf');
}

async function generatePDF2() {
  const pdfDoc = await PDFDocument.create();
  
  const page = pdfDoc.addPage([500, 500]);
  
  page.drawText('Student Report Card', { x: 150, y: 450, size: 20 });
  
  // Mixed text in the middle of the page
  page.drawText('Name: Jane Doe', { x: 50, y: 400, size: 14 });
  page.drawText('Enrollment Number: 190410107001 (Active)', { x: 50, y: 370, size: 14 });
  page.drawText('Course: Computer Science', { x: 50, y: 340, size: 14 });

  const pdfBytes = await pdfDoc.save();
  await fs.writeFile('test_middle_page.pdf', pdfBytes);
  console.log('Created test_middle_page.pdf');
}

async function generatePDF3() {
  const pdfDoc = await PDFDocument.create();
  
  // A multi-page document
  for(let i=1; i<=3; i++) {
    const page = pdfDoc.addPage([400, 600]);
    page.drawText(`Multi-page document - Page ${i}`, { x: 50, y: 550, size: 16 });
    
    // Bottom footer
    page.drawText('ID: 999888777', { x: 50, y: 50, size: 10 });
  }

  const pdfBytes = await pdfDoc.save();
  await fs.writeFile('test_multipage_footer.pdf', pdfBytes);
  console.log('Created test_multipage_footer.pdf');
}

async function run() {
  await generatePDF1();
  await generatePDF2();
  await generatePDF3();
  console.log("All test PDFs generated successfully!");
}

run().catch(console.error);
