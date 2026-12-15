/**
 * Converts the thesis Markdown into Word-friendly HTML.
 * Word maps h1..h5 onto its native Heading styles, so the exported .docx keeps
 * a real outline and a working table of contents field.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [, , inputPath, outputPath] = process.argv;
const source = readFileSync(inputPath, 'utf8');

const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Inline markdown: bold, italics and code spans. */
function inline(text) {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, '<span class=code>$1</span>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  out = out.replace(/(^|\s)_([^_]+)_(?=$|[\s.,;:)])/g, '$1<i>$2</i>');
  return out;
}

const PAGE_BREAK = "<br clear=all style='mso-special-character:line-break;page-break-before:always'>";

const lines = source.split(/\r?\n/);
const html = [];
let i = 0;

while (i < lines.length) {
  const line = lines[i];

  // Explicit page break marker.
  if (/^<div style="page-break-after/.test(line)) {
    html.push(PAGE_BREAK);
    i += 1;
    continue;
  }

  if (line.trim() === '&nbsp;') {
    html.push('<p>&nbsp;</p>');
    i += 1;
    continue;
  }

  if (line.trim() === '' ) {
    i += 1;
    continue;
  }

  if (line.trim() === '---') {
    html.push('<hr>');
    i += 1;
    continue;
  }

  // Headings.
  const heading = line.match(/^(#{1,6})\s+(.*)$/);
  if (heading) {
    const level = heading[1].length;
    html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
    i += 1;
    continue;
  }

  // Fenced code blocks. Mermaid becomes a placeholder, since Word cannot
  // render the diagram source usefully.
  const fence = line.match(/^```(\w*)\s*$/);
  if (fence) {
    const language = fence[1];
    const body = [];
    i += 1;
    while (i < lines.length && !/^```\s*$/.test(lines[i])) {
      body.push(lines[i]);
      i += 1;
    }
    i += 1;

    if (language === 'mermaid') {
      html.push(
        '<p class=placeholder>[Vend për diagramin: eksportoje diagramin mermaid nga skedari Markdown si figurë dhe vendose këtu.]</p>',
      );
    } else {
      html.push(`<pre>${escapeHtml(body.join('\n'))}</pre>`);
    }
    continue;
  }

  // Tables.
  if (/^\|/.test(line) && i + 1 < lines.length && /^\|[\s:\-|]+\|$/.test(lines[i + 1])) {
    const cells = (row) =>
      row
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((cell) => cell.trim());

    const header = cells(line);
    i += 2;
    const rows = [];
    while (i < lines.length && /^\|/.test(lines[i])) {
      rows.push(cells(lines[i]));
      i += 1;
    }

    const head = header.map((cell) => `<th>${inline(cell)}</th>`).join('');
    const body = rows
      .map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join('')}</tr>`)
      .join('\n');

    const hasHeader = header.some((cell) => cell !== '');
    html.push(
      `<table>${hasHeader ? `\n<tr>${head}</tr>` : ''}\n${body}\n</table>`,
    );
    continue;
  }

  // Lists.
  if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
    const ordered = /^\s*\d+\.\s+/.test(line);
    const items = [];
    while (
      i < lines.length &&
      (ordered ? /^\s*\d+\.\s+/.test(lines[i]) : /^\s*[-*]\s+/.test(lines[i]))
    ) {
      items.push(lines[i].replace(/^\s*(?:[-*]|\d+\.)\s+/, ''));
      i += 1;
    }
    const tag = ordered ? 'ol' : 'ul';
    html.push(`<${tag}>${items.map((item) => `<li>${inline(item)}</li>`).join('')}</${tag}>`);
    continue;
  }

  // Plain paragraph. Captions and placeholders get their own class.
  const trimmed = line.trim();
  if (/^\*\*(Figura|Tabela|Kodi)\s/.test(trimmed)) {
    html.push(`<p class=caption>${inline(trimmed)}</p>`);
  } else if (/^_\[/.test(trimmed)) {
    html.push(`<p class=placeholder>${inline(trimmed)}</p>`);
  } else {
    html.push(`<p>${inline(trimmed)}</p>`);
  }
  i += 1;
}

const document = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
<meta charset="utf-8">
<title>Punim Diplome - Gentiana Mejzini</title>
<style>
@page { size: 21cm 29.7cm; margin: 2.5cm 2.5cm 2.5cm 3cm; }
body { font-family: "Times New Roman", serif; font-size: 12pt; line-height: 1.5; text-align: justify; }
h1 { font-family: "Times New Roman", serif; font-size: 18pt; font-weight: bold; page-break-after: avoid; }
h2 { font-family: "Times New Roman", serif; font-size: 15pt; font-weight: bold; page-break-after: avoid; }
h3 { font-family: "Times New Roman", serif; font-size: 13pt; font-weight: bold; page-break-after: avoid; }
h5 { font-family: "Times New Roman", serif; font-size: 14pt; font-weight: bold; text-align: center; }
p { margin: 0 0 10pt 0; }
pre { font-family: "Consolas", monospace; font-size: 9.5pt; line-height: 1.25; background: #F4F4F4;
      border: 1pt solid #D0D0D0; padding: 8pt; margin: 6pt 0 10pt 0; text-align: left;
      white-space: pre-wrap; page-break-inside: avoid; }
.code { font-family: "Consolas", monospace; font-size: 10pt; }
.caption { font-size: 10pt; font-style: italic; text-align: center; margin: 2pt 0 12pt 0; }
.placeholder { font-size: 10pt; font-style: italic; color: #666666; text-align: center;
               border: 1pt dashed #BBBBBB; padding: 10pt; margin: 4pt 0 12pt 0; }
table { border-collapse: collapse; width: 100%; margin: 6pt 0 12pt 0; font-size: 10.5pt; }
th { border: 0.75pt solid #808080; background: #EDEDED; padding: 4pt 6pt; text-align: left; font-weight: bold; }
td { border: 0.75pt solid #808080; padding: 4pt 6pt; text-align: left; }
li { margin-bottom: 4pt; }
</style>
</head>
<body>
${html.join('\n')}
</body>
</html>`;

writeFileSync(outputPath, document, 'utf8');
console.log(`HTML written: ${outputPath} (${document.length} chars, ${html.length} blocks)`);
