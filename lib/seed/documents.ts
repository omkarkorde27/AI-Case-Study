import { DocPage, Region, SourceDocument } from '@/lib/types';
import { Rng, hashString } from './rng';

/**
 * Regions are generated lazily from the document id, and cached.
 *
 * Two consequences worth noting:
 *  - Upfront cost stays near zero even though the world holds ~2,600 documents.
 *  - Depth is effectively infinite: open any document in any return and it has
 *    real, highlightable boxes, so a reviewer poking around off the demo path
 *    never hits a dead end.
 *
 * Coordinates are percentages of the page, so highlighting a source region is a
 * CSS rule rather than image maths — pixel-exact at any zoom, zero asset weight.
 */

type BoxSpec = { box: string; label: string; x: number; y: number; w: number; h: number };

const W2_BOXES: BoxSpec[] = [
  { box: 'Box 1', label: 'Wages, tips, other compensation', x: 52, y: 26, w: 44, h: 7 },
  { box: 'Box 2', label: 'Federal income tax withheld', x: 52, y: 34, w: 44, h: 7 },
  { box: 'Box 3', label: 'Social security wages', x: 52, y: 42, w: 44, h: 7 },
  { box: 'Box 4', label: 'Social security tax withheld', x: 52, y: 50, w: 44, h: 7 },
  { box: 'Box 5', label: 'Medicare wages and tips', x: 52, y: 58, w: 44, h: 7 },
  { box: 'Box 6', label: 'Medicare tax withheld', x: 52, y: 66, w: 44, h: 7 },
  { box: 'Box 16', label: 'State wages, tips, etc.', x: 4, y: 80, w: 44, h: 7 },
  { box: 'Box 17', label: 'State income tax', x: 52, y: 80, w: 44, h: 7 },
];

const INT_BOXES: BoxSpec[] = [
  { box: 'Box 1', label: 'Interest income', x: 52, y: 30, w: 44, h: 8 },
  { box: 'Box 3', label: 'Interest on U.S. Savings Bonds', x: 52, y: 40, w: 44, h: 8 },
  { box: 'Box 4', label: 'Federal income tax withheld', x: 52, y: 50, w: 44, h: 8 },
  { box: 'Box 8', label: 'Tax-exempt interest', x: 52, y: 60, w: 44, h: 8 },
];

const DIV_BOXES: BoxSpec[] = [
  { box: 'Box 1a', label: 'Total ordinary dividends', x: 52, y: 28, w: 44, h: 8 },
  { box: 'Box 1b', label: 'Qualified dividends', x: 52, y: 38, w: 44, h: 8 },
  { box: 'Box 2a', label: 'Total capital gain distributions', x: 52, y: 48, w: 44, h: 8 },
  { box: 'Box 4', label: 'Federal income tax withheld', x: 52, y: 58, w: 44, h: 8 },
];

const M1098_BOXES: BoxSpec[] = [
  { box: 'Box 1', label: 'Mortgage interest received from payer', x: 52, y: 30, w: 44, h: 8 },
  { box: 'Box 2', label: 'Outstanding mortgage principal', x: 52, y: 40, w: 44, h: 8 },
  { box: 'Box 5', label: 'Mortgage insurance premiums', x: 52, y: 50, w: 44, h: 8 },
];

const K1_BOXES: BoxSpec[] = [
  { box: 'Box 1', label: 'Ordinary business income (loss)', x: 52, y: 26, w: 44, h: 7 },
  { box: 'Box 2', label: 'Net rental real estate income', x: 52, y: 34, w: 44, h: 7 },
  { box: 'Box 5', label: 'Interest income', x: 52, y: 42, w: 44, h: 7 },
  { box: 'Box 13', label: 'Other deductions', x: 52, y: 50, w: 44, h: 7 },
];

const NEC_BOXES: BoxSpec[] = [
  { box: 'Box 1', label: 'Nonemployee compensation', x: 52, y: 32, w: 44, h: 9 },
  { box: 'Box 4', label: 'Federal income tax withheld', x: 52, y: 44, w: 44, h: 9 },
];

const B_BOXES: BoxSpec[] = [
  { box: '1d', label: 'Proceeds', x: 40, y: 34, w: 26, h: 6 },
  { box: '1e', label: 'Cost or other basis', x: 68, y: 34, w: 26, h: 6 },
  { box: '1a', label: 'Description of property', x: 6, y: 34, w: 32, h: 6 },
];

const GENERIC_BOXES: BoxSpec[] = [
  { box: 'Total', label: 'Total amount', x: 52, y: 44, w: 44, h: 9 },
  { box: 'Date', label: 'Transaction date', x: 6, y: 44, w: 40, h: 9 },
];

function boxesFor(kind: SourceDocument['kind']): BoxSpec[] {
  switch (kind) {
    case 'W-2': return W2_BOXES;
    case '1099-INT': return INT_BOXES;
    case '1099-DIV': return DIV_BOXES;
    case '1099-NEC': return NEC_BOXES;
    case '1099-B': return B_BOXES;
    case '1098': return M1098_BOXES;
    case 'K-1': return K1_BOXES;
    default: return GENERIC_BOXES;
  }
}

const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Values pinned to the flagship's eight narrative documents, so the derivation
 * chains in `content.ts` point at numbers that actually appear on the forms.
 * Keyed `documentId::box`.
 */
export const PINNED_VALUES: Record<string, string> = {
  'doc_0142_000::Box 1': '84,200.00',
  'doc_0142_000::Box 2': '13,980.00',
  'doc_0142_000::Box 3': '84,200.00',
  'doc_0142_000::Box 5': '84,200.00',
  'doc_0142_001::Box 1': '12,400.00',
  'doc_0142_001::Box 2': '1,488.00',
  'doc_0142_002::Box 1': '1,180.00',
  'doc_0142_002::Box 8': '340.00',
  'doc_0142_003::Box 1a': '2,340.00',
  'doc_0142_003::Box 1b': '2,100.00',
  'doc_0142_004::Box 1a': '2,580.00',
  'doc_0142_004::Box 1b': '2,340.00',
  'doc_0142_005::Box 1': '84,200.00',
  'doc_0142_005::Box 2': '14,880.00',
  'doc_0142_006::Box 1': '11,240.00',
  'doc_0142_007::Box 2': '22,400.00',
};

export function regionId(documentId: string, box: string) {
  return `rg_${documentId.replace('doc_', '')}_${box.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
}

function buildPages(doc: SourceDocument): DocPage[] {
  const rng = new Rng(hashString(doc.id));
  const specs = boxesFor(doc.kind);
  const pages: DocPage[] = [];
  for (let p = 1; p <= doc.pageCount; p++) {
    const regions: Region[] = specs.map((s) => {
      const key = `${doc.id}::${s.box}`;
      const pinnedValue = PINNED_VALUES[key];
      const raw =
        pinnedValue ??
        (s.label.toLowerCase().includes('date')
          ? `06/${String(rng.int(1, 28)).padStart(2, '0')}/2025`
          : s.label.toLowerCase().includes('description')
            ? `${rng.int(10, 400)} sh ${rng.pick(['AAPL', 'VTI', 'MSFT', 'SCHD', 'BND'])}`
            : money(rng.money(400, 96000)));
      return {
        id: regionId(doc.id, s.box) + (p > 1 ? `_p${p}` : ''),
        documentId: doc.id,
        page: p,
        box: s.box,
        label: s.label,
        rawValue: raw,
        x: s.x, y: s.y, w: s.w, h: s.h,
      };
    });
    pages.push({ documentId: doc.id, page: p, regions });
  }
  return pages;
}

const pageCache = new Map<string, DocPage[]>();

export function getDocumentPages(doc: SourceDocument): DocPage[] {
  const hit = pageCache.get(doc.id);
  if (hit) return hit;
  const pages = buildPages(doc);
  pageCache.set(doc.id, pages);
  return pages;
}

export function findRegion(doc: SourceDocument, id: string): Region | null {
  for (const page of getDocumentPages(doc)) {
    const r = page.regions.find((x) => x.id === id);
    if (r) return r;
  }
  return null;
}
