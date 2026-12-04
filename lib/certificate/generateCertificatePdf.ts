import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import type PDFKit from 'pdfkit';
import sharp from 'sharp';
export {
  buildCertificateDescription,
  formatCertificateDate,
} from '@/lib/certificate/certificateCopy';

/** Where the background is looked for, in order (for the error message). */
const CERTIFICATE_BACKGROUND_LOCATIONS =
  'assets/certificates/certificate-background.webp | public/media/certificate-background.webp';

const NAME_FONT = path.join(
  process.cwd(),
  'node_modules',
  'dejavu-fonts-ttf',
  'ttf',
  'DejaVuSerif-Italic.ttf',
);

const BODY_FONT = path.join(
  process.cwd(),
  'node_modules',
  'dejavu-fonts-ttf',
  'ttf',
  'DejaVuSans.ttf',
);

const IMAGE_WIDTH = 1500;
const IMAGE_HEIGHT = 1060;
const PAGE_WIDTH = (IMAGE_WIDTH * 72) / 96;
const PAGE_HEIGHT = (IMAGE_HEIGHT * 72) / 96;

const GOLD = '#C4A035';
const BODY_COLOR = '#3F3F46';

export type CertificatePdfInput = {
  studentName: string;
  description: string;
};

function fitFontSize(
  doc: PDFKit.PDFDocument,
  text: string,
  fontPath: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
): number {
  let size = startSize;
  while (size >= minSize) {
    doc.font(fontPath).fontSize(size);
    if (doc.widthOfString(text) <= maxWidth) return size;
    size -= 2;
  }
  return minSize;
}

/**
 * Reads the background from assets/ (not volume-mounted), else the legacy
 * public/media copy. Each path is written out in full rather than picked
 * from a list at runtime, so the build can tell exactly which file is meant
 * (a runtime-chosen path made Turbopack trace the whole project).
 */
async function readBackgroundSource(): Promise<Buffer | null> {
  try {
    return await fs.promises.readFile(
      path.join(process.cwd(), 'assets', 'certificates', 'certificate-background.webp'),
    );
  } catch {
    /* try the next location */
  }
  try {
    return await fs.promises.readFile(
      path.join(process.cwd(), 'public', 'media', 'certificate-background.webp'),
    );
  } catch {
    return null;
  }
}

async function loadBackgroundBuffer(): Promise<Buffer> {
  const source = await readBackgroundSource();
  if (!source) {
    throw new Error(
      `Certificate background missing. Tried: ${CERTIFICATE_BACKGROUND_LOCATIONS}`,
    );
  }

  try {
    await fs.promises.access(NAME_FONT, fs.constants.R_OK);
    await fs.promises.access(BODY_FONT, fs.constants.R_OK);
  } catch {
    throw new Error(
      'Certificate fonts missing (dejavu-fonts-ttf). Run pnpm install.',
    );
  }

  return sharp(source).jpeg({ quality: 95 }).toBuffer();
}

export async function generateCertificatePdf(
  input: CertificatePdfInput,
): Promise<Buffer> {
  const backgroundBuffer = await loadBackgroundBuffer();
  const contentWidth = PAGE_WIDTH * 0.76;
  const contentX = (PAGE_WIDTH - contentWidth) / 2;
  const nameY = PAGE_HEIGHT * 0.49;
  const descriptionY = PAGE_HEIGHT * 0.585;

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const doc = new PDFDocument({
      size: [PAGE_WIDTH, PAGE_HEIGHT],
      margin: 0,
      autoFirstPage: true,
    });

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.image(backgroundBuffer, 0, 0, {
      width: PAGE_WIDTH,
      height: PAGE_HEIGHT,
    });

    const nameFontSize = fitFontSize(
      doc,
      input.studentName,
      NAME_FONT,
      contentWidth,
      52,
      30,
    );

    doc
      .font(NAME_FONT)
      .fontSize(nameFontSize)
      .fillColor(GOLD)
      .text(input.studentName, 0, nameY, {
        width: PAGE_WIDTH,
        align: 'center',
      });

    doc
      .font(BODY_FONT)
      .fontSize(14)
      .fillColor(BODY_COLOR)
      .text(input.description, contentX, descriptionY, {
        width: contentWidth,
        align: 'center',
        lineGap: 3,
      });

    doc.end();
  });
}
