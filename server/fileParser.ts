import zlib from 'node:zlib';

export interface UploadedFilePayload {
  name: string;
  mimeType: string;
  data: string; // data URL or base64 string
}

export function stripDataUrlPrefix(dataUrl: string): { mimeType?: string; base64: string } {
  const match = /^data:([^;]+);base64,(.*)$/s.exec(dataUrl);
  if (match) {
    return { mimeType: match[1], base64: match[2] };
  }
  return { base64: dataUrl };
}

/**
 * Lightweight, dependency-free ZIP entry extractor for DOCX/PPTX XML text.
 * Supports stored (method 0) and deflate (method 8) ZIP entries using Node's built-in zlib.
 */
function extractXmlTextsFromZip(buffer: Buffer, entryFilter: (filename: string) => boolean): string[] {
  const results: string[] = [];
  // Locate End of Central Directory (EOCD) signature 0x06054b50
  const maxCommentLen = Math.min(buffer.length, 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= buffer.length - maxCommentLen && i >= 0; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return results;

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);

  let offset = centralDirOffset;
  for (let i = 0; i < totalEntries && offset + 46 <= buffer.length; i++) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) break;

    const compressionMethod = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const fileNameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);

    const fileName = buffer.subarray(offset + 46, offset + 46 + fileNameLen).toString('utf8');
    offset += 46 + fileNameLen + extraLen + commentLen;

    if (!entryFilter(fileName)) continue;
    if (localHeaderOffset + 30 > buffer.length) continue;
    if (buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;

    const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) continue;

    const compressedData = buffer.subarray(dataStart, dataEnd);
    try {
      let xmlBuffer: Buffer;
      if (compressionMethod === 0) {
        xmlBuffer = compressedData;
      } else if (compressionMethod === 8) {
        xmlBuffer = zlib.inflateRawSync(compressedData);
      } else {
        continue;
      }
      const xml = xmlBuffer.toString('utf8');
      const cleaned = xml
        .replace(/<\/w:p>|<\/a:p>|<w:br\/>|<a:br\/>/g, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      if (cleaned) results.push(cleaned);
    } catch {
      // Skip malformed zip entry
    }
  }

  return results;
}

export type ParsedStudyInput =
  | { kind: 'inlineData'; mimeType: string; base64: string; name: string }
  | { kind: 'text'; text: string; name: string };

const DIRECT_MULTIMODAL_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

export function parseUploadedStudyFile(file: UploadedFilePayload): ParsedStudyInput {
  const { mimeType: inferredMime, base64 } = stripDataUrlPrefix(file.data);
  const mimeType = (file.mimeType || inferredMime || 'application/octet-stream').toLowerCase();
  const lowerName = file.name.toLowerCase();

  if (DIRECT_MULTIMODAL_MIME_TYPES.has(mimeType) || lowerName.endsWith('.pdf')) {
    return {
      kind: 'inlineData',
      mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : lowerName.endsWith('.pdf') ? 'application/pdf' : mimeType,
      base64,
      name: file.name,
    };
  }

  const buffer = Buffer.from(base64, 'base64');

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lowerName.endsWith('.docx')
  ) {
    const sections = extractXmlTextsFromZip(buffer, (entry) => entry === 'word/document.xml');
    const text = sections.join('\n\n').slice(0, 60000);
    if (!text) {
      throw new Error('Could not extract readable text from the uploaded DOCX file.');
    }
    return { kind: 'text', text, name: file.name };
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
    lowerName.endsWith('.pptx')
  ) {
    const slides = extractXmlTextsFromZip(
      buffer,
      (entry) => /^ppt\/slides\/slide\d+\.xml$/.test(entry)
    );
    const text = slides.map((s, idx) => `Slide ${idx + 1}:\n${s}`).join('\n\n').slice(0, 60000);
    if (!text) {
      throw new Error('Could not extract readable text from the uploaded PPTX file.');
    }
    return { kind: 'text', text, name: file.name };
  }

  if (
    mimeType.startsWith('text/') ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.md') ||
    lowerName.endsWith('.csv') ||
    lowerName.endsWith('.json')
  ) {
    const text = buffer.toString('utf8').slice(0, 60000).trim();
    if (!text) {
      throw new Error('The uploaded text file appears to be empty.');
    }
    return { kind: 'text', text, name: file.name };
  }

  throw new Error(
    'Unsupported file format. Please upload a PDF, DOCX, PPTX, TXT, Markdown, or image (PNG/JPG) file.'
  );
}
