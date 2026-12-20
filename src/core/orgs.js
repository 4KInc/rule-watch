// Finds organizations among a docket's commenters, from Regulations.gov comment titles
// ("Comment from American Immigration Lawyers Association"). Pure: no I/O.

// Well-known groups that file on immigration rules, across the spectrum: lawyers, advocates,
// restrictionists, business, labor, universities, health care, faith groups and think tanks.
// A match only means the name appears; it says nothing about the group's position.
export const KNOWN_ORGS = [
  ['American Immigration Lawyers Association', /american immigration lawyers|\baila\b/i],
  ['American Immigration Council', /american immigration council/i],
  ['National Immigration Law Center', /national immigration law center|\bnilc\b/i],
  ['National Immigration Forum', /national immigration forum/i],
  ['Immigration Voice', /immigration voice/i],
  ['FWD.us', /fwd\.?us/i],
  ['Federation for American Immigration Reform', /federation for american immigration reform|\bfair\b.*immigration/i],
  ['NumbersUSA', /numbers ?usa/i],
  ['Center for Immigration Studies', /center for immigration studies/i],
  ['Immigration Reform Law Institute', /immigration reform law institute|\birli\b/i],
  ['U.S. Tech Workers', /u\.?s\.? tech workers/i],
  ['Progressives for Immigration Reform', /progressives for immigration reform/i],
  ['U.S. Chamber of Commerce', /(u\.?s\.?|united states) chamber of commerce/i],
  ['Business Roundtable', /business roundtable/i],
  ['National Association of Manufacturers', /national association of manufacturers/i],
  ['Compete America', /compete america/i],
  ['TechNet', /\btechnet\b/i],
  ['Information Technology Industry Council', /information technology industry council|\bITI\b/],
  ['BSA | The Software Alliance', /software alliance|\bBSA\b/],
  ['Semiconductor Industry Association', /semiconductor industry association/i],
  ['Society for Human Resource Management', /society for human resource management|\bshrm\b/i],
  ['Council for Global Immigration', /council for global immigration|\bcfgi\b/i],
  ['National Foundation for American Policy', /national foundation for american policy|\bnfap\b/i],
  ['NAFSA: Association of International Educators', /\bnafsa\b|association of international educators/i],
  ['Institute of International Education', /institute of international education/i],
  ["Presidents' Alliance on Higher Education and Immigration", /presidents.? alliance/i],
  ['American Council on Education', /american council on education/i],
  ['Association of American Universities', /association of american universities/i],
  ['Association of Public and Land-grant Universities', /land-?grant universities|\baplu\b/i],
  ['American Hospital Association', /american hospital association/i],
  ['American Medical Association', /american medical association/i],
  ['American Nurses Association', /american nurses association/i],
  ['AFL-CIO', /afl-?cio/i],
  ['Economic Policy Institute', /economic policy institute/i],
  ['IEEE-USA', /ieee/i],
  ['Cato Institute', /cato institute/i],
  ['Niskanen Center', /niskanen/i],
  ['Bipartisan Policy Center', /bipartisan policy center/i],
  ['Heritage Foundation', /heritage foundation/i],
  ['American Action Forum', /american action forum/i],
  ['Catholic Legal Immigration Network', /[Cc]atholic [Ll]egal [Ii]mmigration [Nn]etwork|\bCLINIC\b/],
  ['U.S. Conference of Catholic Bishops', /conference of catholic bishops|\busccb\b/i],
  ['HIAS', /\bHIAS\b/],
  ['Church World Service', /church world service/i],
  ['UnidosUS', /unidos ?us/i],
  ['Asian Americans Advancing Justice', /asian americans advancing justice/i],
  ['American Civil Liberties Union', /american civil liberties union|\baclu\b/i],
];

const ORG_WORDS = /\b(association|assn|council|coalition|chamber|institute|university|college|school|alliance|foundation|center|centre|society|network|federation|union|committee|project|league|caucus|partnership|initiative|forum|board|commission|department|office|county|city of|state of|inc|llc|llp|pllc|p\.?c|corp|corporation|company|group|law firm|lawyers|attorneys|bar|services|hospital|health|medical|clinic|technologies|technology|tech|software|systems|solutions|consulting|partners|associates|labs|global|holdings|enterprises|ventures|academy|church|ministries|legal|advocates|national|international|immigration|workers|employers|ltd|gmbh|plc)\b/i;

// "Comment from X" -> "X"; null for anonymous comments.
export function nameFromTitle(title) {
  const m = String(title || '').match(/^comment (?:from|submitted by)\s+(.+)$/i);
  const name = (m ? m[1] : '').trim();
  if (!name || /^anonymous/i.test(name)) return null;
  return name;
}

// What to type into Regulations.gov's search to find a well-known group's own comment. The
// title scan reaches at most 5,000 titles, and large groups often file in the middle of a big
// docket, so each well-known group is also looked up by name.
const SEARCH_AS = {
  'BSA | The Software Alliance': 'Software Alliance',
  'NAFSA: Association of International Educators': 'NAFSA',
  "Presidents' Alliance on Higher Education and Immigration": 'Presidents Alliance',
  'IEEE-USA': 'IEEE-USA',
};
export const knownSearchTerms = () => KNOWN_ORGS.map(([name]) => SEARCH_AS[name] || name);

// From search results, only comments filed under a well-known group's own name.
export function knownFromSearch(items) {
  return items.filter((it) => knownOrg(nameFromTitle(it.title)));
}

export function knownOrg(name) {
  const hit = KNOWN_ORGS.find(([, re]) => re.test(String(name || '')));
  return hit ? hit[0] : null;
}

export function isOrganization(name) {
  if (!name) return false;
  if (knownOrg(name)) return true;
  // Only names with an organization word count: a bare name in capitals ("SMITH John") is a person.
  return ORG_WORDS.test(name);
}

// From [{ id, title }] to the organizations, well-known groups first.
export function findOrganizations(items) {
  const seen = new Set();
  const out = [];
  for (const it of items) {
    const name = nameFromTitle(it.title);
    if (!isOrganization(name)) continue;
    const known = knownOrg(name);
    const key = (known || name).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: it.id, name: known || name, filedAs: name, known: Boolean(known) });
  }
  return out.sort((a, b) => Number(b.known) - Number(a.known));
}

// A comment whose text only points to an attached letter: its position is in the file.
export const attachmentOnly = (text) => {
  const t = String(text || '').replace(/<[^>]*>/g, ' ').trim();
  return t.length === 0 || (t.length < 400 && /attach|enclos|see (the |our )?(letter|comment|file)/i.test(t));
};

// An organization's comment whose text states no position is read as pointing to its letter.
export const positionInLetter = (o) => o.attachmentOnly || (o.label === 'NEITHER' && String(o.text || '').replace(/<[^>]*>/g, ' ').trim().length < 400);
