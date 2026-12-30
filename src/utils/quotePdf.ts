import { jsPDF } from 'jspdf';
import { formatGBP, type RoofFinish } from '../data/roofData';

export interface BrandedQuotePayload {
  clientName?: string;
  clientEmail?: string;
  clientPhone?: string;
  postcode?: string;
  areaSqm: number;
  materialLabel: string;
  timescaleLabel: string;
  lowRate: number;
  highRate: number;
  multiplier: number;
  lowTotal: number;
  highTotal: number;
  selectedFinish?: RoofFinish;
  environmentName?: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [47, 53, 62];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function generateBrandedQuotePdf(payload: BrandedQuotePayload): string {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 16;

  const refCode = `SWQ-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const issuedDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const validUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // --- 1. LUXURY OBSIDIAN + CHAMPAGNE GOLD HEADER BANNER ---
  doc.setFillColor(11, 15, 25); // #0b0f19
  doc.rect(0, 0, pageW, 44, 'F');
  doc.setFillColor(245, 158, 11); // #f59e0b accent bar
  doc.rect(0, 44, pageW, 1.8, 'F');

  // Minimal geometric SW pitched roof emblem
  doc.setDrawColor(245, 158, 11);
  doc.setLineWidth(1.1);
  doc.line(margin, 25, margin + 8, 14);
  doc.line(margin + 8, 14, margin + 16, 25);
  doc.line(margin + 3, 25, margin + 13, 25);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(245, 158, 11);
  doc.text('SW', margin + 21, 22);
  const swWidth = doc.getTextWidth('SW ');
  doc.setTextColor(255, 255, 255);
  doc.text('Developers', margin + 21 + swWidth, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(200, 208, 222);
  doc.text('ARCHITECTURAL ROOFING DIVISION  |  SURREY & LONDON', margin + 21, 28.5);

  // Right-side quote badge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(245, 158, 11);
  doc.text('INDICATIVE ROOF QUOTE', pageW - margin, 18, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(226, 232, 240);
  doc.text(`Ref: ${refCode}`, pageW - margin, 24, { align: 'right' });
  doc.text(`Issued: ${issuedDate}`, pageW - margin, 29.5, { align: 'right' });
  doc.text(`Valid Until: ${validUntil}`, pageW - margin, 35, { align: 'right' });

  // --- 2. PREPARED FOR + PROJECT SUMMARY CARDS ---
  let y = 55;
  const colW = (pageW - margin * 2 - 8) / 2;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, colW, 34, 3, 3, 'FD');
  doc.roundedRect(margin + colW + 8, y, colW, 34, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(180, 83, 9);
  doc.text('PREPARED FOR', margin + 5, y + 7);
  doc.text('PROPERTY SPECIFICATION', margin + colW + 13, y + 7);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(11, 15, 25);
  doc.text(payload.clientName?.trim() || 'Valued Homeowner', margin + 5, y + 14.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    payload.postcode?.trim() ? `Postcode: ${payload.postcode.trim().toUpperCase()}` : 'Postcode: To be confirmed on survey',
    margin + 5,
    y + 20.5
  );
  doc.text(
    payload.clientPhone?.trim() || payload.clientEmail?.trim() || 'Contact: 020 7946 0921 (Survey Desk)',
    margin + 5,
    y + 26.5
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(11, 15, 25);
  doc.text(`${payload.areaSqm} sq m  ·  ${payload.materialLabel}`, margin + colW + 13, y + 14.5, {
    maxWidth: colW - 10,
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Schedule: ${payload.timescaleLabel}`, margin + colW + 13, y + 21.5);
  if (payload.environmentName) {
    doc.text(`Preview Context: ${payload.environmentName}`, margin + colW + 13, y + 27.5);
  }

  // --- 3. SELECTED 3D ROOF FINISH SWATCH BAND ---
  y += 42;
  if (payload.selectedFinish) {
    doc.setFillColor(18, 24, 38); // #121826
    doc.roundedRect(margin, y, pageW - margin * 2, 24, 3, 3, 'F');
    const [sr, sg, sb] = hexToRgb(payload.selectedFinish.color);
    doc.setFillColor(sr, sg, sb);
    doc.setDrawColor(245, 158, 11);
    doc.setLineWidth(0.7);
    doc.circle(margin + 12, y + 12, 6.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(245, 158, 11);
    doc.text('SELECTED 3D ROOF FINISH', margin + 23, y + 8);
    doc.setFontSize(11.5);
    doc.setTextColor(255, 255, 255);
    doc.text(payload.selectedFinish.name, margin + 23, y + 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text(
      `${payload.selectedFinish.family}  |  ${payload.selectedFinish.lifespan}  |  ${payload.selectedFinish.grade}`,
      margin + 23,
      y + 19.5
    );
    y += 32;
  }

  // --- 4. ITEMISED COST ESTIMATE TABLE ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(11, 15, 25);
  doc.text('Itemised Guide Estimate Breakdown', margin, y);
  y += 4;

  const tableW = pageW - margin * 2;
  doc.setFillColor(11, 15, 25);
  doc.rect(margin, y, tableW, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(245, 158, 11);
  doc.text('DESCRIPTION', margin + 4, y + 6);
  doc.text('QTY / BASIS', margin + 98, y + 6);
  doc.text('LOW EST.', margin + 132, y + 6);
  doc.text('HIGH EST.', pageW - margin - 4, y + 6, { align: 'right' });
  y += 9;

  const materialsLow = Math.round(payload.areaSqm * payload.lowRate * payload.multiplier);
  const materialsHigh = Math.round(payload.areaSqm * payload.highRate * payload.multiplier);
  const scaffoldCost = Math.round(1800 * payload.multiplier);
  const contingencyHigh = Math.round(1200 * payload.multiplier);

  const rows: Array<[string, string, string, string]> = [
    [
      `${payload.materialLabel} Supply & Fix`,
      `${payload.areaSqm} sq m`,
      formatGBP(materialsLow),
      formatGBP(materialsHigh),
    ],
    [
      'Access Scaffolding & Waste Skip Hire',
      '1 Full Set',
      formatGBP(scaffoldCost),
      formatGBP(scaffoldCost),
    ],
    [
      'Breathable Membrane, Battens & Leadwork Allowance',
      'Included',
      'Included',
      formatGBP(contingencyHigh),
    ],
    [
      'Free Aerial Drone Survey & Photo Condition Report',
      'Complimentary',
      '£0',
      '£0',
    ],
  ];

  rows.forEach(([desc, qty, lo, hi], idx) => {
    doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
    doc.rect(margin, y, tableW, 11, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 11, pageW - margin, y + 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(desc, margin + 4, y + 6.8, { maxWidth: 88 });
    doc.setTextColor(71, 85, 105);
    doc.text(qty, margin + 98, y + 6.8);
    doc.setTextColor(15, 23, 42);
    doc.text(lo, margin + 132, y + 6.8);
    doc.text(hi, pageW - margin - 4, y + 6.8, { align: 'right' });
    y += 11;
  });

  // Total Estimate Highlight Bar
  y += 4;
  doc.setFillColor(11, 15, 25);
  doc.roundedRect(margin, y, tableW, 16, 2.5, 2.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(226, 232, 240);
  doc.text('INDICATIVE TOTAL GUIDE RANGE (EX. VAT)', margin + 5, y + 10);
  doc.setFontSize(14);
  doc.setTextColor(245, 158, 11);
  doc.text(
    `${formatGBP(payload.lowTotal)} – ${formatGBP(payload.highTotal)}`,
    pageW - margin - 5,
    y + 10.5,
    { align: 'right' }
  );

  // --- 5. GUARANTEES & INCLUDED WORKMANSHIP ---
  y += 26;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(11, 15, 25);
  doc.text('Included With Every SW Developers Installation', margin, y);
  y += 6;

  const inclusions = [
    '25-Year Written Workmanship Guarantee plus manufacturer warranties up to 50 years.',
    'Full strip-out, new breathable membrane, BS 5534 treated timber battens & dry-ridge system.',
    'Code 4/5 milled lead flashings around chimneys, abutments & valley gutters.',
    'Dedicated project manager, full public liability cover (£5m) & complete magnetic site clean-up.',
    'No-obligation fixed final quote issued within 48 hours of our free aerial drone inspection.',
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  for (const item of inclusions) {
    doc.setFillColor(245, 158, 11);
    doc.circle(margin + 2.2, y - 1.1, 1.1, 'F');
    doc.text(item, margin + 6.5, y);
    y += 6.2;
  }

  // --- 6. IMPORTANT NOTES & SIGNATURE LINE ---
  y += 8;
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, tableW, 24, 2.5, 2.5, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text('Important Estimate Notice', margin + 5, y + 6.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'This document provides an indicative guide estimate based on the measurements and material selection entered in our online calculator. Final fixed pricing is confirmed in writing following our free on-site aerial drone roof measurement and structural batten check. Valid for 30 days from issue.',
    margin + 5,
    y + 12,
    { maxWidth: tableW - 10, lineHeightFactor: 1.45 }
  );

  // --- 7. FOOTER ---
  doc.setFillColor(248, 250, 252);
  doc.rect(0, pageH - 18, pageW, 18, 'F');
  doc.setDrawColor(245, 158, 11);
  doc.setLineWidth(0.5);
  doc.line(0, pageH - 18, pageW, pageH - 18);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(11, 15, 25);
  doc.text('SW Developers  ·  Architectural Roofing Division', margin, pageH - 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    '24/7 Survey Desk: 020 7946 0921   |   Weybridge, Surrey & Greater London   |   www.swdevelopers.co.uk',
    pageW - margin,
    pageH - 10,
    { align: 'right' }
  );

  const fileName = `SW-Developers-Quote-${refCode}.pdf`;
  doc.save(fileName);
  return fileName;
}
