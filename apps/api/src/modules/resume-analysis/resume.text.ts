import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import { AppError } from '../../common/errors/AppError';

/** Fewer characters than this means a scanned page or an empty file. */
const MIN_CHARACTERS = 100;

export async function extractResumeText(content: Buffer, fileName: string): Promise<string> {
  const text = (await readText(content, fileName.toLowerCase())).replace(/\n{3,}/g, '\n\n').trim();
  if (text.length < MIN_CHARACTERS) {
    throw new AppError('No readable text was found in this resume. It may be a scanned image.', 422);
  }
  return text;
}

async function readText(content: Buffer, fileName: string): Promise<string> {
  if (fileName.endsWith('.docx')) {
    return (await mammoth.extractRawText({ buffer: content })).value;
  }
  if (!fileName.endsWith('.pdf')) {
    throw new AppError('Only PDF and DOCX resumes can be analyzed', 422);
  }
  const parser = new PDFParse({ data: content });
  try {
    return (await parser.getText({ pageJoiner: '' })).text;
  } finally {
    await parser.destroy();
  }
}
