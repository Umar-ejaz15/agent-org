import "server-only";

const TEXT_FILE = /\.(txt|md|markdown|csv|tsv|json|html?)$/i;

/** Reads the text out of a PDF, Word, or plain text file. Returns an empty string when nothing can be read. */
export async function extractText(fileName: string, bytes: Uint8Array, maxChars = 12000): Promise<string> {
  try {
    if (/\.pdf$/i.test(fileName)) {
      const { extractText: pdfText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      const { text } = await pdfText(pdf, { mergePages: true });
      return clean(text, maxChars);
    }
    if (/\.docx$/i.test(fileName)) {
      const mammoth = await import("mammoth");
      const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
      return clean(value, maxChars);
    }
    if (/\.xlsx$/i.test(fileName)) {
      return clean(await xlsxToCsv(bytes), maxChars);
    }
    if (TEXT_FILE.test(fileName)) {
      return clean(new TextDecoder().decode(bytes), maxChars);
    }
  } catch (err) {
    console.warn(`[Attachments] could not read ${fileName}:`, err);
  }
  return "";
}

function clean(text: string, maxChars: number) {
  return text.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, maxChars);
}

export function isImageFile(fileName: string, mimeType = "") {
  return mimeType.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(fileName);
}

export function isReadableDocument(fileName: string) {
  return /\.(pdf|docx|xlsx)$/i.test(fileName) || TEXT_FILE.test(fileName);
}

/** Spreadsheets and CSVs are read in full, so the Analytics team can count every row. */
export function isTabularFile(fileName: string) {
  return /\.(csv|tsv|xlsx)$/i.test(fileName);
}

/** The first sheet of an Excel workbook as CSV text. */
async function xlsxToCsv(bytes: Uint8Array): Promise<string> {
  const ExcelJS = (await import("exceljs")).default;
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(Buffer.from(bytes) as unknown as ArrayBuffer);
  const sheet = book.worksheets[0];
  if (!sheet) return "";
  const lines: string[] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values = (row.values as unknown[]).slice(1).map((v) => {
      const cell =
        v && typeof v === "object" && "result" in (v as object)
          ? (v as { result: unknown }).result
          : v && typeof v === "object" && "text" in (v as object)
          ? (v as { text: unknown }).text
          : v instanceof Date
          ? v.toISOString().slice(0, 10)
          : v;
      const s = cell === null || cell === undefined ? "" : String(cell);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    });
    lines.push(values.join(","));
  });
  return lines.join("\n");
}
