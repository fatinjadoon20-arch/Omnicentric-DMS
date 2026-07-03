import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export type PDFExportOptions = {
  title: string;
  subtitle?: string;
  filename?: string;
  head: string[][];
  body: (string | number)[][];
  foot?: (string | number)[][];
  stats?: { label: string; value: string }[];
  orientation?: "portrait" | "landscape";
};

export function exportToPDF({
  title,
  subtitle = "Global Financial & Operational Statement",
  filename = "report.pdf",
  head,
  body,
  foot,
  stats = [],
  orientation = "landscape"
}: PDFExportOptions) {
  const doc = new jsPDF({
    orientation,
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Letterhead styling
  doc.setFont("Helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text("OMNICENTRIC DMS", 14, 18);

  doc.setFont("Helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105);
  doc.text(title, 14, 25);

  if (subtitle) {
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(subtitle, 14, 30);
  }

  // Right-aligned stats / date
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated: ${new Date().toISOString().replace("T", " ").slice(0, 16)}`, pageWidth - 14, 18, { align: "right" });

  stats.forEach((stat, idx) => {
    doc.setFont("Helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(`${stat.label}: ${stat.value}`, pageWidth - 14, 24 + idx * 5, { align: "right" });
  });

  const startY = Math.max(35, 24 + stats.length * 5 + 5);

  // Header divider line
  doc.setDrawColor(226, 232, 240);
  doc.line(14, startY - 3, pageWidth - 14, startY - 3);

  autoTable(doc, {
    startY,
    head,
    body,
    foot,
    theme: "striped",
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
      halign: "left"
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 41, 59]
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      fontSize: 8.5
    },
    styles: {
      cellPadding: 2.5,
      overflow: "linebreak"
    }
  });

  doc.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}
