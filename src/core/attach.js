// Pure helpers for attaching the rule's official PDF (the Federal Register as printed, from
// govinfo.gov) to its work item.

export const MAX_PDF_BYTES = 15 * 1024 * 1024;
const PDF_HOST = /^https:\/\/www\.govinfo\.gov\/content\/pkg\/FR-\d{4}-\d{2}-\d{2}\/pdf\/[\w.-]+\.pdf$/;

export const isPdfUrl = (u) => PDF_HOST.test(String(u || ''));

// "2026-23370 Modernizing the Labor Market Test....pdf": the document number first, so it sorts
// and can be matched; only characters every file system and Jira accept.
export function pdfFileName(rule) {
  const title = String(rule.title || '').replace(/[^\w .,()-]+/g, ' ').replace(/\s+/g, ' ').trim();
  let base = `${rule.id} ${title}`;
  if (base.length > 120) base = base.slice(0, 121).replace(/\s+\S*$/, '');
  base = base.trim().replace(/[ .,(-]+$/, '');
  return `${base}.pdf`;
}

// A multipart/form-data body with one file part, built by hand so it does not depend on the
// runtime's FormData support.
export function multipartBody(fileName, bytes, boundary) {
  const head = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName.replace(/"/g, '')}"\r\nContent-Type: application/pdf\r\n\r\n`;
  return Buffer.concat([Buffer.from(head, 'utf8'), Buffer.from(bytes), Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8')]);
}
