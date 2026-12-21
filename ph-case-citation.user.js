// ==UserScript==
// @name         PH Case Citation Copier
// @namespace    gerard.case-citation
// @version      1.3.0
// @description  Adds a "Copy citation" button to Supreme Court decisions: Party v. Party, G.R. No. XXX, Month Day, Year [Per J. Ponente, Division]
// @match        *://lawphil.net/judjuris/*
// @match        *://www.lawphil.net/judjuris/*
// @match        *://elibrary.judiciary.gov.ph/thebookshelf/showdocs*
// @match        *://chanrobles.com/*
// @match        *://www.chanrobles.com/*
// @grant        GM_setClipboard
// @noframes
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  /* ---------- Settings you may want to change ---------- */
  const SETTINGS = {
    // false: Benito A. Somo et al. v. People of the Philippines
    // true:  Somo v. People of the Philippines
    surnamesOnly: false,
    // Added after the first-named party when that side has more than one party
    etAl: ' et al.',
    // Final layout of the citation
    // Supreme Court style: Party v. Party, G.R. No. 12345, January 27, 2000 [Per J. Mendoza, En Banc]
    layout: (c) => `${c.parties}, ${c.docket}, ${c.date} [${c.per}, ${c.division}]`,
  };

  /* ---------- Patterns ---------- */
  const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December';
  const DATE = new RegExp(`\\b(${MONTHS})\\s+(\\d{1,2})\\s*,?\\s*(\\d{4})\\b`, 'i');
  const DOCKET = /(G\.\s*R\.|A\.\s*M\.|A\.\s*C\.|B\.\s*M\.|Adm(?:inistrative)?\.?\s+(?:Case|Matter))\s*(?:(Nos?)\.?)\s*((?:[A-Z]{1,5}-)*\d[\w-]*(?:\s*(?:,|&|and|to)\s*(?:[A-Z]{1,5}-)*\d[\w-]*(?!\s*,?\s*\d{4}))*)|\b(UDK)[\s-]*(?:No\.\s*)?(\d+)/i;
  const DIVISION = /^(?:(?:SPECIAL|FORMER)\s+)*(?:EN\s+BANC|(?:FIRST|SECOND|THIRD)\s+DIVISION)\.?$/i;
  const HEADING = /^(?:\W*)(?:D\s*E\s*C\s*I\s*S\s*I\s*O\s*N|R\s*E\s*S\s*O\s*L\s*U\s*T\s*I\s*O\s*N)\W*$/i;
  const OPINION = /^(?:SEPARATE|CONCURRING|DISSENTING|PARTIAL|PARTLY|REFLECTIONS)[\w\s,&-]*$/i;
  const DIVIDER = /^[x\s]*(?:[-–—_]\s*){4,}[x\s]*$/i;
  const PONENTE = /^([A-ZÑÉ][A-ZÑÉa-zñé.,'’\- ]{1,40}?)\s*,?\s+(Acting\s+C\.?\s*J|C\.?\s*J|S\.?\s*A\.?\s*J|J)\s*\.?,?\s*:/;
  const VERSUS = /(?:^|[\s,.;])-?\s*(?:v\.\s?s\.|vs?\.|versus|vs)(?:\s*-?(?=\s)|(?<=vs\.)(?=[A-Z]))/gi;
  const ROLE_END = /(?:petitioner|respondent|plaintiff|defendant|accused|appellant|appellee|complainant|movant|intervenor|oppositor|protestant|claimant|applicant)s?(?:\s*\([^)]*\))?\W*$/i;

  const ROLE = /[\s,;-]*\b(?:(?:public|private|third[- ]party|cross|counter|joint)[\s-]+)?(?:petitioners?|respondents?|plaintiffs?|defendants?|accused|appellants?|appellees?|complainants?|movants?|intervenors?|oppositors?|protestants?|protestees?|claimants?|applicants?)\b[\s\S]*$/i;
  const TAIL = /[\s,;]*(?:\bet\s+al\b|\brep(?:resented|\.)?\s+(?:herein\s+)?by\b|\bsubstituted\s+by\b|\bassisted\s+by\b|\bthrough\s+(?:its|his|her|their)\b|\bin\s+(?:his|her|their|its)\b|\bdoing\s+business\b|\bunder\s+the\s+name\b|\bof\s+branch\b|\bpresiding\s+judge\b|\bformerly\b|\bnamely\b|\bnow\b|\brepresenting\b|\b(?:for|by)\s+(?:himself|herself|themselves)\b|\b(?:on|in)\s+behalf\b|\balso\s+known\b|\ba\.?\s?k\.?\s?a\b|\balias\b|@).*$/i;
  const HONORIFIC = /^(?:THE|HON(?:ORABLE|\.)|ATTY\.|ATTORNEY|DR\.|DRA\.|ENGR\.|MR\.|MRS\.|MS\.|(?:(?:RETIRED|MUNICIPAL|PRESIDING|ACTING)\s+)*JUDGE|JUSTICE|FR\.|MONS\.|BARANGAY\s+CAPTAIN|OMBUDSMAN(?=\s+\S+\s+[A-Z]\.)|P\/?\w*INSP\.|(?:S?PO\d)|(?:CITY\s+)?MAYOR(?!\s+OF)|GOVERNOR(?!\s+OF)|(?:BRANCH\s+)?CLERK\s+OF\s+COURT(?:\s+[IVX]+)?(?=\s+\S+\s+[A-Z]\.))\s+(?=\S)/i;
  const OFFICIAL = /^(?:THE\s+)?(?:HON(?:ORABLE|\.)|ATTY\.|ATTORNEY|ENGINEER|ENGR\.|DR\.|PRESIDENT|SECRETARY|MAYOR|DIRECTOR|JUDGE|REPUBLIC|PEOPLE|COURT\s+OF|NATIONAL\s+LABOR|BANGKO\s+SENTRAL|MUNICIPALITY|CITY|PROVINCE|OFFICE|DEPARTMENT|COMMISSION|BUREAU|HEIRS|SPOUSES|SPS\.?)(?!\w)/i;
  const WHOLE = /^(?:HEIRS|ESTATE|IN\s+RE|RE:|CICL|CONCERNED|(?:CHANCELLOR|DIRECTOR|PRESIDENT|MAYOR|GOVERNOR|CHIEF|SHERIFF|WARDEN|CHAIRMAN|CHAIRPERSON)\s+OF)\b/i;
  const SUFFIX = /^(?:JR|SR|II|III|IV)\.?$/i;
  // Pieces after a comma that still belong to the same name
  const SAME_NAME = /^(?:JR|SR|II|III|IV|INC|INCORPORATED|CORP|CORPORATION|LTD|LIMITED|CO(?=\.|$|\s+(?:and|&))|COMPANY|SDN|LLC|LLP|N\.?\s?A|S\.?\s?A|PTE|B\.?\s?V|PHILIPPINES|PHILS?)\b/i;
  const ENTITY = /\b(?:INC|INCORPORATED|CORP|CORPORATION|CO\.|COMPANY|LTD|LIMITED|LLC|BANK|BANKING|HOSPITAL|CLINIC|POLYCLINIC|MEDICAL|UNIVERSITY|COLLEGES?|SCHOOL|ACADEMY|INSTITUTE|SEMINARY|CHURCH|UNION|LABOR|ASSOCIATION|FEDERATION|CONFEDERATION|ALLIANCE|COALITION|LEAGUE|MOVEMENT|SOCIETY|ORGANIZATION|CLUB|PROPERTIES|AUTO|SUPPLY|MILLS|EMPLOYEES|WORKERS|SONS|BROS|BROTHERS|ASSOCIATES|FIRM|KAPISANAN|SAMAHAN|UNYON|KILUSANG?|NAGKAKAISANG|MANGGAGAWA|NG|COMMITTEE|COMMISSION|COMMISSIONER|COUNCIL|COURT|APPEALS|REPUBLIC|PEOPLE|PHILIPPINES?|GOVERNMENT|CITY|MUNICIPALITY|PROVINCE|BARANGAY|BUREAU|DEPARTMENT|SECRETARY|OFFICES?|OMBUDSMAN|SANDIGANBAYAN|COMELEC|COOPERATIVE|FOUNDATION|LABORATORIES|SERVICES?|INDUSTRIES|INDUSTRIAL|ENTERPRISES?|BUILDERS|CONSTRUCTION|TRADING|MARKETING|AGENCY|AUTHORITY|STORE|MART|MARKET|SUPERMARKET|HOTEL|RESORT|RESTAURANT|LINES?|AIRLINES|AIRWAYS|SHIPPING|MANNING|TRANSPORT|TRANSIT|REALTY|DEVELOPMENT|HOLDINGS|GROUP|INTERNATIONAL|MANPOWER|SECURITY|INSURANCE|ASSURANCE|SYSTEMS?|BOARD|PARTY|MANAGEMENT|MANUFACTURING|PLANTATION|FARMS?|MINING|SOLUTIONS|CONGRESS|SENATE|HOUSE|REGISTER|NLRC|GSIS|SSS)\b/i;
  const ENTITY_END = /(?:\b(?:INC|CORP|CO|LTD|LLC)\.?|\b(?:INCORPORATED|CORPORATION|COMPANY|LIMITED|BANK|HOSPITAL|CLINIC|UNIVERSITY|COLLEGES?|SCHOOL|ACADEMY|INSTITUTE|UNION|ASSOCIATION|FEDERATION|COMMISSION|COUNCIL|COURT|APPEALS|PHILIPPINES|OMBUDSMAN|SANDIGANBAYAN|COOPERATIVE|FOUNDATION|LABORATORIES|SERVICES|INDUSTRIES|ENTERPRISES?|AGENCY|AUTHORITY|STORE|HOTEL|RESORT|RESTAURANT|LINES|AIRLINES|AIRWAYS|GOVERNMENT|MANAGEMENT|BOARD|REVENUE|CUSTOMS|NLRC|ELECTIONS|AUDIT|BHD\.?|REPUBLIC\s+OF\s+THE\s+\w+))$/i;
  // "Metropolitan Bank | and Trust Company" is still one name
  const MORE_NAME = /^(?:TRUST|SAVINGS|MEDICAL|TRADING|GENERAL|FINANCE|FINANCING|CONSTRUCTION|MARKETING|MANAGEMENT|ALLIED|SUPPLY|DEVELOPMENT(?!\s+BANK\s+OF))\b/i;
  // "Juan D. Cruz & Sons", "Pablo V. Zagala and Associates"
  const FIRM = /^(?:SONS|CO|COMPANY|BROS|BROTHERS|ASSOCIATES|PARTNERS)\b/i;
  const UNIT = /\b(?:CHAPTER|BRANCH|LOCAL|DIVISION|REGION|DISTRICT)(?:\s+\S+)?$/i;
  // Names that are already complete before a comma, so no list continues after it
  const COMPLETE = /\b(?:EMPLOYEES|WORKERS|TEACHERS|DEEDS|CANVASSERS)$/i;
  const OPEN_END = /\b(?:BANK|HOSPITAL|CLINIC|SERVICES|AGENCY|INDUSTRIES|LINES|HOTEL|STORE|RESORT|ENTERPRISES?)$/i;
  const PARTICLE = /^(?:DE|DEL|DELA|DELOS|DELAS|LA|LAS|LOS|SAN|SANTA|SANTO|STA\.?|STO\.?|ST\.?|VDA\.?|VAN|VON|DI|DA|DU|MAC)$/i;
  const SMALL = new Set(['ng', 'mga', 'sa', 'of', 'the', 'and', 'for', 'in', 'on', 'to', 'by', 'at', 'or', 'y']);
  const ROMAN = /^(?:II|III|IV|VI|VII|VIII|IX)$/;

  /* ---------- Reading the page ---------- */
  function toLines(root) {
    const SKIP = /^(?:SCRIPT|STYLE|NOSCRIPT|SUP|NT|SELECT|TEXTAREA|IFRAME)$/;
    const BLOCK = /^(?:P|DIV|BR|TR|TD|TABLE|CENTER|BLOCKQUOTE|H[1-6]|LI|UL|OL|HR|SECTION|ARTICLE)$/;
    let out = '';
    (function walk(node) {
      for (const n of node.childNodes) {
        if (n.nodeType === 3) out += n.nodeValue.replace(/\s+/g, ' ');
        else if (n.nodeType === 1) {
          const tag = n.nodeName.toUpperCase();
          if (SKIP.test(tag) || n.id === 'ph-cite') continue;
          if (BLOCK.test(tag)) out += '\n';
          walk(n);
          if (BLOCK.test(tag)) out += '\n';
        }
      }
    })(root);
    return out.replace(/\u00AD/g, '').split('\n').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }

  // Learns how the decision itself capitalises each word (JGC, dela, McDonald's...)
  function learnCase(lines) {
    const seen = new Map();
    const words = lines.join(' ').slice(0, 60000).match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’.]*/g) || [];
    for (let w of words) {
      w = w.replace(/[.'’]+$/, '');
      if (!/^[A-ZÀ-Þ]|^[a-z][A-Z]/.test(w)) continue;
      const key = w.toUpperCase();
      if (!seen.has(key)) seen.set(key, new Map());
      const forms = seen.get(key);
      forms.set(w, (forms.get(w) || 0) + 1);
    }
    seen.text = lines.join(' ').slice(0, 60000);
    return seen;
  }

  function fixCase(text, seen, person) {
    let first = true;
    return text.replace(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’.]*/g, (raw) => {
      const tail = (raw.match(/[.'’]+$/) || [''])[0];
      const w = raw.slice(0, raw.length - tail.length);
      const isFirst = first;
      first = false;
      if (!isFirst && !tail.includes('.') && SMALL.has(w.toLowerCase())) return w.toLowerCase() + tail;
      if (w.length > 1 && w !== w.toUpperCase()) return raw; // already mixed case
      if (w.length === 1 || /^(?:[A-Z]\.)+[A-Z]$/.test(w) || ROMAN.test(w)) return w + tail;
      const plain = w.charAt(0) + w.slice(1).toLowerCase();
      if (SUFFIX.test(w) || PARTICLE.test(w)) return plain + tail;
      if (/^([A-Z])\1+$|^(?:CICL|UP|NLRC|SSS|GSIS|PNP|BIR)$/.test(w)) return w + tail; // AAA, XXX
      if (ENTITY.test(w) && /[AEIOU]/.test(w)) return plain + tail; // People, Bank, Court...
      const forms = seen && seen.get(w.toUpperCase());
      if (forms) {
        const mixed = [...forms].filter(([f]) => f !== f.toUpperCase()).sort((a, b) => b[1] - a[1]);
        if (mixed.length) return mixed[0][0] + tail;
        if (!person && w.length <= 5) return w + tail;
      }
      if (person) return plain + tail;
      if (!/[AEIOUYÀ-Ý]/.test(w) && !/^(?:ST|STA|STO|MR|MRS|DR|LTD)$/.test(w)) return w + tail; // no vowels: an acronym
      return plain + tail;
    });
  }

  /* ---------- Party names ---------- */
  const tidy = (s) => s.replace(/[*†‡]+/g, '').replace(/\.(?=[A-Z]{3})/g, '. ').replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/\s+(?:as|and|or)$/i, '').replace(/^[\s,;:.\-–]+|[\s,;:\-–]+$/g, '').trim();

  function surname(full) {
    const name = full.split(/\s+y\s+/i)[0]; // "Santos y Cruz" is cited as Santos
    const parts = name.split(',').map((s) => s.trim());
    let toks = parts[0].split(' ').filter(Boolean);
    let suffix = parts.slice(1).find((p) => SUFFIX.test(p)) || '';
    if (toks.length > 1 && SUFFIX.test(toks[toks.length - 1])) suffix = toks.pop();
    if (toks.length > 1) {
      let cut = -1; // the surname follows the last middle initial
      toks.forEach((t, i) => {
        if (i > 0 && i < toks.length - 1 && /^(?:[A-Z]\.?|[A-Z]{2}\.|(?:[A-Z]\.){2,})$/i.test(t) && !PARTICLE.test(t)) cut = i;
      });
      if (cut < 0) {
        cut = toks.length - 2;
        while (cut > 0 && PARTICLE.test(toks[cut])) cut--;
      }
      toks = toks.slice(cut + 1);
    }
    const last = toks.join(' ');
    if (!suffix) return last;
    return /^(?:JR|SR)/i.test(suffix) ? `${last}, ${suffix.replace(/\.?$/, '.')}` : `${last} ${suffix}`;
  }

  // "petitioners" / "petitioner" / unknown ("accused" reads the same either way)
  function roleNumber(text) {
    const m = text.match(ROLE);
    if (!m) return null;
    const run = m[0].match(/^[\W]*(?:(?:public|private|third|party|cross|counter|joint|petitioners?|respondents?|plaintiffs?|defendants?|accused|appellants?|appellees?|complainants?|movants?|intervenors?|oppositors?|protestants?|protestees?|claimants?|applicants?)\b[\s-]*)+/i)[0];
    if (/(?:er|nt|ff|ee|or)s\b/i.test(run)) return 'many';
    return /^\W*accused\W*$/i.test(run) ? null : 'one';
  }

  // "Spouses Henry and Janet Ko" -> "Ko"; "Spouses Eugenio Ponce and Emiliana Nerosa" -> "Ponce"
  function coupleSurname(pair, seen) {
    const bare = (n) => surname(n).replace(/,?\s+(?:JR|SR|II|III|IV)\.?$/i, '');
    const two = pair.split(/\s+(?:and|&)\s+/i);
    const a = bare(two[0]);
    if (two.length < 2) return a;
    const b = bare(two[1]);
    if (!/\s/.test(two[0].trim())) return b; // only a first name is given
    const text = (seen && seen.text) || '';
    const used = (n) => new RegExp(`\\b(?:spouses|sps\\.?)\\s+${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text);
    const count = (n) => text.split(n.charAt(0) + n.slice(1).toLowerCase()).length;
    if (a.toUpperCase() !== b.toUpperCase() && seen && seen.notes) seen.notes.push('The spouses are listed with different surnames. Check which one to use.');
    if (used(a) !== used(b)) return used(b) ? b : a;
    return count(b) > count(a) ? b : a;
  }

  // Splits off the first organization in a list, keeping commas and "and" that belong to its name.
  // Returns [name chunk, remaining chunks, number of "and"s that are part of the name]
  function joinSeries(lead, chunks, acronymFollows) {
    const listLead = !/\s/.test(lead) || (/\s(?:OF|FOR|ON|IN|NG|SA)\s/i.test(lead) && (!ENTITY_END.test(lead) || (OPEN_END.test(lead) && /\b(?:UNION|ASSOCIATION|FEDERATION|ALLIANCE|LEAGUE)\s+(?:OF|FOR|IN)\b/i.test(lead))) && !COMPLETE.test(lead) && !/^(?:REGISTER|SHERIFF|COURT|CITY|PROVINCE|MUNICIPALITY|REPUBLIC|HEIRS|ESTATE|JUDGE|PEOPLE)\b/i.test(lead));
    if (!listLead) return [lead, chunks, 0];
    for (let i = 0; i < chunks.length; i++) {
      const m = chunks[i].match(/^(?:(.*?)\s+)?(?:and|&)\s+(.+)$/i);
      if (m) {
        const before = (m[1] || '').trim();
        const rest = m[2].split(/\s+and\s+/i)[0];
        const simple = !/\s/.test(before) && !/\s[A-Z]\.\s/.test(rest) && !OFFICIAL.test(rest) && !HONORIFIC.test(rest);
        // A list of surnames must end like a firm: "Sycip, Gorres, Velayo & Company"
        const firm = /\s/.test(lead) || ENTITY.test(rest) || FIRM.test(rest);
        if ((simple && firm) || acronymFollows(chunks.slice(0, i + 1))) return [[lead, ...chunks.slice(0, i + 1)].join(', '), chunks.slice(i + 1), 1];
        break;
      }
      if (/\s/.test(chunks[i]) && !acronymFollows(chunks.slice(0, chunks.length))) break;
    }
    return [lead, chunks, 0];
  }

  // Returns the first-named party in full, plus "et al." if others are named with it
  function partyName(raw, seen) {
    const number = roleNumber(raw);
    // Drop "(NLRC)" and the like, but keep brackets inside a name: "Nippon Express (Philippines) Corporation"
    const inner = /\(([^),]*)\)(?=\s*,?\s*(?:INC|CORP|CORPORATION|CO|COMPANY|LTD|LIMITED|SDN|PTE)\b)/gi;
    const country = /\(((?:THE\s+)?(?:PHILIPPINES|PHILS?\.?|PHIL\.))\)/gi;
    const clean = (t) => t.replace(country, '\u27E8$1\u27E9').replace(inner, '\u27E8$1\u27E9').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\u27E8/g, '(').replace(/\u27E9/g, ')').replace(/\s+,/g, ',');
    let s = tidy(clean(raw));
    s = tidy(s.replace(ROLE, ''));
    let others = /\bet\.?\s*al\b/i.test(s);
    const tail = (s.match(TAIL) || [''])[0];
    s = tidy(s.replace(TAIL, ''));
    while (HONORIFIC.test(s)) s = s.replace(HONORIFIC, '');
    if (!s) return '';
    const done = (name) => name + (others ? SETTINGS.etAl : '');
    const spouses = /^(?:SPOUSES|SPS\.?)\s+/i;
    const group = spouses.test(s) || /^(?:HEIRS|ESTATE)\b/i.test(s);
    // "X, in his capacity as Secretary, and Y, respondents"
    if (number === 'many' && !group && /[,;]|\band\b/i.test(tail.replace(/^[\s,;]+/, ''))) others = true;
    if (/^PEOPLE\s+OF\s+THE\s+P\w+PPINES$/i.test(s)) return done('People of the Philippines'); // survives scanning typos

    // Couples: "Spouses Ko", "Heirs of Spouses Binay"
    const couple = s.match(/^((?:HEIRS|ESTATE)\s+OF\s+(?:THE\s+)?(?:LATE\s+)?)?(?:SPOUSES|SPS\.?)\s+(.+)$/i);
    if (couple) {
      const names = couple[2].replace(/,\s*(?=(?:JR|SR|II|III|IV)\b)/gi, ' ');
      const m = names.match(/^([^,;]+?)(?:\s+(?:and|&)\s+([^,;]+?))?(?=\s+(?:and|&)\s|[,;:]|$)/i);
      if (/[A-Z]{2}/i.test(names.slice(m[0].length))) others = true;
      const last = fixCase(coupleSurname(m[2] ? `${m[1]} and ${m[2]}` : m[1], seen), seen, true);
      return done((couple[1] ? fixCase(couple[1], null) : '') + 'Spouses ' + last);
    }

    // Keep only the first-named party
    let chunks = s.split(/\s*[,;]\s*/).filter(Boolean);
    const lead = chunks.shift().split(/:\s/);
    let first = lead[0];
    if (lead.length > 1 && group) chunks = []; // "Heirs of X: A, B and C" lists the heirs themselves
    const acronymFollows = (part) => {
      const end = part[part.length - 1];
      const at = raw.toUpperCase().indexOf(end.toUpperCase());
      const m = at >= 0 && raw.slice(at + end.length).match(/^\s*[([]\s*([A-Z][A-Z-]{2,})\s*[)\]]/);
      return !!m && m[1][0] === first[0].toUpperCase() && /\b(?:and|&)\b/i.test(end);
    };
    let ownAnds;
    [first, chunks, ownAnds] = joinSeries(first, chunks, acronymFollows);
    while (chunks.length && (SAME_NAME.test(chunks[0]) || (ENTITY.test(first) && UNIT.test(chunks[0]) && !/\b(?:and|court)\b/i.test(chunks[0])))) {
      const c = chunks.shift();
      const cut = c.match(/^(.*?)\s+(?:and\/or|and)\s+(.*)$/i);
      const keep = cut && !FIRM.test(cut[2]) ? cut[1] : c;
      first += ', ' + keep.replace(/^(JR|SR)$/i, '$1.');
      if (keep !== c) { others = true; break; }
    }
    // With a single party, what follows a comma is a title or address, not a person
    if (chunks.length && number !== 'one') others = true;
    const alt = first.split(/\s+and\/or\s+|\s+\/\s+|(?<=\.)\//i);
    if (alt.length > 1) { first = alt[0]; if (number !== 'one') others = true; }

    // "&" inside a company name, and "and Sons/Company/Associates", never separate parties
    const pieces = [];
    const isOrg = ENTITY.test(first);
    const bits = first.split(/(\s+(?:and|&)\s+)/i);
    for (let i = 0; i < bits.length; i += 2) {
      const sep = bits[i - 1] || '';
      const closed = /\b(?:INC|CORP|LTD|CORPORATION|INCORPORATED|LIMITED)\.?$/i.test(pieces[pieces.length - 1] || '');
      if (i && ((isOrg && sep.includes('&') && !closed) || FIRM.test(bits[i]) || ownAnds-- > 0)) pieces[pieces.length - 1] += sep + bits[i];
      else if (i) pieces.push(sep, bits[i]);
      else pieces.push(bits[0]);
    }
    const estate = /^(?:HEIRS|ESTATE)\s+OF\b/i.test(first);
    if (pieces.length > 1 && estate) {
      // "Heirs of Juan and Maria Cruz" is one party
      const other = OFFICIAL.test(pieces[2]) || ENTITY.test(pieces[2]);
      if (other || pieces.length > 3) { first = other ? pieces[0] : pieces.slice(0, 3).join(''); others = true; }
    } else if (pieces.length > 1) {
      const person = !ENTITY.test(pieces[0]) && (/\s[A-Z]\.\s/.test(pieces[0]) || OFFICIAL.test(pieces[2]) || !isOrg);
      if (person) {
        first = pieces[0];
        others = true;
        // "Juan and Maria Cruz": give Juan his surname
        if (!/\s/.test(first) && !/^([A-Z])\1+$/.test(first)) first += ' ' + surname(pieces[2]);
      } else {
        let end = 0;
        for (let i = 2; i < pieces.length && !end; i += 2) {
          const acc = pieces.slice(0, i - 1).join('');
          const next = pieces[i];
          if (OFFICIAL.test(next)) end = i; // "... and the Court of Appeals" is always another party
          else if (number !== 'one' && (/\s[A-Z]\.\s/.test(next) || (ENTITY_END.test(acc) && !(OPEN_END.test(acc) && MORE_NAME.test(next))))) end = i;
        }
        // "petitioners" with one "and" left over: the last "and" separates the parties
        if (!end && number === 'many' && !others) end = pieces.length - 1;
        if (end) { first = pieces.slice(0, end - 1).join(''); others = true; }
      }
    }
    first = first.trim();

    const entity = ENTITY.test(first) || WHOLE.test(first) || /\s(?:OF|FOR)\s/i.test(first);
    const name = fixCase(entity || !SETTINGS.surnamesOnly ? first : surname(first), seen, !entity);
    return done(name.replace(/\b(Inc|Corp|Ltd|Jr|Sr)$/, '$1.'));
  }

  /* ---------- Ponente ---------- */
  function justice(raw, title) {
    let n = raw.replace(/\s+/g, ' ').replace(/[\s,]+$/, '').trim();
    if (n === n.toUpperCase()) n = fixCase(n, null);
    n = n.replace(/\b([A-Z]\.)\s+(?=[A-Z]\.)/g, '$1').replace(/\s+(Jr|Sr)\b/g, ', $1'); // J. B. L. -> J.B.L.
    const bits = n.split(/\s*,\s*/).filter(Boolean);
    const suffix = bits.filter((b) => SUFFIX.test(b)).map((b) => b.replace(/\.?$/, '.'));
    const initials = bits.slice(1).filter((b) => !SUFFIX.test(b));
    let name = [...initials, bits[0]].join(' ');
    if (suffix.length) name += ', ' + suffix[0];
    const t = title.replace(/[\s.]/g, '').toUpperCase();
    const label = t === 'ACTINGCJ' ? 'Acting C.J.' : t === 'CJ' ? 'C.J.' : t === 'SAJ' ? 'S.A.J.' : 'J.';
    return `Per ${label} ${name}`;
  }

  /* ---------- Putting it together ---------- */
  function parseDocket(line) {
    const m = line.match(DOCKET);
    if (!m) return null;
    if (m[4]) return `UDK No. ${m[5]}`;
    const kind = /^Adm/i.test(m[1]) ? m[1] : m[1].replace(/\s+/g, '').toUpperCase();
    const many = /s$/i.test(m[2]) || /,|&|\band\b/i.test(m[3]);
    return `${kind} ${many ? 'Nos.' : 'No.'} ${m[3].replace(/\s+/g, ' ').replace(/-+$/, '').trim()}`;
  }
  const parseDate = (s) => {
    const m = s.match(DATE);
    return m && `${m[1].charAt(0).toUpperCase()}${m[1].slice(1).toLowerCase()} ${+m[2]}, ${m[3]}`;
  };

  function extract(doc, url) {
    const lines = toLines(doc.body);
    const notes = [];

    // The caption is a docket number with a date, followed by the parties.
    let at = -1, date = null, division = null;
    const startsWithDocket = (l) => { const k = l.search(DOCKET); return k >= 0 && /^\W*$/.test(l.slice(0, k)); };
    const candidate = (i) => {
      if (!startsWithDocket(lines[i]) || lines[i].length > 220) return null;
      const before = lines[i - 1] || '';
      return parseDate(lines[i]) || (before.length < 40 && !DOCKET.test(before) && parseDate(before)) || (lines[i + 1] && lines[i + 1].length < 40 && parseDate(lines[i + 1])) || null;
    };
    // Never look past the ponente line: footnotes are full of other cases' numbers.
    const stop = lines.findIndex((l) => PONENTE.test(l) || /^PER\s*CURIAM\b/i.test(l));
    const max = stop >= 0 ? stop : Math.min(lines.length, 150);
    for (let i = 0; i < max && at < 0; i++) {
      if (!DIVISION.test(lines[i])) continue;
      for (let j = i + 1; j <= i + 5 && j < lines.length; j++) {
        const d = candidate(j);
        if (d) { at = j; date = d; division = lines[i]; break; }
      }
    }
    for (let i = 0; i < max && at < 0; i++) {
      const d = candidate(i);
      if (d && !/^\W*(?:Decision|Resolution),/i.test(lines[i + 1] || '')) { at = i; date = d; }
    }
    if (at < 0) return null;

    const docket = parseDocket(lines[at]);
    if (division) {
      division = /BANC/i.test(division) ? 'En Banc' : fixCase(division.replace(/\.$/, '').toUpperCase(), null);
    }

    // Caption text, up to the heading, the ponente or the next consolidated case
    let i = at + 1, opinion = null, who = null;
    if (lines[i] && DATE.test(lines[i]) && lines[i].length < 40) i++;
    const title = [];
    let open = true;
    for (; i < Math.min(lines.length, at + 160); i++) {
      const l = lines[i];
      if (/^PER\s*CURIAM\b/i.test(l)) { who = 'Per Curiam'; break; }
      const p = l.match(PONENTE);
      if (p) { who = justice(p[1], p[2]); break; }
      if (HEADING.test(l)) { open = false; continue; }
      if (OPINION.test(l) && l.length < 80) { opinion = l; open = false; continue; }
      if (DIVIDER.test(l)) { open = false; continue; }
      if (startsWithDocket(l)) {
        if (title.length) {
          open = false;
          if (!notes.length) notes.push('Consolidated cases: only the first docket number is cited.');
        }
        continue;
      }
      if (l.length > 6000) break;
      if (open && !/^[♦\[(]\s*(?:Decision|Formerly)/i.test(l)) title.push(l);
    }

    // Lawphil lists the decision and its separate opinions above the caption
    const head = lines.slice(Math.max(0, at - 30), at);
    const main = head.map((l) => l.match(/^\W*(?:Decision|Resolution),\s*(.+?),?\s*\[(C?J|SAJ)\]/i)).find(Boolean);
    if (!opinion && /[a-z]\.html$/i.test(url || '') && /opinion/i.test(doc.title || '')) opinion = 'SEPARATE OPINION';
    if (opinion) {
      who = main ? justice(main[1], main[2]) : null;
      notes.push('This page is a separate opinion. The citation is for the main decision, with the ponente taken from the list at the top.');
    } else if (!who && main) who = justice(main[1], main[2]);

    const listed = head.map((l) => (DOCKET.test(l) ? parseDate(l) : null)).find(Boolean);
    if (listed && listed !== date) notes.push(`This page shows two dates: ${date} (caption) and ${listed} (top of page). Check which is right.`);

    const seen = learnCase(lines.slice(i + 1));
    seen.notes = notes;
    const caption = title.join(' ').replace(/\s+/g, ' ');
    // "Rosita V. Zamora, petitioner, vs. ..." - the right "v." follows petitioner/plaintiff
    const all = [...caption.matchAll(VERSUS)];
    const v = all.find((m) => ROLE_END.test(caption.slice(0, m.index))) || all.find((m) => /s/i.test(m[0])) || all[0];
    let parties;
    if (v) {
      const a = partyName(caption.slice(0, v.index + 1), seen);
      const b = partyName(caption.slice(v.index + v[0].length), seen);
      parties = `${a || '____'} v. ${b || '____'}`;
      if (!a || !b) notes.push('A party name could not be read.');
      if (/^IN\s+(?:RE|THE\s+MATTER)\b/i.test(caption)) notes.push('This is an "In the matter of" case. Check the first party name.');
    } else {
      parties = fixCase(tidy(caption).replace(/\.$/, ''), seen) || '____';
      notes.push('No "v." in the title, so the full title is used. Shorten it as needed.');
    }
    if (!who) notes.push('The ponente could not be read.');
    if (!division) notes.push('The page does not show the division.');

    const c = { parties, docket, date, per: who || 'Per J. ____', division: division || '____' };
    return { ...c, citation: SETTINGS.layout(c), notes };
  }

  /* ---------- Button ---------- */
  function copy(text) {
    if (typeof GM_setClipboard === 'function') GM_setClipboard(text, 'text');
    else navigator.clipboard.writeText(text);
  }

  function mount() {
    const found = extract(document, location.pathname);
    if (!found) return;
    const host = document.createElement('div');
    host.id = 'ph-cite';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        :host { all: initial; position: fixed; right: 18px; bottom: 18px; z-index: 2147483647; }
        * { box-sizing: border-box; font-family: system-ui, "Segoe UI", sans-serif; }
        .wrap { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
        button { background: #22344f; color: #fff; border: 0; border-radius: 6px; padding: 10px 14px; font-size: 14px; cursor: pointer; box-shadow: 0 2px 8px rgba(0,0,0,.25); }
        button:hover { background: #2f4668; }
        button:focus-visible, textarea:focus-visible { outline: 2px solid #c58a2b; outline-offset: 2px; }
        .panel { width: min(400px, calc(100vw - 36px)); background: #fff; color: #1d2430; border: 1px solid #c9cfd8; border-radius: 8px; padding: 12px; box-shadow: 0 4px 18px rgba(0,0,0,.2); }
        .panel[hidden] { display: none; }
        textarea { width: 100%; height: 84px; resize: vertical; border: 1px solid #c9cfd8; border-radius: 4px; padding: 8px; font-size: 14px; line-height: 1.45; color: #1d2430; background: #fff; }
        ul { margin: 8px 0 0; padding-left: 18px; font-size: 13px; line-height: 1.4; color: #7a4b00; }
        ul:empty { display: none; }
        @media print { :host { display: none !important; } }
      </style>
      <div class="wrap">
        <div class="panel" hidden>
          <textarea aria-label="Citation" spellcheck="false"></textarea>
          <ul></ul>
        </div>
        <button type="button">Copy citation</button>
      </div>`;
    const panel = root.querySelector('.panel');
    const box = root.querySelector('textarea');
    const btn = root.querySelector('button');
    box.value = found.citation;
    for (const n of found.notes) {
      const li = document.createElement('li');
      li.textContent = n;
      root.querySelector('ul').appendChild(li);
    }
    let timer;
    btn.addEventListener('click', () => {
      copy(box.value);
      panel.hidden = false;
      btn.textContent = 'Copied';
      clearTimeout(timer);
      timer = setTimeout(() => { btn.textContent = 'Copy citation'; }, 1600);
    });
    root.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { panel.hidden = true; btn.focus(); }
    });
    document.addEventListener('click', (e) => { if (e.target !== host) panel.hidden = true; });
    document.body.appendChild(host);
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { extract, partyName, justice };
  else mount();
})();
