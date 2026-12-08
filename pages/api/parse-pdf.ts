import type { NextApiRequest, NextApiResponse } from 'next';
import pdf from 'pdf-parse';

export const config = {
  api: {
    bodyParser: false,
    sizeLimit: '50mb',
  },
};

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const MAX_PAGES = 100;
const MAX_TEXT_LENGTH = 50000;

class PayloadTooLargeError extends Error {
  constructor() {
    super('Maximum file size is 50MB');
    this.name = 'PayloadTooLargeError';
  }
}

function sanitizeFileName(raw: string): string {
  const base = raw.split(/[/\\]/).pop() || 'document.pdf';
  const cleaned = base.replace(/[\x00-\x1f\x7f]/g, '').trim();
  return (cleaned || 'document.pdf').slice(0, 120);
}

async function readRawBody(req: NextApiRequest): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  return await new Promise((resolve, reject) => {
    let settled = false;

    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_FILE_SIZE) {
        settled = true;
        req.destroy();
        reject(new PayloadTooLargeError());
        return;
      }
      chunks.push(Buffer.from(chunk));
    });

    req.on('end', () => {
      if (!settled) {
        settled = true;
        resolve(Buffer.concat(chunks));
      }
    });

    req.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const contentType = req.headers['content-type'] || '';
    const fileNameHeader = req.headers['x-file-name'];
    const rawHeader = Array.isArray(fileNameHeader)
      ? fileNameHeader[0]
      : fileNameHeader || 'document.pdf';
    let decodedName = rawHeader;
    try {
      decodedName = decodeURIComponent(rawHeader);
    } catch {
      // keep rawHeader if malformed encoding
    }
    const fileName = sanitizeFileName(decodedName);

    if (typeof contentType === 'string' && !contentType.includes('pdf')) {
      return res
        .status(400)
        .json({ error: 'Invalid content type', message: 'Expected application/pdf' });
    }

    const buffer = await readRawBody(req);
    if (!buffer || buffer.length === 0) {
      return res
        .status(400)
        .json({ error: 'Empty body', message: 'No file data received' });
    }

    // Verify PDF magic bytes (%PDF-)
    if (buffer.length < 5 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      return res
        .status(400)
        .json({ error: 'Invalid PDF', message: 'Uploaded file is not a valid PDF document' });
    }

    const data = await pdf(buffer);

    if (!data.text || data.text.trim().length === 0) {
      return res.status(400).json({
        error: 'PDF Error',
        message: 'PDF appears password protected or contains no extractable text',
        type: 'password_protected',
      });
    }

    if (data.numpages > MAX_PAGES) {
      return res.status(413).json({
        error: 'Too many pages',
        message: `PDF has ${data.numpages} pages, max is ${MAX_PAGES}`,
        type: 'too_large',
      });
    }

    let text = data.text;
    if (text.length > MAX_TEXT_LENGTH) {
      text = text.substring(0, MAX_TEXT_LENGTH) + '\n\n[Content truncated due to length]';
    }

    return res.status(200).json({
      fileName,
      text,
      pages: data.numpages,
      info: {
        title: (data.info as any)?.Title,
        author: (data.info as any)?.Author,
        subject: (data.info as any)?.Subject,
        creator: (data.info as any)?.Creator,
        producer: (data.info as any)?.Producer,
        creationDate: (data.info as any)?.CreationDate || undefined,
        modDate: (data.info as any)?.ModDate || undefined,
      },
    });
  } catch (error: any) {
    if (error instanceof PayloadTooLargeError) {
      return res
        .status(413)
        .json({ error: 'File too large', message: 'Maximum file size is 50MB' });
    }
    const msg = error?.message || '';
    const isInvalid = msg.includes('Invalid PDF');
    return res.status(isInvalid ? 400 : 500).json({
      error: isInvalid ? 'Invalid PDF' : 'Parse error',
      message: isInvalid ? 'Invalid PDF file format' : 'Failed to parse PDF file',
    });
  }
}
