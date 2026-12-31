interface Options {
  /** Marks the file as encrypted with a password nobody knows. */
  locked?: boolean;
  /** Adds a script that runs on opening in PDF viewers that allow it. */
  script?: string;
}

const escape = (text: string) => text.replace(/[\\()]/g, '\\$&');

/** Writes a small, valid PDF. Each page is a list of lines. */
export function makePdf(pages: string[][], { locked, script }: Options = {}): Buffer {
  const objects: string[] = [];
  const add = (body: string) => objects.push(body);
  const kids = pages.map((_, i) => `${(4 + i * 2).toString()} 0 R`).join(' ');
  add(
    `<< /Type /Catalog /Pages 2 0 R ${script ? `/OpenAction << /S /JavaScript /JS (${escape(script)}) >>` : ''} >>`,
  );
  add(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length.toString()} >>`);
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  for (const lines of pages) {
    const content = objects.length + 2;
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${content.toString()} 0 R >>`,
    );
    const text = lines.map((line) => `(${escape(line)}) Tj 0 -16 Td`).join('\n');
    const stream = `BT /F1 11 Tf 72 720 Td\n${text}\nET`;
    add(`<< /Length ${stream.length.toString()} >>\nstream\n${stream}\nendstream`);
  }
  let encrypt = '';
  if (locked) {
    const secret = 'ab'.repeat(32);
    add(`<< /Filter /Standard /V 1 /R 2 /O <${secret}> /U <${secret}> /P -4 >>`);
    encrypt = `/Encrypt ${objects.length.toString()} 0 R /ID [<${secret}> <${secret}>]`;
  }

  let file = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const offset = file.length;
    file += `${(i + 1).toString()} 0 obj\n${body}\nendobj\n`;
    return `${offset.toString().padStart(10, '0')} 00000 n \n`;
  });
  const size = (objects.length + 1).toString();
  const table = file.length.toString();
  file += `xref\n0 ${size}\n0000000000 65535 f \n${offsets.join('')}`;
  file += `trailer\n<< /Size ${size} /Root 1 0 R ${encrypt} >>\nstartxref\n${table}\n%%EOF\n`;
  return Buffer.from(file, 'latin1');
}
