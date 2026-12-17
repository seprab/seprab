// Projects page: animated covers that play on hover (or when scrolled into
// view on touch screens), and cards that open into a larger sheet. Without
// JavaScript every card is complete and the GIFs simply play.

const grid = document.querySelector<HTMLElement>('.projects-grid');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

// ---- live previews -----------------------------------------------------------
// Each GIF shows its first frame, painted onto a canvas, until it is played.
function setupPreview(cover: HTMLElement) {
  const img = cover.querySelector('img');
  if (!img) return;
  const src = img.currentSrc || img.src;
  const poster = () => {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.setAttribute('aria-hidden', 'true');
    try {
      c.getContext('2d')?.drawImage(img, 0, 0);
    } catch {
      return; // leave the GIF playing if it can't be drawn
    }
    cover.prepend(c);
    cover.classList.add('paused');
  };
  if (img.complete && img.naturalWidth) poster();
  else img.addEventListener('load', poster, { once: true });

  const card = cover.closest<HTMLElement>('.card')!;
  const play = () => {
    if (!cover.classList.contains('paused')) return;
    img.src = src; // restarts the GIF from its first frame
    cover.classList.remove('paused');
  };
  const pause = () => cover.querySelector('canvas') && cover.classList.add('paused');

  if (finePointer) {
    card.addEventListener('pointerenter', play);
    card.addEventListener('pointerleave', pause);
    card.addEventListener('focusin', play);
    card.addEventListener('focusout', pause);
  } else {
    // touch: play while the card is in the middle of the screen
    new IntersectionObserver(
      ([e]) => (e.isIntersecting ? play() : pause()),
      { rootMargin: '-30% 0px -30% 0px' },
    ).observe(card);
  }
}

if (grid && !reduced) {
  grid.querySelectorAll<HTMLElement>('.cover.animated').forEach(setupPreview);
}

// ---- open a card into a sheet ------------------------------------------------
const sheet = document.querySelector<HTMLDialogElement>('dialog.project-sheet');
if (grid && sheet) {
  grid.classList.add('enhanced'); // clamps descriptions; the sheet shows them in full
  const panel = sheet.querySelector<HTMLElement>('.sheet-panel')!;
  const sheetCover = sheet.querySelector<HTMLElement>('.sheet-cover')!;
  const title = sheet.querySelector<HTMLElement>('h2')!;
  const desc = sheet.querySelector<HTMLElement>('.sheet-desc')!;
  const tags = sheet.querySelector<HTMLElement>('.sheet-tags')!;
  let from: HTMLElement | null = null;

  const vt = (update: () => void): ViewTransition | undefined => {
    if (reduced || !('startViewTransition' in document)) {
      update();
      return undefined;
    }
    document.documentElement.classList.add('vt-sheet');
    const t = document.startViewTransition(update);
    t.finished.finally(() => document.documentElement.classList.remove('vt-sheet'));
    return t;
  };
  const name = (el: Element | null | undefined, n: string) => el && ((el as HTMLElement).style.viewTransitionName = n);

  const fill = (card: HTMLElement) => {
    const cover = card.querySelector<HTMLElement>('.cover')!;
    sheetCover.className = `sheet-cover ${cover.classList.contains('art') ? 'art' : ''}`;
    const img = cover.querySelector('img');
    sheetCover.innerHTML = img
      ? `<img src="${img.src}" alt="">`
      : cover.innerHTML;
    title.textContent = card.querySelector('.title')!.textContent;
    desc.textContent = card.querySelector('.desc')!.textContent;
    tags.innerHTML = card.querySelector('.tags')?.innerHTML ?? '';
  };

  const open = (card: HTMLElement) => {
    from = card;
    fill(card);
    name(card, 'project-sheet');
    name(card.querySelector('.cover'), 'project-cover');
    vt(() => {
      name(card, '');
      name(card.querySelector('.cover'), '');
      name(panel, 'project-sheet');
      name(sheetCover, 'project-cover');
      sheet.showModal();
    });
  };

  const close = () => {
    if (!sheet.open) return;
    const card = from;
    const cover = card?.querySelector('.cover');
    const t = vt(() => {
      name(panel, '');
      name(sheetCover, '');
      sheet.close();
      name(card, 'project-sheet');
      name(cover, 'project-cover');
    });
    const cleanup = () => {
      name(card, '');
      name(cover, '');
    };
    if (t) t.finished.finally(cleanup);
    else cleanup();
    card?.querySelector<HTMLElement>('.title')?.focus({ preventScroll: true });
  };

  grid.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('a')) return; // the chips keep working as plain links
    const card = t.closest<HTMLElement>('.card');
    if (card) open(card);
  });
  sheet.querySelector('.sheet-close')!.addEventListener('click', close);
  sheet.addEventListener('click', (e) => e.target === sheet && close());
  sheet.addEventListener('cancel', (e) => {
    e.preventDefault(); // Esc: animate the close instead of snapping
    close();
  });
}
