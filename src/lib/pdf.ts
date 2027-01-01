import { jsPDF } from 'jspdf';
import type { Quotation, SiteBranding } from '../types';
import { formatDate } from './utils';

async function loadImageAsDataUrl(url: string): Promise<{ dataUrl: string; width: number; height: number } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.type.includes('svg')) return null; // jsPDF raster logo support is safest for PNG/JPG/WebP
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const dims = await new Promise<{ width: number; height: number }>((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth || 100, height: img.naturalHeight || 40 });
      img.onerror = () => resolve({ width: 100, height: 40 });
      img.src = dataUrl;
    });
    return { dataUrl, ...dims };
  } catch {
    return null;
  }
}

function pdfCurrency(amount: number, symbol: string): string {
  const safeSymbol = symbol === '₹' ? 'INR ' : `${symbol}`;
  return `${safeSymbol}${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0))}`;
}

export async function exportQuotationPdf(quotation: Quotation, branding: SiteBranding): Promise<void> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  const symbol = branding.currency_symbol || '₹';

  // Header band
  doc.setFillColor(12, 12, 14);
  doc.rect(0, 0, pageWidth, 128, 'F');

  let textStartX = margin;
  if (branding.logo_url) {
    const loaded = await loadImageAsDataUrl(branding.logo_url);
    if (loaded) {
      const targetH = 38;
      const ratio = loaded.width / loaded.height;
      const targetW = Math.min(120, targetH * ratio);
      const format = loaded.dataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(loaded.dataUrl, format, margin, 36, targetW, targetH);
      textStartX = margin + targetW + 14;
    }
  }

  // Brand name & tagline
  doc.setTextColor(245, 244, 240);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(branding.brand_name || 'UKG.MEDIA', textStartX, 54);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(180, 178, 170);
  doc.text(branding.tagline || 'Photography, Videography & Reels', textStartX, 72);

  // Right side Quotation metadata
  doc.setTextColor(212, 155, 62);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('QUOTATION', pageWidth - margin, 46, { align: 'right' });
  doc.setTextColor(245, 244, 240);
  doc.setFontSize(13);
  doc.text(quotation.quote_number, pageWidth - margin, 64, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(180, 178, 170);
  doc.text(`Issued: ${formatDate(quotation.created_at)}`, pageWidth - margin, 82, { align: 'right' });
  if (quotation.valid_until) {
    doc.text(`Valid Until: ${formatDate(quotation.valid_until)}`, pageWidth - margin, 96, { align: 'right' });
  }

  let y = 160;

  // Prepared For / From columns
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(120, 120, 120);
  doc.text('PREPARED FOR', margin, y);
  doc.text('FROM', pageWidth / 2 + 20, y);

  y += 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(20, 20, 22);
  doc.text(quotation.customer_name, margin, y);
  doc.text(branding.brand_name || 'UKG.MEDIA', pageWidth / 2 + 20, y);

  y += 15;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(80, 80, 86);
  if (quotation.customer_email) doc.text(quotation.customer_email, margin, y);
  if (branding.email) doc.text(branding.email, pageWidth / 2 + 20, y);
  y += 14;
  if (quotation.customer_phone) doc.text(quotation.customer_phone, margin, y);
  if (branding.phone) doc.text(branding.phone, pageWidth / 2 + 20, y);
  if (branding.location) {
    y += 14;
    doc.text(branding.location, pageWidth / 2 + 20, y);
  }

  y += 26;
  if (quotation.description) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(65, 65, 72);
    const lines = doc.splitTextToSize(quotation.description, contentWidth);
    doc.text(lines, margin, y);
    y += lines.length * 14 + 14;
  }

  // Table Header
  doc.setFillColor(242, 240, 235);
  doc.rect(margin, y, contentWidth, 26, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(40, 40, 45);
  doc.text('DESCRIPTION', margin + 10, y + 17);
  doc.text('QTY', pageWidth - margin - 180, y + 17, { align: 'right' });
  doc.text('RATE', pageWidth - margin - 105, y + 17, { align: 'right' });
  doc.text('AMOUNT', pageWidth - margin - 10, y + 17, { align: 'right' });
  y += 34;

  // Table Rows
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(35, 35, 40);
  for (const item of quotation.items) {
    if (y > 700) {
      doc.addPage();
      y = 50;
    }
    const descLines = doc.splitTextToSize(item.description || 'Service item', contentWidth - 220);
    doc.text(descLines, margin + 10, y + 10);
    doc.text(String(item.quantity), pageWidth - margin - 180, y + 10, { align: 'right' });
    doc.text(pdfCurrency(item.unit_price, symbol), pageWidth - margin - 105, y + 10, { align: 'right' });
    doc.text(pdfCurrency(item.total, symbol), pageWidth - margin - 10, y + 10, { align: 'right' });
    const rowHeight = Math.max(24, descLines.length * 14 + 10);
    doc.setDrawColor(230, 230, 230);
    doc.line(margin, y + rowHeight - 2, pageWidth - margin, y + rowHeight - 2);
    y += rowHeight;
  }

  // Summary Block
  y += 18;
  const labelX = pageWidth - margin - 180;
  const valX = pageWidth - margin - 10;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(80, 80, 86);
  doc.text('Subtotal', labelX, y);
  doc.text(pdfCurrency(quotation.subtotal, symbol), valX, y, { align: 'right' });
  y += 18;

  if (quotation.discount_amount > 0) {
    doc.text('Discount', labelX, y);
    doc.text(`- ${pdfCurrency(quotation.discount_amount, symbol)}`, valX, y, { align: 'right' });
    y += 18;
  }
  if (quotation.additional_charges > 0) {
    doc.text('Additional Charges', labelX, y);
    doc.text(pdfCurrency(quotation.additional_charges, symbol), valX, y, { align: 'right' });
    y += 18;
  }

  doc.setFillColor(12, 12, 14);
  doc.rect(labelX - 16, y - 6, pageWidth - margin - (labelX - 16), 30, 'F');
  doc.setTextColor(212, 155, 62);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('TOTAL', labelX, y + 13);
  doc.setTextColor(245, 244, 240);
  doc.text(pdfCurrency(quotation.total_amount, symbol), valX, y + 13, { align: 'right' });
  y += 48;

  // Terms
  if (quotation.terms) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.text('TERMS & CONDITIONS', margin, y);
    y += 15;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(80, 80, 86);
    const termLines = doc.splitTextToSize(quotation.terms, contentWidth);
    doc.text(termLines, margin, y);
  }

  // Footer
  doc.setFontSize(8.5);
  doc.setTextColor(145, 145, 150);
  doc.text(
    `Generated by ${branding.brand_name || 'UKG.MEDIA'} • ${branding.email || ''}`,
    pageWidth / 2,
    doc.internal.pageSize.getHeight() - 28,
    { align: 'center' }
  );

  doc.save(`${quotation.quote_number}-${quotation.customer_name.replace(/[^a-z0-9]+/gi, '-')}.pdf`);
}
