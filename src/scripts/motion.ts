// Site-wide motion, kept small and dependency-free. Everything here is
// progressive enhancement: with JS off or prefers-reduced-motion set, the
// page is fully readable and static (see the `.motion` class set before
// paint in BaseLayout.astro, which is what lets CSS hide content that is
// about to be revealed).

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

// ---- header: gains a shadow once the page scrolls -------------------------
const header = document.querySelector<HTMLElement>('.site-header');
if (header) {
  const onScroll = () => header.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// ---- scroll reveal ----------------------------------------------------------
// Blocks fade and rise into place as they enter the viewport; siblings in a
// grid or list arrive one after another.
const REVEAL = [
  'main.container > :not(.hero):not(.bento):not(.read-progress):not(article):not(dialog):not(script)',
  '.bento > *',
  '.post-grid > li',
  '.timeline > li',
  '.kudos figure',
  'article > *',
].join(',');

if (!reduced && 'IntersectionObserver' in window) {
  const targets = [...document.querySelectorAll<HTMLElement>(REVEAL)];
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        // stagger by position among visible siblings
        const i = Number(el.dataset.revealIndex ?? 0);
        el.style.transitionDelay = `${Math.min(i, 6) * 70}ms`;
        el.classList.add('in');
        io.unobserve(el);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  for (const el of targets) {
    const siblings = el.parentElement ? [...el.parentElement.children] : [];
    el.dataset.revealIndex = String(Math.max(0, siblings.indexOf(el)) % 6);
    el.classList.add('reveal');
    io.observe(el);
  }
  // Failsafe: never leave anything hidden (e.g. printing, odd browsers).
  setTimeout(() => targets.forEach((el) => el.classList.add('in')), 4000);
  addEventListener('beforeprint', () => targets.forEach((el) => el.classList.add('in')));
} else {
  root.classList.remove('motion');
}

// ---- hero: spotlight follows the pointer ------------------------------------
const hero = document.querySelector<HTMLElement>('.hero');
if (hero && finePointer && !reduced) {
  const fx = hero.querySelector<HTMLElement>('.hero-fx');
  let raf = 0;
  hero.addEventListener('pointermove', (ev) => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const r = hero.getBoundingClientRect();
      const f = (fx ?? hero).getBoundingClientRect();
      hero.style.setProperty('--mx', `${ev.clientX - f.left}px`);
      hero.style.setProperty('--my', `${ev.clientY - f.top}px`);
      // the portrait leans gently toward the pointer
      const px = (ev.clientX - r.left) / r.width - 0.5;
      const py = (ev.clientY - r.top) / r.height - 0.5;
      hero.style.setProperty('--px', px.toFixed(3));
      hero.style.setProperty('--py', py.toFixed(3));
    });
  });
  hero.addEventListener('pointerleave', () => {
    hero.style.setProperty('--px', '0');
    hero.style.setProperty('--py', '0');
  });
}

// ---- cards: 3D tilt with a soft glare under the pointer --------------------
if (finePointer && !reduced) {
  for (const card of document.querySelectorAll<HTMLElement>('.post-grid .card, .kudos figure')) {
    card.addEventListener('pointermove', (ev) => {
      const r = card.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width;
      const y = (ev.clientY - r.top) / r.height;
      card.style.setProperty('--rx', `${((0.5 - y) * 6).toFixed(2)}deg`);
      card.style.setProperty('--ry', `${((x - 0.5) * 8).toFixed(2)}deg`);
      card.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
      card.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
      card.classList.add('tilting');
    });
    card.addEventListener('pointerleave', () => {
      card.classList.remove('tilting');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  }
}

// ---- bento: a light that follows the pointer across every tile's border ------
const bento = document.querySelector<HTMLElement>('.bento');
if (bento && finePointer && !reduced) {
  const tiles = [...bento.querySelectorAll<HTMLElement>('.tile')];
  let raf = 0;
  bento.addEventListener('pointermove', (ev) => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      for (const t of tiles) {
        const r = t.getBoundingClientRect();
        t.style.setProperty('--x', `${ev.clientX - r.left}px`);
        t.style.setProperty('--y', `${ev.clientY - r.top}px`);
      }
    });
  });
}

// ---- local time in Montreal, ticking --------------------------------------------
for (const el of document.querySelectorAll<HTMLElement>('.local-time')) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: el.dataset.tz,
    hour: 'numeric',
    minute: '2-digit',
  });
  const tick = () => (el.textContent = fmt.format(new Date()));
  tick();
  setInterval(tick, 15_000);
  el.closest('.tile')?.classList.add('has-time');
}
