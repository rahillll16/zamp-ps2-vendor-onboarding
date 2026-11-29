import { createRequire } from 'module';
import path from 'path';

const require = createRequire(import.meta.url);
const defaultPdfParse = require('pdf-parse/lib/pdf-parse.js');

const SUPPORTED_TEXT_EXTS = new Set(['.txt', '.md', '.csv', '.json']);

/**
 * Extracts readable text from an uploaded PDF or plain-text buffer.
 */
export async function extractTextFromBuffer(
  buffer,
  filename = '',
  mimetype = '',
  pdfParserFn = defaultPdfParse
) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Uploaded file is empty or invalid.');
  }

  const ext = path.extname(filename).toLowerCase();
  const isPdf = mimetype === 'application/pdf' || ext === '.pdf';
  const isText =
    mimetype.startsWith('text/') ||
    mimetype === 'application/json' ||
    SUPPORTED_TEXT_EXTS.has(ext);

  if (isPdf) {
    const parsed = await pdfParserFn(buffer);
    const text = (parsed?.text || '').replace(/\s+\n/g, '\n').trim();
    return {
      text,
      sourceType: 'pdf',
      pageCount: parsed?.numpages || 1,
      charCount: text.length,
    };
  }

  if (isText) {
    const text = buffer.toString('utf-8').trim();
    return {
      text,
      sourceType: 'text',
      pageCount: 1,
      charCount: text.length,
    };
  }

  throw new Error(
    `Unsupported file type "${ext || mimetype}". Upload a .pdf or .txt document.`
  );
}