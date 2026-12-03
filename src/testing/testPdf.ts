/**
 * Builds small PDF files with known text, for the tests.
 *
 * The files are written by hand, one object at a time, so the tests need no
 * PDF library to create them and no document from outside the repository.
 */

const PAGE_WIDTH = 300;
const PAGE_HEIGHT = 400;

/** Writes text as a PDF string in the WinAnsi encoding, which covers accented Latin letters. */
function pdfString(text: string): string {
  let result = '';
  for (const character of text) {
    const code = character.codePointAt(0)!;
    if (character === '(' || character === ')' || character === '\\') {
      result += `\\${character}`;
    } else if (code >= 32 && code < 127) {
      result += character;
    } else if (code >= 160 && code <= 255) {
      result += `\\${code.toString(8).padStart(3, '0')}`;
    } else {
      throw new Error(`The test PDF writer cannot encode "${character}".`);
    }
  }
  return `(${result})`;
}

/**
 * Returns the bytes of a PDF with one page per entry of `pages`.
 * Each page shows its lines of text, one under the other.
 */
export function makeTestPdf(pages: readonly (readonly string[])[]): Uint8Array {
  const objects: string[] = [];
  const pageObjectNumbers = pages.map((_, index) => 4 + index * 2);

  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageObjectNumbers.map((number) => `${number} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';

  pages.forEach((lines, index) => {
    const pageNumber = pageObjectNumbers[index];
    const text = lines.map((line) => `${pdfString(line)} Tj T*`).join(' ');
    const content = `BT /F1 14 Tf 18 TL 30 ${PAGE_HEIGHT - 40} Td ${text} ET`;

    objects[pageNumber] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
      `/Resources << /Font << /F1 3 0 R >> >> /Contents ${pageNumber + 1} 0 R >>`;
    objects[pageNumber + 1] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });

  let file = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (let number = 1; number < objects.length; number += 1) {
    offsets[number] = file.length;
    file += `${number} 0 obj\n${objects[number]}\nendobj\n`;
  }

  const crossReference = file.length;
  file += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let number = 1; number < objects.length; number += 1) {
    file += `${String(offsets[number]).padStart(10, '0')} 00000 n \n`;
  }
  file += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${crossReference}\n%%EOF\n`;

  // Every character written above fits in one byte.
  return Uint8Array.from(file, (character) => character.charCodeAt(0));
}

/** A small cookbook: six pages, with a recipe title on each right-hand page. */
export const COOKBOOK_PAGES: string[][] = [
  ['My Cookbook', 'Simple recipes for every day'],
  ['Contents', 'Tomato soup', 'Lemon cake', 'Crème brûlée'],
  ['Tomato soup', 'Ingredients:', '4 ripe tomatoes', '1 onion', 'Olive oil and basil'],
  ['Chop the onion and the tomatoes.', 'Simmer for 20 minutes, then blend the soup.'],
  ['Lemon cake', 'Ingredients:', '200 g flour', '2 lemons', '3 eggs', '150 g sugar'],
  ['Crème brûlée', 'Ingredients:', '4 egg yolks', '500 ml cream', '1 vanilla pod', 'Brown sugar for the top'],
];

/** A document with an odd number of pages and different content. */
export const NOTES_PAGES: string[][] = [
  ['Kitchen notes'],
  ['Sharpen the knives every month.'],
  ['Bread needs 12 hours to rise.'],
];
