// @vitest-environment happy-dom
import { describe, expect, it, afterEach, vi } from 'vitest';
import '@fzl/webcomponents-lit/document-reader';
import {
  readerBlocksFromText,
  readerPlainText,
  readerBlockOffsets,
  normalizeReaderBlocks,
  extractPdfRangeText,
} from '@fzl/webcomponents-lit/document-reader';

async function mount(props = {}) {
  const el = document.createElement('fzl-document-reader');
  Object.assign(el, props);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

afterEach(() => {
  document.body.innerHTML = '';
  document.documentElement.style.overflow = '';
});

describe('document-reader helpers', () => {
  it('readerBlocksFromText splits on blank lines and keeps single line breaks', () => {
    const blocks = readerBlocksFromText('Primeiro\r\nainda primeiro\r\n\r\n\r\nSegundo  \n\n');
    expect(blocks).toEqual([
      { type: 'paragraph', text: 'Primeiro\nainda primeiro' },
      { type: 'paragraph', text: 'Segundo' },
    ]);
  });

  it('readerPlainText joins blocks with \\n\\n (no list bullets) and offsets match', () => {
    const blocks = normalizeReaderBlocks([
      { type: 'heading', level: 1, text: 'Título', runs: [] },
      { type: 'list-item', text: 'item' },
      { type: 'paragraph', text: 'fim' },
    ]);
    const text = readerPlainText(blocks);
    expect(text).toBe('Título\n\nitem\n\nfim');
    const offsets = readerBlockOffsets(blocks);
    expect(offsets).toEqual([0, 8, 14]);
    blocks.forEach((b, i) => expect(text.slice(offsets[i], offsets[i] + b.text.length)).toBe(b.text));
  });
});

describe('<fzl-document-reader>', () => {
  it('registers both tags', () => {
    expect(customElements.get('fzl-document-reader')).toBeDefined();
    expect(customElements.get('fzl-lit-document-reader')).toBeDefined();
  });

  it('renders text as paragraphs and exposes plainText', async () => {
    const el = await mount({ text: 'Um\n\nDois' });
    const blocks = el.shadowRoot.querySelectorAll('.blk');
    expect(blocks.length).toBe(2);
    expect(blocks[1].textContent).toBe('Dois');
    expect(blocks[1].dataset.offset).toBe('4');
    expect(el.plainText).toBe('Um\n\nDois');
  });

  it('blocks take precedence over text and render headings/list items', async () => {
    const el = await mount({
      text: 'ignorado',
      blocks: [
        { type: 'heading', level: 2, text: 'Cap. 1' },
        { type: 'list-item', text: 'a' },
      ],
    });
    const root = el.shadowRoot;
    expect(root.querySelector('h3.blk').textContent).toBe('Cap. 1');
    expect(root.querySelector('.blk.li').textContent).toBe('a');
    expect(el.plainText).toBe('Cap. 1\n\na');
  });

  it('shows the empty state without content', async () => {
    const el = await mount();
    expect(el.shadowRoot.querySelector('.empty')).not.toBeNull();
  });

  it('shows title/meta and hides the toolbar on demand', async () => {
    const el = await mount({ text: 'x', documentTitle: 'Entrevista 3', meta: 'DOCX' });
    expect(el.shadowRoot.querySelector('.title').textContent).toBe('Entrevista 3');
    expect(el.shadowRoot.querySelector('.meta').textContent).toBe('DOCX');
    el.hideToolbar = true;
    await el.updateComplete;
    expect(el.shadowRoot.querySelector('.bar')).toBeNull();
  });

  it('A-/A+ change the font size within limits and emit preferences', async () => {
    const el = await mount({ text: 'x', fontSize: 34 });
    const events = [];
    el.addEventListener('fzl-reader-preferences-change', (e) => events.push(e.detail));
    el.stepFontSize(1);
    el.stepFontSize(1); // capped at 36
    await el.updateComplete;
    expect(el.fontSize).toBe(36);
    expect(events).toEqual([{ fontSize: 36, readingWidth: 'narrow' }]);
    expect(el.shadowRoot.querySelector('.page').style.fontSize).toBe('36px');
    el.fontSize = 3;
    await el.updateComplete;
    expect(el.fontSize).toBe(12);
  });

  it('toggles reading width', async () => {
    const el = await mount({ text: 'x' });
    el.toggleReadingWidth();
    await el.updateComplete;
    expect(el.readingWidth).toBe('wide');
    expect(el.getAttribute('reading-width')).toBe('wide');
    expect(el.shadowRoot.querySelector('.page').classList.contains('wide')).toBe(true);
  });

  it('falls back to immersive mode without the Fullscreen API and exits with Esc', async () => {
    const el = await mount({ text: 'x' });
    Object.defineProperty(el, 'nativeFullscreenSupported', { get: () => false });
    const events = [];
    el.addEventListener('fzl-reader-fullscreen-change', (e) => events.push(e.detail));

    await el.toggleFullscreen();
    await el.updateComplete;
    expect(el.fullscreen).toBe(true);
    expect(el.getAttribute('fullscreen-mode')).toBe('immersive');
    expect(document.documentElement.style.overflow).toBe('hidden');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await el.updateComplete;
    expect(el.fullscreen).toBe(false);
    expect(el.hasAttribute('fullscreen')).toBe(false);
    expect(document.documentElement.style.overflow).toBe('');
    expect(events).toEqual([
      { fullscreen: true, mode: 'immersive' },
      { fullscreen: false, mode: null },
    ]);
  });

  it('uses the native Fullscreen API when available', async () => {
    const el = await mount({ text: 'x' });
    let fsElement = null;
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fsElement });
    Object.defineProperty(el, 'nativeFullscreenSupported', { get: () => true });
    el.requestFullscreen = vi.fn(async () => {
      fsElement = el;
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    const exit = vi.fn(async () => {
      fsElement = null;
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });

    await el.enterFullscreen();
    expect(el.requestFullscreen).toHaveBeenCalled();
    expect(el.fullscreenMode).toBe('native');

    await el.exitFullscreen();
    expect(exit).toHaveBeenCalled();
    expect(el.fullscreen).toBe(false);

    delete document.fullscreenElement;
    delete document.exitFullscreen;
  });

  it('falls back to immersive when requestFullscreen is rejected', async () => {
    const el = await mount({ text: 'x' });
    Object.defineProperty(el, 'nativeFullscreenSupported', { get: () => true });
    el.requestFullscreen = vi.fn(async () => {
      throw new Error('denied');
    });
    await el.enterFullscreen();
    expect(el.fullscreenMode).toBe('immersive');
    await el.exitFullscreen();
    expect(el.fullscreen).toBe(false);
  });

  it('projects app buttons into the actions slot', async () => {
    const el = await mount({ text: 'x' });
    const btn = document.createElement('button');
    btn.slot = 'actions';
    el.appendChild(btn);
    const slot = el.shadowRoot.querySelector('slot[name="actions"]');
    expect(slot.assignedElements()).toContain(btn);
  });
});

// ------------------------------------------------------------------ fase 2
import { anchorSelection, buildTextQuote } from '@fzl/webcomponents-lit/document-reader';

const DOC = 'Primeiro parágrafo com texto.\n\nSegundo bloco: o projeto mudou a rotina.\n\nTerceiro: o projeto ajudou.';

function textNodeOf(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  return walker.nextNode();
}

describe('anchorSelection / buildTextQuote', () => {
  it('buildTextQuote returns text with prefix/suffix context', () => {
    const start = DOC.indexOf('o projeto mudou');
    const q = buildTextQuote(DOC, start, start + 9, 8);
    expect(q).toEqual({ text: 'o projeto', prefix: ' bloco: ', suffix: ' mudou a' });
  });

  it('keeps offsets when the text still matches', () => {
    const start = DOC.indexOf('Segundo');
    expect(anchorSelection(DOC, { start, end: start + 7, text: 'Segundo' })).toEqual({ start, end: start + 7 });
  });

  it('re-anchors by quote + context when the document changed', () => {
    const start = DOC.lastIndexOf('o projeto');
    const saved = { start, end: start + 9, ...buildTextQuote(DOC, start, start + 9) };
    const edited = 'Novo início inserido.\n\n' + DOC;
    const found = anchorSelection(edited, saved);
    expect(edited.slice(found.start, found.end)).toBe('o projeto');
    // second occurrence ("Terceiro: o projeto"), chosen by prefix/suffix
    expect(found.start).toBe(edited.lastIndexOf('o projeto'));
  });

  it('returns null when the text no longer exists', () => {
    expect(anchorSelection('outro texto', { start: 0, end: 5, text: 'sumiu', prefix: '', suffix: '' })).toBeNull();
  });
});

describe('<fzl-document-reader> selection & annotations', () => {
  it('rangeToSelection maps a DOM range to canonical offsets, quote and block', async () => {
    const el = await mount({ text: DOC });
    const blocks = el.shadowRoot.querySelectorAll('.blk');
    const node = textNodeOf(blocks[1]);
    const range = document.createRange();
    const local = node.data.indexOf('o projeto');
    range.setStart(node, local);
    range.setEnd(node, local + 9);
    const sel = el.rangeToSelection(range);
    const start = DOC.indexOf('o projeto');
    expect(sel.start).toBe(start);
    expect(sel.end).toBe(start + 9);
    expect(sel.text).toBe('o projeto');
    expect(sel.prefix).toBe(DOC.slice(start - 32, start));
    expect(sel.suffix).toBe(DOC.slice(start + 9, start + 41));
    expect(sel.blockIndex).toBe(1);
  });

  it('selection across blocks uses \\n\\n between them and trims whitespace', async () => {
    const el = await mount({ text: DOC });
    const blocks = el.shadowRoot.querySelectorAll('.blk');
    const a = textNodeOf(blocks[0]);
    const b = textNodeOf(blocks[1]);
    const range = document.createRange();
    range.setStart(a, a.data.length - 7); // " texto." region
    range.setEnd(b, 7);
    const sel = el.rangeToSelection(range);
    expect(sel.text).toBe('texto.\n\nSegundo');
    expect(DOC.slice(sel.start, sel.end)).toBe(sel.text);
    expect([sel.blockIndex, sel.endBlockIndex]).toEqual([0, 1]);
  });

  it('draws annotations without changing the text and keeps offsets valid', async () => {
    const start = DOC.indexOf('o projeto mudou');
    const el = await mount({
      text: DOC,
      annotations: [
        { id: 'a1', start, end: start + 15, color: 'tomato', title: 'Mudança' },
        { id: 'a2', start: start + 2, end: start + 9 },
      ],
    });
    const blocks = el.shadowRoot.querySelectorAll('.blk');
    expect(blocks[1].textContent).toBe('Segundo bloco: o projeto mudou a rotina.');
    const marks = [...blocks[1].querySelectorAll('mark.ann')];
    expect(marks.map((m) => m.textContent)).toEqual(['o ', 'projeto', ' mudou']);
    expect(marks[1].dataset.ids).toBe('a1 a2');
    expect(marks[1].dataset.top).toBe('a2');
    expect(marks[1].classList.contains('multi')).toBe(true);
    expect(marks[0].title).toBe('Mudança');

    // a range inside a mark still maps to the right offsets
    const node = textNodeOf(marks[1]);
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, 7);
    expect(el.rangeToSelection(range)).toMatchObject({ start: start + 2, end: start + 9, text: 'projeto' });
  });

  it('annotation spanning two blocks is drawn in both', async () => {
    const el = await mount({ text: DOC, annotations: [{ id: 'x', start: 20, end: 45 }] });
    const blocks = el.shadowRoot.querySelectorAll('.blk');
    expect(blocks[0].querySelector('mark').textContent).toBe(DOC.slice(20, 29));
    expect(blocks[1].querySelector('mark').textContent).toBe(DOC.slice(31, 45));
  });

  it('ignores invalid annotations and marks the active one', async () => {
    const el = await mount({
      text: DOC,
      annotations: [{ id: 'bad', start: 10, end: 5 }, { id: 'ok', start: 0, end: 8 }, { start: 0, end: 3 }],
      activeAnnotation: 'ok',
    });
    const marks = el.shadowRoot.querySelectorAll('mark.ann');
    expect(marks.length).toBe(1);
    expect(marks[0].classList.contains('active')).toBe(true);
  });

  it('clicking a highlight emits fzl-reader-annotation-click', async () => {
    const el = await mount({ text: DOC, annotations: [{ id: 'k1', start: 0, end: 8, title: 'T' }] });
    const got = [];
    el.addEventListener('fzl-reader-annotation-click', (e) => got.push(e.detail));
    el.shadowRoot.querySelector('mark.ann').click();
    expect(got).toHaveLength(1);
    expect(got[0].id).toBe('k1');
    expect(got[0].annotation.title).toBe('T');
  });

  it('scrollToAnnotation finds rendered highlights', async () => {
    const el = await mount({ text: DOC, annotations: [{ id: 'z', start: 0, end: 8 }] });
    expect(await el.scrollToAnnotation('z')).toBe(true);
    expect(el.shadowRoot.querySelector('mark.ann').classList.contains('flash')).toBe(true);
    expect(await el.scrollToAnnotation('nope')).toBe(false);
  });

  it('emits fzl-reader-selection / -clear from the document selection', async () => {
    const el = await mount({ text: DOC });
    const events = [];
    el.addEventListener('fzl-reader-selection', (e) => events.push(['sel', e.detail.text]));
    el.addEventListener('fzl-reader-selection-clear', () => events.push(['clear']));

    const node = textNodeOf(el.shadowRoot.querySelectorAll('.blk')[2]);
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, 8);
    vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((r) => setTimeout(r, 200));
    expect(el.selection.text).toBe('Terceiro');

    el.getSelectionRange.mockReturnValue(null);
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((r) => setTimeout(r, 200));
    expect(el.selection).toBeNull();
    expect(events).toEqual([['sel', 'Terceiro'], ['clear']]);
  });

  it('keeps the selection while focus is in slotted popover UI', async () => {
    const el = await mount({ text: DOC });
    const input = document.createElement('input');
    input.slot = 'selection-popover';
    el.appendChild(input);
    await el.updateComplete;

    const node = textNodeOf(el.shadowRoot.querySelector('.blk'));
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, 8);
    const spy = vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((r) => setTimeout(r, 200));
    await el.updateComplete;
    const pop = el.shadowRoot.querySelector('.sel-pop');
    expect(el.selection.text).toBe('Primeiro');

    input.focus();
    spy.mockReturnValue(null);
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((r) => setTimeout(r, 200));
    expect(el.selection).not.toBeNull();

    el.clearSelection();
    await el.updateComplete;
    expect(el.selection).toBeNull();
    expect(pop.hidden).toBe(true);
  });

  it('changing the content clears the selection', async () => {
    const el = await mount({ text: DOC });
    const node = textNodeOf(el.shadowRoot.querySelector('.blk'));
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, 8);
    vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((r) => setTimeout(r, 200));
    const cleared = vi.fn();
    el.addEventListener('fzl-reader-selection-clear', cleared);
    el.text = 'outro';
    await el.updateComplete;
    expect(cleared).toHaveBeenCalled();
  });
});

describe('<fzl-document-reader> pendingRange', () => {
  it('draws the pending passage (not clickable) and combines it with annotations', async () => {
    const el = await mount({ text: DOC, annotations: [{ id: 'a', start: 0, end: 8 }], pendingRange: { start: 4, end: 18 } });
    const block = el.shadowRoot.querySelector('.blk');
    expect(block.textContent).toBe(DOC.split('\n\n')[0]);
    const marks = [...block.querySelectorAll('mark.ann')];
    expect(marks.map((m) => [m.textContent, m.classList.contains('pending'), m.dataset.ids ?? null])).toEqual([
      ['Prim', false, 'a'],
      ['eiro', true, 'a'],
      [' parágrafo', true, null],
    ]);
    const clicks = vi.fn();
    el.addEventListener('fzl-reader-annotation-click', clicks);
    marks[2].click();
    expect(clicks).not.toHaveBeenCalled();
    el.pendingRange = null;
    await el.updateComplete;
    expect(block.querySelectorAll('mark.pending').length).toBe(0);
  });

  it('keeps the selection while pendingRange overlaps it', async () => {
    const el = await mount({ text: DOC });
    const node = textNodeOf(el.shadowRoot.querySelector('.blk'));
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, 8);
    const spy = vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((r) => setTimeout(r, 200));
    el.pendingRange = { start: el.selection.start, end: el.selection.end };
    spy.mockReturnValue(null);
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((r) => setTimeout(r, 200));
    expect(el.selection?.text).toBe('Primeiro');
  });
});

describe('<fzl-document-reader> popover timing', () => {
  it('fires fzl-reader-selection after the popover is visible and autofocuses its field', async () => {
    const el = await mount({ text: DOC, popoverAutofocus: true });
    const input = document.createElement('input');
    input.slot = 'selection-popover';
    el.appendChild(input);
    await el.updateComplete;
    let hiddenAtEvent = null;
    el.addEventListener('fzl-reader-selection', () => {
      hiddenAtEvent = el.shadowRoot.querySelector('.sel-pop').hidden;
    });
    const node = textNodeOf(el.shadowRoot.querySelector('.blk'));
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, 8);
    vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((r) => setTimeout(r, 200));
    expect(hiddenAtEvent).toBe(false);
    expect(document.activeElement).toBe(input);
  });
});

import { snapRangeToWords } from '@fzl/webcomponents-lit/document-reader';

describe('snap-to-words', () => {
  it('snapRangeToWords expands partial words (accents, hyphen, apostrophe)', () => {
    const t = 'a dificuldade de acessar a internet na escola';
    const s = t.indexOf('uldade');
    const e = t.indexOf('escola') + 3;
    const r = snapRangeToWords(t, s, e);
    expect(t.slice(r.start, r.end)).toBe('dificuldade de acessar a internet na escola');
    const u = 'o guarda-chuva d’água ação';
    const r2 = snapRangeToWords(u, u.indexOf('chu'), u.indexOf('água') + 2);
    expect(u.slice(r2.start, r2.end)).toBe('guarda-chuva d’água');
    expect(snapRangeToWords('um, dois', 0, 3)).toEqual({ start: 0, end: 3 });
  });

  it('emits the snapped selection and updates the visible selection', async () => {
    const el = await mount({ text: DOC, snapToWords: true });
    const node = textNodeOf(el.shadowRoot.querySelectorAll('.blk')[1]);
    const range = document.createRange();
    const i = node.data.indexOf('projeto');
    range.setStart(node, i + 2);
    range.setEnd(node, i + 11); // "ojeto mud"
    const select = vi.spyOn(el, 'selectOffsets');
    vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);
    const got = [];
    el.addEventListener('fzl-reader-selection', (e) => got.push(e.detail.text));
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((r) => setTimeout(r, 200));
    expect(got).toEqual(['projeto mudou']);
    const start = DOC.indexOf('projeto mudou');
    expect(select).toHaveBeenCalledWith(start, start + 13);
    expect(el.offsetsToRange(start, start + 13).toString()).toBe('projeto mudou');
  });
});

describe('page markers', () => {
  const blocks = [
    { type: 'paragraph', text: 'um', page: 1 },
    { type: 'paragraph', text: 'dois', page: 1 },
    { type: 'paragraph', text: 'três', page: 2 },
  ];

  it('renders a marker when the page changes, without adding text', async () => {
    const el = await mount({ blocks });
    const markers = [...el.shadowRoot.querySelectorAll('.pg')];
    expect(markers.map((m) => m.dataset.label)).toEqual(['p. 1', 'p. 2']);
    expect(markers.every((m) => m.textContent === '')).toBe(true);
    expect(el.plainText).toBe('um\n\ndois\n\ntrês');
    expect(el.pageAt(el.plainText.indexOf('três'))).toBe(2);
  });

  it('selection reports page and endPage', async () => {
    const el = await mount({ blocks });
    const b = el.shadowRoot.querySelectorAll('.blk');
    const range = document.createRange();
    range.setStart(textNodeOf(b[1]), 0);
    range.setEnd(textNodeOf(b[2]), 4);
    expect(el.rangeToSelection(range)).toMatchObject({ text: 'dois\n\ntrês', page: 1, endPage: 2 });
  });

  it('no page fields without pages', async () => {
    const el = await mount({ text: DOC });
    const range = document.createRange();
    const n = textNodeOf(el.shadowRoot.querySelector('.blk'));
    range.setStart(n, 0);
    range.setEnd(n, 8);
    expect(el.rangeToSelection(range).page).toBeUndefined();
  });
});

describe('aside panel', () => {
  it('shows a toolbar toggle only with aside content and toggles the panel', async () => {
    const el = await mount({ text: DOC });
    expect(el.shadowRoot.querySelector('button[aria-label="Abrir painel"]')).toBeNull();
    const list = document.createElement('ul');
    list.slot = 'aside';
    el.appendChild(list);
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    const btn = el.shadowRoot.querySelector('button[aria-label="Abrir painel"]');
    expect(btn).not.toBeNull();
    const aside = el.shadowRoot.querySelector('.aside');
    expect(aside.hidden).toBe(true);
    const events = [];
    el.addEventListener('fzl-reader-aside-toggle', (e) => events.push(e.detail.open));
    btn.click();
    await el.updateComplete;
    expect(el.asideOpen).toBe(true);
    expect(el.hasAttribute('aside-open')).toBe(true);
    expect(aside.hidden).toBe(false);
    el.toggleAside(false);
    await el.updateComplete;
    expect(events).toEqual([true, false]);
  });
});

describe('PDF mode in <fzl-document-reader>', () => {
  it('switches to PDF view mode when pdfSource is provided and toggles mode', async () => {
    const el = await mount({ text: DOC });
    expect(el.viewMode).toBe('text');

    el.pdfSource = new Uint8Array([1, 2, 3]);
    await el.updateComplete;
    expect(el.viewMode).toBe('pdf');

    // Toggles back to text
    el.toggleViewMode();
    await el.updateComplete;
    expect(el.viewMode).toBe('text');

    el.toggleViewMode();
    await el.updateComplete;
    expect(el.viewMode).toBe('pdf');
  });

  it('steps and resets PDF scale within bounds', async () => {
    const el = await mount({ pdfSource: new Uint8Array([1, 2, 3]) });
    await el.updateComplete;
    expect(el.pdfScale).toBe(1.15);

    el.stepPdfScale(0.2);
    expect(el.pdfScale).toBeCloseTo(1.35);

    el.resetPdfScale();
    expect(el.pdfScale).toBe(1.15);

    // Test upper bound
    el.stepPdfScale(3.0);
    expect(el.pdfScale).toBe(2.5);

    // Test lower bound
    el.stepPdfScale(-5.0);
    expect(el.pdfScale).toBe(0.6);
  });

  it('renders annotations in PDF mode and emits fzl-reader-annotation-click', async () => {
    const el = await mount({
      pdfSource: new Uint8Array([1, 2, 3]),
      annotations: [
        {
          id: 'q1',
          start: 0,
          end: 10,
          page: 1,
          color: '#2563eb',
          title: 'Trecho 1',
          rects: [{ left: 0.1, top: 0.2, width: 0.5, height: 0.05 }],
        },
      ],
    });
    // Mock pdfDoc
    el._pdfDoc = {
      numPages: 1,
      getPage: async () => ({
        getViewport: () => ({ width: 600, height: 800 }),
        render: () => ({ promise: Promise.resolve() }),
        getTextContent: async () => ({ items: [] }),
      }),
    };
    el._pdfPageCount = 1;
    await el.updateComplete;

    const highlight = el.shadowRoot.querySelector('.pdf-highlight');
    expect(highlight).not.toBeNull();
    expect(highlight.style.left).toBe('10%');
    expect(highlight.style.top).toBe('20%');

    let clicked = null;
    el.addEventListener('fzl-reader-annotation-click', (e) => {
      clicked = e.detail;
    });

    const annEl = el.shadowRoot.querySelector('.pdf-annotation');
    annEl.click();
    expect(clicked?.id).toBe('q1');
  });

  it('appends and relocates .endOfContent inside PDF .textLayer while selecting, then resets on pointerup', async () => {
    class MockTextLayer {
      constructor({ container }) {
        this.container = container;
      }
      async render() {
        const s1 = document.createElement('span');
        s1.textContent = 'Primeira linha';
        const s2 = document.createElement('span');
        s2.textContent = 'Segunda linha';
        this.container.append(s1, s2);
      }
    }
    const mockPdfjs = {
      TextLayer: MockTextLayer,
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 1,
          getPage: async () => ({
            getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale }),
            render: () => ({ promise: Promise.resolve() }),
            getTextContent: async () => ({ items: [] }),
          }),
        }),
      }),
    };

    const el = await mount({ pdfSource: new Uint8Array([1, 2, 3]), pdfjs: mockPdfjs });
    await vi.waitFor(() => {
      expect(el.shadowRoot.querySelectorAll('.textLayer span').length).toBe(2);
    });

    const textLayer = el.shadowRoot.querySelector('.textLayer');
    const spans = textLayer.querySelectorAll('span');
    const endDiv = textLayer.querySelector('.endOfContent');
    expect(endDiv).not.toBeNull();
    expect(textLayer.lastElementChild).toBe(endDiv);

    textLayer.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
    expect(textLayer.classList.contains('selecting')).toBe(true);

    const range = document.createRange();
    range.setStart(spans[0].firstChild, 0);
    range.setEnd(spans[0].firstChild, 8);
    vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);

    document.dispatchEvent(new Event('selectionchange'));
    expect(textLayer.classList.contains('selecting')).toBe(true);
    expect(spans[0].nextElementSibling).toBe(endDiv);
    expect(endDiv.nextElementSibling).toBe(spans[1]);

    window.dispatchEvent(new Event('pointerup'));
    expect(textLayer.classList.contains('selecting')).toBe(false);
    expect(textLayer.lastElementChild).toBe(endDiv);
    expect(endDiv.style.width).toBe('');
    expect(endDiv.style.height).toBe('');
  });

  it('extracts PDF selection across <br> with spaces, dehyphenation, and anchors in plainText', async () => {
    class MockTextLayer {
      constructor({ container }) {
        this.container = container;
      }
      async render() {
        const s1 = document.createElement('span');
        s1.textContent = 'Portanto, não';
        const br1 = document.createElement('br');
        const s2 = document.createElement('span');
        s2.textContent = 'podemos falar de difi-';
        const br2 = document.createElement('br');
        const s3 = document.createElement('span');
        s3.textContent = 'culdade em acessar.';
        this.container.append(s1, br1, s2, br2, s3);
      }
    }
    const mockPdfjs = {
      TextLayer: MockTextLayer,
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 1,
          getPage: async () => ({
            getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale }),
            render: () => ({ promise: Promise.resolve() }),
            getTextContent: async () => ({ items: [] }),
          }),
        }),
      }),
    };

    const fullParagraph = 'Introdução antes. Portanto, não podemos falar de dificuldade em acessar.';
    const el = await mount({
      pdfSource: new Uint8Array([1, 2, 3]),
      pdfjs: mockPdfjs,
      blocks: [{ type: 'paragraph', page: 1, text: fullParagraph }],
    });
    await vi.waitFor(() => {
      expect(el.shadowRoot.querySelectorAll('.textLayer span').length).toBe(3);
    });

    const spans = el.shadowRoot.querySelectorAll('.textLayer span');
    const range = document.createRange();
    range.setStart(spans[0].firstChild, 0);
    range.setEnd(spans[2].firstChild, spans[2].firstChild.data.length);
    vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);

    let emitted = null;
    el.addEventListener('fzl-reader-selection', (e) => {
      emitted = e.detail;
    });

    window.dispatchEvent(new Event('pointerup'));
    await vi.waitFor(() => {
      expect(emitted).not.toBeNull();
    });

    const expectedQuote = 'Portanto, não podemos falar de dificuldade em acessar.';
    const expectedStart = fullParagraph.indexOf(expectedQuote);
    expect(emitted.text).toBe(expectedQuote);
    expect(emitted.start).toBe(expectedStart);
    expect(emitted.end).toBe(expectedStart + expectedQuote.length);
    expect(emitted.prefix).toBe('Introdução antes. ');
    expect(emitted.suffix).toBe('');
    expect(emitted.page).toBe(1);
    expect(emitted.endPage).toBe(1);
  });

  it('extractPdfRangeText handles vertical line jumps, horizontal word gaps, and zero-gap splits', () => {
    const mkRect = (left, top, width, height) => ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON() {},
    });

    const layer = document.createElement('div');
    layer.className = 'textLayer';
    document.body.appendChild(layer);

    // Case 1: two lines separated vertically without <br>
    const l1 = document.createElement('span');
    l1.textContent = 'primeira';
    l1.getBoundingClientRect = () => mkRect(72, 100, 60, 14);
    const l2 = document.createElement('span');
    l2.textContent = 'segunda';
    l2.getBoundingClientRect = () => mkRect(72, 120, 60, 14);
    layer.append(l1, l2);

    const r1 = document.createRange();
    r1.setStart(l1.firstChild, 0);
    r1.setEnd(l2.firstChild, l2.firstChild.data.length);
    expect(extractPdfRangeText(r1)).toBe('primeira segunda');

    // Case 2: same line with horizontal gap (> height * 0.15)
    layer.innerHTML = '';
    const g1 = document.createElement('span');
    g1.textContent = 'afeto';
    g1.getBoundingClientRect = () => mkRect(72, 100, 40, 14);
    const g2 = document.createElement('span');
    g2.textContent = 'emoção';
    g2.getBoundingClientRect = () => mkRect(118, 100, 50, 14); // gap = 6 > 2.1
    layer.append(g1, g2);

    const r2 = document.createRange();
    r2.setStart(g1.firstChild, 0);
    r2.setEnd(g2.firstChild, g2.firstChild.data.length);
    expect(extractPdfRangeText(r2)).toBe('afeto emoção');

    // Case 3: same line without horizontal gap keeps a split word together
    layer.innerHTML = '';
    const w1 = document.createElement('span');
    w1.textContent = 'apren';
    w1.getBoundingClientRect = () => mkRect(72, 100, 40, 14);
    const w2 = document.createElement('span');
    w2.textContent = 'dizagem';
    w2.getBoundingClientRect = () => mkRect(112, 100, 55, 14); // gap = 0
    layer.append(w1, w2);

    const r3 = document.createRange();
    r3.setStart(w1.firstChild, 0);
    r3.setEnd(w2.firstChild, w2.firstChild.data.length);
    expect(extractPdfRangeText(r3)).toBe('aprendizagem');
  });

  it('emits clean PDF text with page and rects fallback when absent from plainText', async () => {
    class MockTextLayer {
      constructor({ container }) {
        this.container = container;
      }
      async render() {
        const s1 = document.createElement('span');
        s1.textContent = 'Revista Brasileira';
        const br = document.createElement('br');
        const s2 = document.createElement('span');
        s2.textContent = 'Vol. 17';
        this.container.append(s1, br, s2);
      }
    }
    const mockPdfjs = {
      TextLayer: MockTextLayer,
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 1,
          getPage: async () => ({
            getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale }),
            render: () => ({ promise: Promise.resolve() }),
            getTextContent: async () => ({ items: [] }),
          }),
        }),
      }),
    };

    const el = await mount({
      pdfSource: new Uint8Array([1, 2, 3]),
      pdfjs: mockPdfjs,
      blocks: [{ type: 'paragraph', page: 1, text: 'Corpo do artigo científico.' }],
    });
    await vi.waitFor(() => {
      expect(el.shadowRoot.querySelectorAll('.textLayer span').length).toBe(2);
    });

    const pageDiv = el.shadowRoot.querySelector('.pdf-page');
    pageDiv.getBoundingClientRect = () => ({ left: 0, top: 0, width: 600, height: 800, right: 600, bottom: 800, x: 0, y: 0 });

    const spans = pageDiv.querySelectorAll('.textLayer span');
    const range = document.createRange();
    range.setStart(spans[0].firstChild, 0);
    range.setEnd(spans[1].firstChild, spans[1].firstChild.data.length);
    range.getClientRects = () => [{ left: 60, top: 40, width: 120, height: 16, right: 180, bottom: 56 }];
    vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);

    let emitted = null;
    el.addEventListener('fzl-reader-selection', (e) => {
      emitted = e.detail;
    });

    window.dispatchEvent(new Event('pointerup'));
    await vi.waitFor(() => {
      expect(emitted).not.toBeNull();
    });

    expect(emitted.text).toBe('Revista Brasileira Vol. 17');
    expect(emitted.start).toBe(0);
    expect(emitted.end).toBe(emitted.text.length);
    expect(emitted.prefix).toBe('');
    expect(emitted.suffix).toBe('');
    expect(emitted.page).toBe(1);
    expect(emitted.rects).toEqual([{ left: 0.1, top: 0.05, width: 0.2, height: 0.02 }]);
  });

  it('disambiguates repeated PDF quotes by matching page number', async () => {
    class MockTextLayer {
      constructor({ container }) {
        this.container = container;
      }
      async render() {
        const pageDiv = this.container.closest('.pdf-page');
        const pageNum = pageDiv?.dataset.pageNumber;
        const s1 = document.createElement('span');
        s1.textContent = pageNum === '2' ? 'frase' : 'outro';
        const br = document.createElement('br');
        const s2 = document.createElement('span');
        s2.textContent = pageNum === '2' ? 'repetida' : 'trecho';
        this.container.append(s1, br, s2);
      }
    }
    const mockPdfjs = {
      TextLayer: MockTextLayer,
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 2,
          getPage: async () => ({
            getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale }),
            render: () => ({ promise: Promise.resolve() }),
            getTextContent: async () => ({ items: [] }),
          }),
        }),
      }),
    };

    const el = await mount({
      pdfSource: new Uint8Array([1, 2, 3]),
      pdfjs: mockPdfjs,
      blocks: [
        { type: 'paragraph', page: 1, text: 'Na página um: frase repetida aqui.' },
        { type: 'paragraph', page: 2, text: 'Na página dois: frase repetida aqui.' },
      ],
    });
    await vi.waitFor(() => {
      expect(el.shadowRoot.querySelectorAll('.pdf-page[data-page-number="2"] .textLayer span').length).toBe(2);
    });

    const spans = el.shadowRoot.querySelectorAll('.pdf-page[data-page-number="2"] .textLayer span');
    const range = document.createRange();
    range.setStart(spans[0].firstChild, 0);
    range.setEnd(spans[1].firstChild, spans[1].firstChild.data.length);
    vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);

    let emitted = null;
    el.addEventListener('fzl-reader-selection', (e) => {
      emitted = e.detail;
    });

    window.dispatchEvent(new Event('pointerup'));
    await vi.waitFor(() => {
      expect(emitted).not.toBeNull();
    });

    expect(emitted.page).toBe(2);
    expect(emitted.text).toBe('frase repetida');
    expect(emitted.start).toBe(el.plainText.lastIndexOf('frase repetida'));
    expect(emitted.end).toBe(emitted.start + 'frase repetida'.length);
  });
});

function createTouchEvent(type, points) {
  const ev = new Event(type, { cancelable: true, bubbles: true });
  Object.defineProperty(ev, 'touches', {
    configurable: true,
    value: points.map(([clientX, clientY], index) => ({ identifier: index, clientX, clientY })),
  });
  return ev;
}

describe('mobile pinch-to-zoom in fullscreen', () => {
  it('pinches to zoom PDF scale in fullscreen (supporting scale down to 0.3) and clears preview transform', async () => {
    const el = await mount({ pdfSource: new Uint8Array([1, 2, 3]) });
    el._pdfDoc = {
      numPages: 1,
      getPage: async () => ({
        getViewport: () => ({ width: 600, height: 800 }),
        render: () => ({ promise: Promise.resolve() }),
        getTextContent: async () => ({ items: [] }),
      }),
    };
    el._pdfPageCount = 1;
    await el.enterFullscreen();
    await el.updateComplete;

    const scroller = el.shadowRoot.querySelector('.scroller');
    const pdfContainer = el.shadowRoot.querySelector('.pdf-container');
    expect(el.pdfScale).toBe(1.15);

    scroller.dispatchEvent(createTouchEvent('touchstart', [[100, 200], [200, 200]]));
    const moveUp = createTouchEvent('touchmove', [[75, 200], [225, 200]]);
    scroller.dispatchEvent(moveUp);
    expect(moveUp.defaultPrevented).toBe(true);
    expect(pdfContainer.style.transform).toContain('scale(');
    await el.updateComplete;
    expect(el.shadowRoot.querySelector('.zoom-hud')?.textContent).toBe('173%');

    scroller.dispatchEvent(createTouchEvent('touchend', []));
    await el.updateComplete;
    expect(el.pdfScale).toBe(1.73);
    expect(pdfContainer.style.transform).toBe('');

    // Pinch in can go below 0.6 down to gesture floor 0.3
    scroller.dispatchEvent(createTouchEvent('touchstart', [[0, 200], [200, 200]]));
    scroller.dispatchEvent(createTouchEvent('touchmove', [[90, 200], [110, 200]]));
    scroller.dispatchEvent(createTouchEvent('touchend', []));
    await el.updateComplete;
    expect(el.pdfScale).toBe(0.3);

    await el.exitFullscreen();
  });

  it('pinches to change font size in text fullscreen and emits preferences', async () => {
    const el = await mount({ text: DOC, fontSize: 18 });
    await el.enterFullscreen();
    await el.updateComplete;

    let emitted = null;
    el.addEventListener('fzl-reader-preferences-change', (e) => {
      emitted = e.detail;
    });

    const scroller = el.shadowRoot.querySelector('.scroller');
    scroller.dispatchEvent(createTouchEvent('touchstart', [[100, 200], [200, 200]]));
    const moveUp = createTouchEvent('touchmove', [[75, 200], [225, 200]]);
    scroller.dispatchEvent(moveUp);
    expect(moveUp.defaultPrevented).toBe(true);
    expect(el.fontSize).toBe(27);

    scroller.dispatchEvent(createTouchEvent('touchend', []));
    await el.updateComplete;
    expect(emitted?.fontSize).toBe(27);

    // Respects MAX_FONT_SIZE (36)
    scroller.dispatchEvent(createTouchEvent('touchstart', [[100, 200], [150, 200]]));
    scroller.dispatchEvent(createTouchEvent('touchmove', [[0, 200], [300, 200]]));
    scroller.dispatchEvent(createTouchEvent('touchend', []));
    await el.updateComplete;
    expect(el.fontSize).toBe(36);

    await el.exitFullscreen();
  });

  it('ignores pinch-to-zoom when not in fullscreen', async () => {
    const el = await mount({ text: DOC, fontSize: 18, pdfSource: new Uint8Array([1, 2, 3]) });
    await el.updateComplete;
    expect(el.fullscreen).toBe(false);

    const scroller = el.shadowRoot.querySelector('.scroller');
    scroller.dispatchEvent(createTouchEvent('touchstart', [[100, 200], [200, 200]]));
    const moveEvt = createTouchEvent('touchmove', [[75, 200], [225, 200]]);
    scroller.dispatchEvent(moveEvt);
    scroller.dispatchEvent(createTouchEvent('touchend', []));

    expect(moveEvt.defaultPrevented).toBe(false);
    expect(el.pdfScale).toBe(1.15);
    expect(el.fontSize).toBe(18);
  });
});

describe('<fzl-document-reader> selection stability regressions', () => {
  function makePdfMocks(lines = ['Primeira linha', 'Segunda linha']) {
    class MockTextLayer {
      constructor({ container }) {
        this.container = container;
      }
      async render() {
        for (const line of lines) {
          const span = document.createElement('span');
          span.textContent = line;
          this.container.append(span);
        }
      }
    }
    return {
      TextLayer: MockTextLayer,
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 1,
          getPage: async () => ({
            getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale }),
            render: () => ({ promise: Promise.resolve() }),
            getTextContent: async () => ({ items: [] }),
          }),
        }),
      }),
    };
  }

  it('never makes .endOfContent selectable or flips modifyStart on repeated identical selectionchange', async () => {
    const el = await mount({ pdfSource: new Uint8Array([1, 2, 3]), pdfjs: makePdfMocks() });
    await vi.waitFor(() => {
      expect(el.shadowRoot.querySelectorAll('.textLayer span').length).toBe(2);
    });

    const textLayer = el.shadowRoot.querySelector('.textLayer');
    const spans = textLayer.querySelectorAll('span');
    const endDiv = textLayer.querySelector('.endOfContent');

    textLayer.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));

    const range = document.createRange();
    range.setStart(spans[0].firstChild, 0);
    range.setEnd(spans[0].firstChild, 8);
    vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);

    document.dispatchEvent(new Event('selectionchange'));
    expect(endDiv.style.userSelect).toBe('');
    expect(endDiv.style.width).toBe('');
    expect(endDiv.style.height).toBe('');
    expect(spans[0].nextElementSibling).toBe(endDiv);
    expect(endDiv.nextElementSibling).toBe(spans[1]);

    const insertSpy = vi.spyOn(textLayer, 'insertBefore');
    document.dispatchEvent(new Event('selectionchange'));
    expect(insertSpy).not.toHaveBeenCalled();
    expect(spans[0].nextElementSibling).toBe(endDiv);
    expect(endDiv.nextElementSibling).toBe(spans[1]);

    window.dispatchEvent(new Event('pointerup'));
  });

  it('detaches a range touching .endOfContent onto real span text before relocating endDiv on pointerup', async () => {
    const el = await mount({ pdfSource: new Uint8Array([1, 2, 3]), pdfjs: makePdfMocks() });
    await vi.waitFor(() => {
      expect(el.shadowRoot.querySelectorAll('.textLayer span').length).toBe(2);
    });

    const textLayer = el.shadowRoot.querySelector('.textLayer');
    const spans = textLayer.querySelectorAll('span');
    const endDiv = textLayer.querySelector('.endOfContent');

    textLayer.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
    const initialRange = document.createRange();
    initialRange.setStart(spans[0].firstChild, 0);
    initialRange.setEnd(spans[0].firstChild, 8);
    const rangeSpy = vi.spyOn(el, 'getSelectionRange').mockReturnValue(initialRange);
    document.dispatchEvent(new Event('selectionchange'));
    expect(spans[0].nextElementSibling).toBe(endDiv);

    const endRange = document.createRange();
    endRange.setStart(spans[0].firstChild, 0);
    endRange.setEnd(endDiv, 0);
    const sel = document.getSelection();
    sel.removeAllRanges();
    sel.addRange(endRange);
    rangeSpy.mockReturnValue(endRange);

    const events = [];
    const origAppend = textLayer.append.bind(textLayer);
    vi.spyOn(textLayer, 'append').mockImplementation((...nodes) => {
      if (nodes.includes(endDiv)) events.push('append');
      return origAppend(...nodes);
    });
    const origDetach = el._detachSelectionFromEndDiv.bind(el);
    vi.spyOn(el, '_detachSelectionFromEndDiv').mockImplementation((r, div) => {
      events.push('detach');
      return origDetach(r, div);
    });

    window.dispatchEvent(new Event('pointerup'));

    expect(events[0]).toBe('detach');
    expect(events[1]).toBe('append');
    expect(textLayer.lastElementChild).toBe(endDiv);
    expect(sel.rangeCount).toBe(1);
    const finalRange = sel.getRangeAt(0);
    expect(finalRange.endContainer).toBe(spans[0].firstChild);
    expect(finalRange.endOffset).toBe('Primeira linha'.length);
    expect(finalRange.toString()).toBe('Primeira linha');
  });

  it('blocks mid-drag selection reads and snapToWords mutations even when drag begins outside .scroller', async () => {
    const el = await mount({ text: DOC, snapToWords: true });
    const node = textNodeOf(el.shadowRoot.querySelectorAll('.blk')[1]);
    const range = document.createRange();
    const i = node.data.indexOf('projeto');
    range.setStart(node, i + 2);
    range.setEnd(node, i + 11); // "ojeto mud"

    const selectSpy = vi.spyOn(el, 'selectOffsets');
    vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);
    const got = [];
    el.addEventListener('fzl-reader-selection', (e) => got.push(e.detail.text));

    window.dispatchEvent(new MouseEvent('mousedown', { button: 0, buttons: 1, bubbles: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, clientX: 25, clientY: 25 }));
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((r) => setTimeout(r, 200));

    expect(selectSpy).not.toHaveBeenCalled();
    expect(got).toEqual([]);
    expect(el.selection).toBeNull();

    window.dispatchEvent(new MouseEvent('pointerup', { button: 0, clientX: 25, clientY: 25 }));
    await new Promise((r) => setTimeout(r, 50));

    expect(got).toEqual(['projeto mudou']);
    const start = DOC.indexOf('projeto mudou');
    expect(selectSpy).toHaveBeenCalledWith(start, start + 13);
  });

  it('applies user-select: none on toolbar and PDF .textLayer container while keeping spans selectable', async () => {
    const el = await mount({ pdfSource: new Uint8Array([1, 2, 3]), pdfjs: makePdfMocks() });
    const styles = el.constructor.elementStyles.map((s) => s.cssText ?? String(s)).join('\n');

    expect(styles).toMatch(/\.bar\s*\{[^}]*user-select:\s*none;/);
    const textLayerBlock = styles.match(/\.textLayer\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(textLayerBlock).toMatch(/user-select:\s*none;/);
    expect(textLayerBlock).not.toMatch(/user-select:\s*text;/);
    expect(styles).toMatch(/\.textLayer\s+span\s*\{[^}]*user-select:\s*text;/);
    expect(styles).toMatch(/\.textLayer\s+br\s*\{[^}]*user-select:\s*none;/);
    expect(styles).toMatch(/\.textLayer\s+\.endOfContent\s*\{[^}]*user-select:\s*none;/);
  });
});

describe('big selections in text (legislacao) and PDF modes', () => {
  it('resolves large multi-block text selections directly via boundary blocks without scanning all blocks', async () => {
    const blocks = Array.from({ length: 400 }, (_, i) => ({
      type: 'paragraph',
      text: `Art. ${i + 1}º Disposição normativa número ${i + 1} do texto consolidado.`,
    }));
    const el = await mount({ blocks });
    const blkEls = el.shadowRoot.querySelectorAll('.blk');
    expect(blkEls.length).toBe(400);

    const startNode = textNodeOf(blkEls[10]);
    const endNode = textNodeOf(blkEls[380]);
    const range = document.createRange();
    range.setStart(startNode, 0);
    range.setEnd(endNode, endNode.data.length);

    const intersectsSpy = vi.spyOn(range, 'intersectsNode');
    const detail = el.rangeToSelection(range);

    expect(detail).not.toBeNull();
    expect(detail.blockIndex).toBe(10);
    expect(detail.endBlockIndex).toBe(380);
    expect(detail.start).toBe(el.blockOffsets[10]);
    expect(detail.end).toBe(el.blockOffsets[380] + blocks[380].text.length);
    expect(detail.text.startsWith('Art. 11º Disposição normativa')).toBe(true);
    expect(detail.text.endsWith('número 381 do texto consolidado.')).toBe(true);
    expect(intersectsSpy).not.toHaveBeenCalled();
  });

  it('clamps selection popover position inside .scroller viewport for tall selections in both modes', async () => {
    const blocks = Array.from({ length: 20 }, (_, i) => ({
      type: 'paragraph',
      text: `Parágrafo ${i + 1} com conteúdo suficiente para seleção extensa.`,
    }));
    const el = await mount({ blocks });
    const scroller = el.shadowRoot.querySelector('.scroller');
    const page = el.shadowRoot.querySelector('.page');
    scroller.getBoundingClientRect = () => ({ left: 0, top: 50, right: 800, bottom: 550, width: 800, height: 500, x: 0, y: 50 });
    page.getBoundingClientRect = () => ({ left: 40, top: -300, right: 760, bottom: 1700, width: 720, height: 2000, x: 40, y: -300 });

    const startNode = textNodeOf(el.shadowRoot.querySelectorAll('.blk')[1]);
    const endNode = textNodeOf(el.shadowRoot.querySelectorAll('.blk')[18]);
    const range = document.createRange();
    range.setStart(startNode, 0);
    range.setEnd(endNode, endNode.data.length);
    range.getBoundingClientRect = () => ({ left: 100, top: 80, right: 600, bottom: 1400, width: 500, height: 1320, x: 100, y: 80 });
    vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);

    window.dispatchEvent(new Event('pointerup'));
    await new Promise((r) => setTimeout(r, 30));

    // Anchor Y clamped to scroller.bottom - 56 = 494; page.top = -300 -> top = 794 (instead of 1408 - (-300) = 1708)
    expect(el._popoverPos.top).toBe(494 - -300);
  });

  it('emits per-page normalized rects and renders highlights on every page of a multi-page PDF selection', async () => {
    const pageTexts = {
      1: ['Primeira página traz os fundamentos iniciais do caso analisado neste processo administrativo.'],
      2: ['Segunda página continua a exposição técnica detalhada sobre os critérios de avaliação adotados.'],
      3: ['Terceira página conclui o parecer jurídico com todas as recomendações finais da relatoria.'],
    };

    class MultiPageTextLayer {
      constructor({ container }) {
        this.container = container;
      }
      async render() {
        const pageNum = Number(this.container.closest('.pdf-page')?.dataset.pageNumber || '1');
        for (const line of pageTexts[pageNum] || []) {
          const s = document.createElement('span');
          s.textContent = line;
          const topOffset = (pageNum - 1) * 820 + 100;
          s.getBoundingClientRect = () => ({
            left: 50,
            top: topOffset,
            width: 400,
            height: 20,
            right: 450,
            bottom: topOffset + 20,
            x: 50,
            y: topOffset,
          });
          this.container.append(s);
        }
      }
    }

    const mockPdfjs = {
      TextLayer: MultiPageTextLayer,
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 3,
          getPage: async () => ({
            getViewport: ({ scale }) => ({ width: 500 * scale, height: 800 * scale }),
            render: () => ({ promise: Promise.resolve() }),
            getTextContent: async () => ({ items: [] }),
          }),
        }),
      }),
    };

    const blocks = [
      { type: 'paragraph', page: 1, text: pageTexts[1][0] },
      { type: 'paragraph', page: 2, text: 'Cabeçalho intercalado diferente apenas na página dois do PDF extraído.' },
      { type: 'paragraph', page: 3, text: pageTexts[3][0] },
    ];

    const el = await mount({
      pdfSource: new Uint8Array([1, 2, 3]),
      pdfjs: mockPdfjs,
      blocks,
      pdfScale: 1,
    });
    await vi.waitFor(() => {
      expect(el.shadowRoot.querySelectorAll('.textLayer span').length).toBeGreaterThanOrEqual(2);
    });
    // Render page 3 explicitly (as IntersectionObserver would when scrolled into view)
    await el._renderPage(3);
    await el.updateComplete;

    const pageEls = el.shadowRoot.querySelectorAll('.pdf-page');
    pageEls.forEach((pEl, idx) => {
      const pTop = idx * 820;
      pEl.getBoundingClientRect = () => ({
        left: 0,
        top: pTop,
        width: 500,
        height: 800,
        right: 500,
        bottom: pTop + 800,
        x: 0,
        y: pTop,
      });
    });

    const p1Span = pageEls[0].querySelector('.textLayer span');
    const p3Span = pageEls[2].querySelector('.textLayer span');
    const range = document.createRange();
    range.setStart(p1Span.firstChild, 0);
    range.setEnd(p3Span.firstChild, p3Span.firstChild.data.length);
    range.getClientRects = () => [
      { left: 50, top: 100, width: 400, height: 20, right: 450, bottom: 120 },
      { left: 50, top: 920, width: 400, height: 20, right: 450, bottom: 940 },
      { left: 50, top: 1740, width: 400, height: 20, right: 450, bottom: 1760 },
    ];
    vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);

    let emitted = null;
    el.addEventListener('fzl-reader-selection', (e) => {
      emitted = e.detail;
    });

    window.dispatchEvent(new Event('pointerup'));
    await vi.waitFor(() => {
      expect(emitted).not.toBeNull();
    });

    expect(emitted.page).toBe(1);
    expect(emitted.endPage).toBe(3);
    // Boundary anchoring recovers the true start/end across page 1..3 despite page 2 text divergence
    expect(emitted.start).toBe(0);
    expect(emitted.end).toBe(el.plainText.length);
    expect(emitted.blockIndex).toBe(0);
    expect(emitted.endBlockIndex).toBe(2);

    // Every rect is normalized to [0..1] relative to its own page and tagged with its page
    expect(emitted.rects).toEqual([
      { left: 0.1, top: 100 / 800, width: 0.8, height: 20 / 800, page: 1 },
      { left: 0.1, top: 100 / 800, width: 0.8, height: 20 / 800, page: 2 },
      { left: 0.1, top: 100 / 800, width: 0.8, height: 20 / 800, page: 3 },
    ]);

    // Saving as annotation renders highlight boxes on page 1, page 2, and page 3
    el.annotations = [
      {
        id: 'multi-1',
        start: emitted.start,
        end: emitted.end,
        page: emitted.page,
        rects: emitted.rects,
      },
    ];
    await el.updateComplete;

    expect(pageEls[0].querySelectorAll('.pdf-highlight').length).toBe(1);
    expect(pageEls[1].querySelectorAll('.pdf-highlight').length).toBe(1);
    expect(pageEls[2].querySelectorAll('.pdf-highlight').length).toBe(1);
  });
});

describe('<fzl-document-reader> confirm-discard-selection', () => {
  it('opens a modal widget instead of window.confirm and keeps visible pending highlight on continue', async () => {
    const el = await mount({ text: 'Primeiro parágrafo selecionado para análise qualitativa.' });
    el.confirmDiscardSelection = true;
    await el.updateComplete;

    const startNode = textNodeOf(el.shadowRoot.querySelector('.blk'));
    const range = document.createRange();
    range.setStart(startNode, 0);
    range.setEnd(startNode, 18);
    const rangeSpy = vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);

    window.dispatchEvent(new Event('pointerup'));
    await vi.waitFor(() => {
      expect(el.selection).not.toBeNull();
    });

    let cleared = 0;
    let continued = 0;
    el.addEventListener('fzl-reader-selection-clear', () => {
      cleared += 1;
    });
    el.addEventListener('fzl-reader-selection-continue', () => {
      continued += 1;
    });

    const prevConfirm = window.confirm;
    const confirmMock = vi.fn();
    window.confirm = confirmMock;
    try {
      // Simulate focus resting on host (.scroller inside shadow DOM) when selection collapses
      const prevActive = Object.getOwnPropertyDescriptor(document, 'activeElement');
      Object.defineProperty(document, 'activeElement', { configurable: true, get: () => el });
      try {
        rangeSpy.mockReturnValue(null);
        document.dispatchEvent(new Event('selectionchange'));
        await new Promise((r) => setTimeout(r, 180));
        await el.updateComplete;
      } finally {
        if (prevActive) Object.defineProperty(document, 'activeElement', prevActive);
        else delete document.activeElement;
      }

      expect(confirmMock).not.toHaveBeenCalled();
      expect(el.discardModalOpen).toBe(true);
      const modal = el.shadowRoot.querySelector('.selection-modal');
      expect(modal).not.toBeNull();
      expect(modal.querySelector('.selection-modal-quote').textContent).toContain('Primeiro parágrafo');
      expect(el.shadowRoot.querySelector('mark.ann.pending')?.textContent).toBe('Primeiro parágrafo');

      // Continue selecting keeps selection active & visibly highlighted and does not re-open modal
      modal.querySelector('[data-action="continue"]').click();
      await vi.waitFor(() => {
        expect(el.discardModalOpen).toBe(false);
      });
      await new Promise((r) => setTimeout(r, 200));
      await el.updateComplete;

      expect(el.discardModalOpen).toBe(false);
      expect(el.selection).not.toBeNull();
      expect(el.selection.start).toBe(0);
      expect(el.selection.end).toBe(18);
      expect(continued).toBe(1);
      expect(cleared).toBe(0);
      expect(el.shadowRoot.querySelector('mark.ann.pending')?.textContent).toBe('Primeiro parágrafo');

      // Another selectionchange outside re-opens the modal; discard clears everything
      document.dispatchEvent(new Event('selectionchange'));
      await new Promise((r) => setTimeout(r, 180));
      await el.updateComplete;

      expect(el.discardModalOpen).toBe(true);
      el.shadowRoot.querySelector('[data-action="discard"]').click();
      await el.updateComplete;

      expect(confirmMock).not.toHaveBeenCalled();
      expect(el.discardModalOpen).toBe(false);
      expect(el.selection).toBeNull();
      expect(el.shadowRoot.querySelector('mark.ann.pending')).toBeNull();
      expect(cleared).toBe(1);
    } finally {
      window.confirm = prevConfirm;
    }
  });

  it('lets the user provide and save a label directly from the selection modal', async () => {
    const el = await mount({ text: 'Primeiro parágrafo selecionado para análise qualitativa.' });
    el.confirmDiscardSelection = true;
    await el.updateComplete;

    const startNode = textNodeOf(el.shadowRoot.querySelector('.blk'));
    const range = document.createRange();
    range.setStart(startNode, 0);
    range.setEnd(startNode, 18);
    const rangeSpy = vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);

    window.dispatchEvent(new Event('pointerup'));
    await vi.waitFor(() => {
      expect(el.selection).not.toBeNull();
    });

    const labelInputs = [];
    let savedDetail = null;
    el.addEventListener('fzl-reader-selection-label-input', (e) => labelInputs.push(e.detail.label));
    el.addEventListener('fzl-reader-selection-save', (e) => {
      savedDetail = e.detail;
    });

    rangeSpy.mockReturnValue(null);
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((r) => setTimeout(r, 180));
    await el.updateComplete;

    const input = el.shadowRoot.querySelector('[data-role="selection-label-input"]');
    const saveBtn = el.shadowRoot.querySelector('[data-action="save"]');
    expect(saveBtn.disabled).toBe(true);

    input.value = 'Categoria emergente';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await el.updateComplete;

    expect(labelInputs).toEqual(['Categoria emergente']);
    expect(saveBtn.disabled).toBe(false);

    saveBtn.click();
    await el.updateComplete;

    expect(savedDetail).not.toBeNull();
    expect(savedDetail.label).toBe('Categoria emergente');
    expect(savedDetail.title).toBe('Categoria emergente');
    expect(savedDetail.selection).toMatchObject({ start: 0, end: 18 });
    expect(el.discardModalOpen).toBe(false);
    expect(el.selection).toBeNull();
    expect(el.shadowRoot.querySelector('mark.ann.pending')).toBeNull();
  });

  it('keeps PDF pending highlight visible when continuing from the selection modal', async () => {
    class MockTextLayer {
      constructor({ container }) {
        this.container = container;
      }
      async render() {
        const s1 = document.createElement('span');
        s1.textContent = 'Trecho em PDF';
        this.container.append(s1);
      }
    }
    const mockPdfjs = {
      TextLayer: MockTextLayer,
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 1,
          getPage: async () => ({
            getViewport: ({ scale }) => ({ width: 500 * scale, height: 800 * scale }),
            render: () => ({ promise: Promise.resolve() }),
            getTextContent: async () => ({ items: [] }),
          }),
        }),
      }),
    };

    const el = await mount({
      pdfSource: new Uint8Array([1, 2, 3]),
      pdfjs: mockPdfjs,
      pdfScale: 1,
      confirmDiscardSelection: true,
    });
    await vi.waitFor(() => {
      expect(el.shadowRoot.querySelectorAll('.textLayer span').length).toBe(1);
    });

    const pageEl = el.shadowRoot.querySelector('.pdf-page');
    pageEl.getBoundingClientRect = () => ({ left: 0, top: 0, width: 500, height: 800, right: 500, bottom: 800, x: 0, y: 0 });
    const span = pageEl.querySelector('.textLayer span');
    const range = document.createRange();
    range.setStart(span.firstChild, 0);
    range.setEnd(span.firstChild, span.firstChild.data.length);
    range.getClientRects = () => [{ left: 50, top: 80, width: 200, height: 20, right: 250, bottom: 100 }];
    const rangeSpy = vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);

    window.dispatchEvent(new Event('pointerup'));
    await vi.waitFor(() => {
      expect(el.selection).not.toBeNull();
    });

    rangeSpy.mockReturnValue(null);
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((r) => setTimeout(r, 180));
    await el.updateComplete;

    expect(el.discardModalOpen).toBe(true);
    expect(pageEl.querySelectorAll('.pdf-highlight.pending').length).toBe(1);

    el.shadowRoot.querySelector('[data-action="continue"]').click();
    await vi.waitFor(() => {
      expect(el.discardModalOpen).toBe(false);
    });
    await el.updateComplete;

    expect(el.selection).not.toBeNull();
    expect(pageEl.querySelectorAll('.pdf-highlight.pending').length).toBe(1);
  });

  it('allows host to prevent discard modal via cancelable fzl-reader-selection-discard-request', async () => {
    const el = await mount({ text: 'Trecho protegido por barra de seleção externa.' });
    el.confirmDiscardSelection = true;
    await el.updateComplete;

    const startNode = textNodeOf(el.shadowRoot.querySelector('.blk'));
    const range = document.createRange();
    range.setStart(startNode, 0);
    range.setEnd(startNode, 15);
    const rangeSpy = vi.spyOn(el, 'getSelectionRange').mockReturnValue(range);

    window.dispatchEvent(new Event('pointerup'));
    await vi.waitFor(() => {
      expect(el.selection).not.toBeNull();
    });

    const prevConfirm = window.confirm;
    const confirmMock = vi.fn();
    window.confirm = confirmMock;
    try {
      el.addEventListener('fzl-reader-selection-discard-request', (e) => {
        e.preventDefault();
      });
      rangeSpy.mockReturnValue(null);

      document.dispatchEvent(new Event('selectionchange'));
      await new Promise((r) => setTimeout(r, 180));
      await el.updateComplete;

      expect(confirmMock).not.toHaveBeenCalled();
      expect(el.discardModalOpen).toBe(false);
      expect(el.selection).not.toBeNull();
      expect(el.shadowRoot.querySelector('mark.ann.pending')?.textContent).toBe('Trecho protegid');
    } finally {
      window.confirm = prevConfirm;
    }
  });
});




