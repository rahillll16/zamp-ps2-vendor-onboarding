import { describe, it, expect, vi } from 'vitest';
import { extractTextFromBuffer } from './docParser.js';

describe('extractTextFromBuffer', () => {
  it('extracts UTF-8 text from a .txt file buffer', async () => {
    const buf = Buffer.from('HDFC Bank Letter\nAccount Holder: Acme Cloud Pvt Ltd\n', 'utf-8');
    const result = await extractTextFromBuffer(buf, 'bank_letter.txt', 'text/plain');

    expect(result.sourceType).toBe('text');
    expect(result.text).toContain('Acme Cloud Pvt Ltd');
    expect(result.charCount).toBeGreaterThan(20);
  });

  it('extracts text from a PDF buffer using the PDF parser', async () => {
    const mockPdfParser = vi.fn().mockResolvedValue({
      text: 'GST Registration Certificate\nGSTIN: 29AABCU9603R1ZM  \n',
      numpages: 2,
    });
    const buf = Buffer.from('%PDF-1.4 fake pdf bytes');
    const result = await extractTextFromBuffer(
      buf,
      'gst_cert.pdf',
      'application/pdf',
      mockPdfParser
    );

    expect(mockPdfParser).toHaveBeenCalledOnce();
    expect(result.sourceType).toBe('pdf');
    expect(result.pageCount).toBe(2);
    expect(result.text).toContain('29AABCU9603R1ZM');
  });

  it('rejects unsupported file types', async () => {
    const buf = Buffer.from('fake image bytes');
    await expect(
      extractTextFromBuffer(buf, 'logo.png', 'image/png')
    ).rejects.toThrow(/Unsupported file type/);
  });

  it('rejects empty buffers', async () => {
    await expect(
      extractTextFromBuffer(Buffer.alloc(0), 'empty.txt', 'text/plain')
    ).rejects.toThrow(/empty or invalid/);
  });
});