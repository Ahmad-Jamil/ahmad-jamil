import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { parseTextBlocks } from './textBlocks';
import { PROFILE } from '../config/profile';

// Builds a one-column A4 CV from the resume data and downloads it.
// Text entered with "-", "*" or "•" at the start of a line is rendered as bullet
// points, the same rule the website uses (see textBlocks.js).

const PAGE = { width: 595.28, height: 841.89 }; // A4 in points
const MARGIN = { top: 46, bottom: 40, x: 50 };
const CONTENT_WIDTH = PAGE.width - MARGIN.x * 2;

const COLOR = {
  ink: rgb(0.086, 0.094, 0.114), // #16181D
  body: rgb(0.2, 0.22, 0.25),
  muted: rgb(0.36, 0.38, 0.43), // #5B616E
  accent: rgb(0.055, 0.369, 0.345), // #0E5E58
  rule: rgb(0.84, 0.85, 0.83),
};

const SIZE = { name: 21, role: 11, contact: 9, section: 10.5, title: 10.25, body: 9.4, meta: 8.75 };
const LEADING = 1.33; // line height as a multiple of font size
const BULLET_INDENT = 12;

export default async function createResumePDF(resumeData = {}) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${PROFILE.name} – CV`);
  pdf.setAuthor(PROFILE.name);

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let page;
  let y;
  const newPage = () => {
    page = pdf.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - MARGIN.top;
  };
  newPage();

  /* ---------- text helpers ---------- */

  // Standard PDF fonts only cover WinAnsi; swap or drop anything else.
  const encodable = new Map();
  const clean = (value) => {
    const s = String(value ?? '')
      .replace(/[\u2010-\u2012]/g, '-')
      .replace(/\u2212/g, '-')
      .replace(/[\u00A0\u2007\u202F]/g, ' ')
      .replace(/\t/g, ' ');
    let out = '';
    for (const ch of s) {
      if (!encodable.has(ch)) {
        try {
          regular.encodeText(ch);
          encodable.set(ch, true);
        } catch (_) {
          encodable.set(ch, false);
        }
      }
      if (encodable.get(ch)) out += ch;
    }
    return out.replace(/ {2,}/g, ' ').trim();
  };

  const width = (text, font, size) => font.widthOfTextAtSize(text, size);
  const lineHeight = (size) => size * LEADING;

  // Word-wraps one paragraph. The first line can be shorter (when it follows a label).
  const wrap = (text, font, size, maxWidth, firstLineWidth = maxWidth) => {
    const words = clean(text).split(' ').filter(Boolean);
    const lines = [];
    let line = '';
    let limit = firstLineWidth;
    for (let word of words) {
      // Break words that are longer than a whole line (e.g. long URLs).
      while (width(word, font, size) > maxWidth) {
        let cut = word.length - 1;
        while (cut > 1 && width(word.slice(0, cut), font, size) > maxWidth) cut--;
        if (line) { lines.push(line); line = ''; limit = maxWidth; }
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      const test = line ? `${line} ${word}` : word;
      if (width(test, font, size) <= limit) {
        line = test;
      } else {
        if (line) lines.push(line);
        line = word;
        limit = maxWidth;
      }
    }
    if (line) lines.push(line);
    return lines;
  };

  // Starts a new page if `needed` points do not fit on this one.
  const ensure = (needed) => {
    if (y - needed < MARGIN.bottom) newPage();
  };

  const draw = (text, x, { font = regular, size = SIZE.body, color = COLOR.body } = {}) => {
    page.drawText(text, { x, y, size, font, color });
  };

  const drawRight = (text, opts) => {
    const t = clean(text);
    if (!t) return;
    draw(t, PAGE.width - MARGIN.x - width(t, opts.font || regular, opts.size || SIZE.body), opts);
  };

  const paragraph = (text, { font = regular, size = SIZE.body, color = COLOR.body, indent = 0 } = {}) => {
    const lh = lineHeight(size);
    for (const line of wrap(text, font, size, CONTENT_WIDTH - indent)) {
      ensure(lh);
      draw(line, MARGIN.x + indent, { font, size, color });
      y -= lh;
    }
  };

  const bullet = (text, { size = SIZE.body, color = COLOR.body } = {}) => {
    const lh = lineHeight(size);
    const lines = wrap(text, regular, size, CONTENT_WIDTH - BULLET_INDENT);
    lines.forEach((line, i) => {
      ensure(lh);
      if (i === 0) {
        page.drawCircle({
          x: MARGIN.x + 3,
          y: y + size * 0.32,
          size: 1.35,
          color: COLOR.muted,
        });
      }
      draw(line, MARGIN.x + BULLET_INDENT, { size, color });
      y -= lh;
    });
    y -= 1; // a little air between points
  };

  // Paragraphs and bullet lists from admin-entered text. In the CV, text with
  // more than one line is always printed as points; a single line stays a sentence.
  const richText = (text) => {
    let blocks = parseTextBlocks(text);
    if (blocks.length > 1 || (blocks[0] && blocks[0].type === 'list')) {
      blocks = [{ type: 'list', items: blocks.flatMap((b) => (b.type === 'list' ? b.items : [b.text])) }];
    }
    blocks.forEach((block, i) => {
      if (block.type === 'paragraph') paragraph(block.text);
      else block.items.forEach((item) => bullet(item));
      if (i < blocks.length - 1) y -= 3;
    });
  };

  // Bold label followed by text on the same line, e.g. "Languages: Python, Go".
  const labelled = (label, text) => {
    const size = SIZE.body;
    const lh = lineHeight(size);
    const l = `${clean(label)}: `;
    const lw = width(l, bold, size);
    const lines = wrap(text, regular, size, CONTENT_WIDTH, CONTENT_WIDTH - lw);
    lines.forEach((line, i) => {
      ensure(lh);
      if (i === 0) {
        draw(l, MARGIN.x, { font: bold, size, color: COLOR.ink });
        draw(line, MARGIN.x + lw, { size });
      } else {
        draw(line, MARGIN.x, { size });
      }
      y -= lh;
    });
    y -= 2;
  };

  const section = (title) => {
    // Keep the heading with at least a few lines of its content.
    ensure(11 + SIZE.section + 6 + lineHeight(SIZE.body) * 3 + 4);
    y -= 11;
    draw(clean(title), MARGIN.x, { font: bold, size: SIZE.section, color: COLOR.accent });
    y -= 6;
    page.drawLine({
      start: { x: MARGIN.x, y },
      end: { x: PAGE.width - MARGIN.x, y },
      thickness: 0.6,
      color: COLOR.rule,
    });
    y -= lineHeight(SIZE.body) + 2;
  };

  // Title on the left, dates on the right, subtitle below.
  const entryHeader = (title, subtitle, dates) => {
    ensure(lineHeight(SIZE.title) + lineHeight(SIZE.meta) + 3);
    draw(clean(title), MARGIN.x, { font: bold, size: SIZE.title, color: COLOR.ink });
    drawRight(dates, { size: SIZE.meta, color: COLOR.muted });
    y -= lineHeight(SIZE.title);
    if (clean(subtitle)) {
      draw(clean(subtitle), MARGIN.x, { size: SIZE.meta + 0.5, color: COLOR.muted });
      y -= lineHeight(SIZE.meta) + 3;
    }
  };

  const range = (start, end) => [clean(start), clean(end) || 'Present'].filter(Boolean).join(' – ');

  /* ---------- content ---------- */

  const d = resumeData;
  const list = (v) => (Array.isArray(v) ? v : []);

  // Header
  draw(clean(PROFILE.name), MARGIN.x, { font: bold, size: SIZE.name, color: COLOR.ink });
  y -= SIZE.name * 1.05;
  draw(clean(PROFILE.role), MARGIN.x, { size: SIZE.role, color: COLOR.accent });
  y -= lineHeight(SIZE.role) + 2;

  const phone = [d.phonePrefix, d.mobileNumber].filter(Boolean).join(' ') || PROFILE.phone;
  const location = [d.city, d.country].filter(Boolean).join(', ') || PROFILE.location;
  const contact = [d.email || PROFILE.email, phone, location, PROFILE.linkedin, PROFILE.github]
    .map(clean)
    .filter(Boolean)
    .join('   |   ');
  paragraph(contact, { size: SIZE.contact, color: COLOR.muted });

  if (clean(d.aboutMe)) {
    section('Summary');
    richText(d.aboutMe);
  }

  const experiences = list(d.experiences);
  if (experiences.length) {
    section('Experience');
    experiences.forEach((exp, i) => {
      entryHeader(exp.jobTitle, exp.companyName, range(exp.startDate, exp.endDate));
      richText(exp.summary);
      if (i < experiences.length - 1) y -= 8;
    });
  }

  // Spoken languages are listed as the last line of Skills to keep the CV on one page.
  const skills = list(d.skills).filter((c) => c && list(c.skills).length);
  const languages = list(d.languages).filter((l) => l && clean(l.name));
  const languageText = languages
    .map((l) => (clean(l.level) ? `${clean(l.name)} (${clean(l.level)})` : clean(l.name)))
    .join(', ');
  if (skills.length || languages.length) {
    section('Skills');
    skills.forEach((c) => {
      const name = String(c.category || '').replace(/_/g, ' ').trim();
      labelled(name.charAt(0).toUpperCase() + name.slice(1), list(c.skills).join(', '));
    });
    if (languages.length) labelled('Languages', languageText);
  }

  const education = list(d.education);
  if (education.length) {
    section('Education');
    education.forEach((edu, i) => {
      entryHeader(edu.degree, edu.university, clean(edu.date));
      if (i < education.length - 1) y -= 6;
    });
  }

  const certificates = list(d.certificates).filter((c) => c && clean(c.name));
  if (certificates.length) {
    section('Certificates');
    certificates.forEach((c) => {
      ensure(lineHeight(SIZE.body));
      draw(clean(c.name), MARGIN.x, { size: SIZE.body, color: COLOR.ink });
      drawRight(c.date, { size: SIZE.meta, color: COLOR.muted });
      y -= lineHeight(SIZE.body) + 2;
    });
  }


  // Page numbers, only when the CV runs past one page
  const pages = pdf.getPages();
  if (pages.length > 1) pages.forEach((p, i) => {
    const text = `Page ${i + 1} of ${pages.length}`;
    p.drawText(text, {
      x: PAGE.width - MARGIN.x - width(text, regular, 8),
      y: MARGIN.bottom / 2,
      size: 8,
      font: regular,
      color: COLOR.muted,
    });
  });

  // Download
  const bytes = await pdf.save();
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${PROFILE.name.replace(/\s+/g, '_')}_CV.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
