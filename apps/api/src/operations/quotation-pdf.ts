import PDFDocument from 'pdfkit';
import type { QuoteSnapshot } from './operations.entities';

const devanagari = /[\u0900-\u097f]/;
const money = (paise: number) => `INR ${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function createQuotationPdf(snapshot: QuoteSnapshot, version: number): PDFKit.PDFDocument {
  const pdf = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `Caterly quotation v${version}`, Author: snapshot.tenantName } });
  pdf.registerFont('Devanagari', require.resolve('@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff'));
  const text = (value: string, size = 11) => {
    const segments = value.split(/([\u0900-\u097f\u200c\u200d]+(?:[\s\u0900-\u097f\u200c\u200d]*[\u0900-\u097f])+)/).filter(Boolean);
    for (const [index, fragment] of segments.entries()) {
      pdf.font(devanagari.test(fragment) ? 'Devanagari' : 'Helvetica').fontSize(size)
        .text(fragment, { continued: index < segments.length - 1 });
    }
  };

  pdf.fillColor('#452829');
  text(snapshot.tenantName, 25);
  text(`Quotation · Version ${version}`, 15);
  pdf.moveDown().fillColor('#202124');
  text(`Prepared for ${snapshot.customerName}`);
  text(`Event ${snapshot.eventDate} · ${snapshot.guestCount} guests`);
  text(`Valid until ${snapshot.validUntil}`);
  pdf.moveDown().moveTo(48, pdf.y).lineTo(547, pdf.y).strokeColor('#E5E7EB').stroke().moveDown();

  for (const line of snapshot.lines) {
    text(line.label, 13);
    text(`${line.quantity} × ${money(line.unitPaise)}   =   ${money(line.linePaise)}`);
    pdf.moveDown(0.6);
  }
  pdf.moveDown(0.5);
  text(`Subtotal  ${money(snapshot.subtotalPaise)}`);
  if (snapshot.discountPaise) text(`Discount  ${money(snapshot.discountPaise)}`);
  if (snapshot.taxBps) text(`Tax (${snapshot.taxBps / 100}%)  ${money(snapshot.taxPaise)}`);
  pdf.moveDown(0.5).fillColor('#452829');
  text(`Total  ${money(snapshot.totalPaise)}`, 17);

  if (snapshot.terms) {
    pdf.moveDown().fillColor('#202124');
    text('Terms', 13);
    text(snapshot.terms);
  }
  return pdf;
}
