import test from 'node:test';
import assert from 'node:assert/strict';
import { isPdfUrl, pdfFileName, multipartBody } from '../src/core/attach.js';

test('only Federal Register PDFs on govinfo are fetched', () => {
  assert.ok(isPdfUrl('https://www.govinfo.gov/content/pkg/FR-2026-11-17/pdf/2026-23370.pdf'));
  for (const u of ['http://www.govinfo.gov/content/pkg/FR-2026-11-17/pdf/2026-23370.pdf', 'https://evil.example/content/pkg/FR-2026-11-17/pdf/x.pdf', 'https://www.govinfo.gov/content/pkg/FR-2026-11-17/pdf/../x.pdf/y', null]) assert.ok(!isPdfUrl(u), String(u));
});

test('file name starts with the document number and is safe', () => {
  const n = pdfFileName({ id: '2026-23370', title: 'Modernizing the Labor Market Test and Improving Protections for U.S. Workers in the PERM Immigrant Visa Program' });
  assert.match(n, /^2026-23370 Modernizing the Labor Market Test/);
  assert.ok(n.endsWith('.pdf') && n.length <= 124);
  assert.equal(pdfFileName({ id: '1', title: 'A/B: "C"?' }), '1 A B C.pdf');
  const long = pdfFileName({ id: '2026-13392', title: 'EB-5 Reform and Integrity Act of 2022; Ensuring the Integrity of the EB-5 Program; Automatic Revocation of Petitions for Immigrant Classification' });
  assert.equal(long, '2026-13392 EB-5 Reform and Integrity Act of 2022 Ensuring the Integrity of the EB-5 Program Automatic Revocation of.pdf');
});

test('multipart body wraps the bytes with one file part', () => {
  const body = multipartBody('x.pdf', new Uint8Array([37, 80, 68, 70]), 'BND').toString('latin1');
  assert.match(body, /^--BND\r\nContent-Disposition: form-data; name="file"; filename="x.pdf"\r\nContent-Type: application\/pdf\r\n\r\n%PDF\r\n--BND--\r\n$/);
});
