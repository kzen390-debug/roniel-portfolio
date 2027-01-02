(() => {
  'use strict';

  const IS_MOBILE = () => window.matchMedia('(max-width: 768px)').matches || window.matchMedia('(pointer: coarse)').matches;

  /* ========================================================================
     1. Structured Portfolio Database Layer (JSON + optional Supabase adapter)
     ======================================================================== */
  const PortfolioDB = {
    designs: [],
    reels: [],
    async load() {
      const [dRes, rRes] = await Promise.all([
        fetch('data/designs.json?v=20261229c', { cache: 'no-cache' }),
        fetch('data/reels.json?v=20261229c', { cache: 'no-cache' }),
      ]);
      if (!dRes.ok || !rRes.ok) throw new Error('Failed to load portfolio catalog');
      const [dJson, rJson] = await Promise.all([dRes.json(), rRes.json()]);
      this.designs = Array.isArray(dJson.items) ? dJson.items : [];
      this.reels = Array.isArray(rJson.items) ? rJson.items : [];
      return { designs: this.designs, reels: this.reels };
    },
    getFeaturedDesigns() {
      const featured = this.designs.filter((d) => d.featured);
      return featured.length ? featured : this.designs.slice(0, 14);
    },
    getCategories() {
      const counts = new Map();
      for (const d of this.designs) {
        counts.set(d.group, (counts.get(d.group) || 0) + 1);
      }
      return [['All', this.designs.length], ...Array.from(counts.entries()).sort((a, b) => b[1] - a[1])];
    },
    queryDesigns({ group = 'All', search = '', limit = 16 } = {}) {
      const q = search.trim().toLowerCase();
      const filtered = this.designs.filter((d) => {
        if (group !== 'All' && d.group !== group) return false;
        if (!q) return true;
        return (
          d.title.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q) ||
          d.group.toLowerCase().includes(q) ||
          d.desc.toLowerCase().includes(q) ||
          String(d.num ?? '').includes(q)
        );
      });
      return {
        total: filtered.length,
        items: filtered.slice(0, limit),
        hasMore: filtered.length > limit,
      };
    },
  };

  /* ========================================================================
     2. Theme Toggle & Mobile Navigation Drawer
     ======================================================================== */
  function initChrome() {
    const html = document.documentElement;
    const saved = localStorage.getItem('roniel-theme');
    if (saved === 'light' || saved === 'dark') {
      html.setAttribute('data-theme', saved);
    }

    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        html.setAttribute('data-theme', next);
        localStorage.setItem('roniel-theme', next);
      });
    }

    const menuBtn = document.getElementById('menu-toggle');
    const drawer = document.getElementById('mobile-drawer');
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', () => {
        const isOpen = !drawer.hidden;
        drawer.hidden = isOpen;
        menuBtn.setAttribute('aria-expanded', String(!isOpen));
      });
      drawer.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
          drawer.hidden = true;
          menuBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }
  }

  /* ========================================================================
     3. 3D Spatial Curved Carousel Engine (Reusable for Showreel & Designs)
     ======================================================================== */
  function wrapDelta(index, active, total) {
    let d = index - active;
    if (d > total / 2) d -= total;
    if (d < -total / 2) d += total;
    return d;
  }

  function applySpatialTransform(card, delta, isDesign) {
    const abs = Math.abs(delta);
    const mobile = IS_MOBILE();
    const maxVisible = mobile ? 2 : 3;

    if (abs > maxVisible) {
      card.style.opacity = '0';
      card.style.pointerEvents = 'none';
      card.style.transform = `translate3d(-50%, -50%, -260px) scale(0.65)`;
      card.style.zIndex = '0';
      card.classList.remove('is-center');
      return;
    }

    const xStep = mobile ? (isDesign ? 155 : 138) : (isDesign ? 265 : 228);
    const x = delta * xStep;
    const z = -abs * (mobile ? 80 : 120);
    const rotateY = delta * (mobile ? -12 : -18);
    const scale = Math.max(0.72, 1 - abs * 0.13);
    const opacity = Math.max(0.32, 1 - abs * 0.28);

    card.style.transform = `translate3d(calc(-50% + ${x}px), -50%, ${z}px) rotateY(${rotateY}deg) scale(${scale})`;
    card.style.opacity = String(opacity);
    card.style.zIndex = String(20 - abs);
    card.style.pointerEvents = 'auto';
    card.classList.toggle('is-center', delta === 0);
  }

  /* ========================================================================
     4. Showreel 3D Carousel (Strict Video Decoder Virtualization)
        - Max 1 active <video> on mobile, max 3 on desktop
        - Offscreen videos strictly detached via pause() + removeAttribute('src') + load()
        - Paused automatically when section is out of viewport (IntersectionObserver)
     ======================================================================== */
  function initShowreelCarousel(reels) {
    const stage = document.getElementById('reel-stage');
    const track = document.getElementById('reel-track');
    const counterEl = document.getElementById('reel-counter');
    const numEl = document.getElementById('reel-active-num');
    const titleEl = document.getElementById('reel-active-title');
    const detailEl = document.getElementById('reel-active-detail');
    const prevBtn = document.getElementById('reel-prev');
    const nextBtn = document.getElementById('reel-next');
    const openBtn = document.getElementById('reel-open-btn');

    if (!stage || !track || !reels.length) return;

    let activeIndex = reels.length - 1; // Start on latest showreel slide
    let inView = false;
    let modalOpen = false;
    const cards = [];

    reels.forEach((slide, idx) => {
      const card = document.createElement('article');
      card.className = 'spatial-card';
      card.dataset.index = String(idx);

      const video = document.createElement('video');
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.autoplay = false;
      video.preload = 'none';
      video.poster = slide.poster;
      video.setAttribute('aria-label', slide.title);

      const playBadge = document.createElement('span');
      playBadge.className = 'play-badge';
      playBadge.setAttribute('aria-hidden', 'true');
      playBadge.textContent = '▶';

      const overlay = document.createElement('div');
      overlay.className = 'spatial-card-overlay';
      overlay.innerHTML = `<span class="spatial-card-num">REEL ${slide.num}</span><span class="spatial-card-title"></span>`;
      overlay.querySelector('.spatial-card-title').textContent = slide.title;

      card.append(video, playBadge, overlay);
      card.addEventListener('click', () => {
        if (idx === activeIndex) {
          openVideoModal(slide);
        } else {
          goTo(idx);
        }
      });
      track.appendChild(card);
      cards.push({ card, video, slide });
    });

    function syncVideos() {
      const radius = IS_MOBILE() ? 0 : 1; // 1 active on mobile, max 3 on desktop
      cards.forEach(({ card, video, slide }, idx) => {
        const delta = wrapDelta(idx, activeIndex, reels.length);
        applySpatialTransform(card, delta, false);

        const shouldMount = inView && !modalOpen && Math.abs(delta) <= radius;
        if (shouldMount) {
          if (video.getAttribute('src') !== slide.src) {
            video.setAttribute('src', slide.src);
          }
          if (delta === 0) {
            const p = video.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } else {
            video.pause();
          }
        } else if (video.hasAttribute('src')) {
          video.pause();
          video.removeAttribute('src');
          video.load();
        }
      });
    }

    function updateMeta() {
      const cur = reels[activeIndex];
      if (counterEl) counterEl.textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${reels.length}`;
      if (numEl) numEl.textContent = `REEL ${cur.num}`;
      if (titleEl) titleEl.textContent = cur.title;
      if (detailEl) detailEl.textContent = cur.detail;
    }

    function goTo(next) {
      activeIndex = (next + reels.length) % reels.length;
      updateMeta();
      syncVideos();
    }

    prevBtn?.addEventListener('click', () => goTo(activeIndex - 1));
    nextBtn?.addEventListener('click', () => goTo(activeIndex + 1));
    openBtn?.addEventListener('click', () => openVideoModal(reels[activeIndex]));

    stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') goTo(activeIndex - 1);
      if (e.key === 'ArrowRight') goTo(activeIndex + 1);
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openVideoModal(reels[activeIndex]);
      }
    });

    bindSwipe(stage, () => goTo(activeIndex + 1), () => goTo(activeIndex - 1));

    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries[0].isIntersecting;
        syncVideos();
      },
      { rootMargin: '120px 0px' }
    );
    observer.observe(stage);

    window.addEventListener('resize', syncVideos, { passive: true });

    // Full Video Modal
    const vModal = document.getElementById('video-modal');
    const vEl = document.getElementById('modal-video-el');
    const vClose = document.getElementById('video-modal-close');
    const vNum = document.getElementById('modal-video-num');
    const vTitle = document.getElementById('modal-video-title');
    const vDetail = document.getElementById('modal-video-detail');

    function openVideoModal(slide) {
      if (!vModal || !vEl) return;
      modalOpen = true;
      syncVideos();
      vEl.poster = slide.poster;
      vEl.src = slide.src;
      vNum.textContent = `REEL ${slide.num}`;
      vTitle.textContent = slide.title;
      vDetail.textContent = slide.detail;
      vModal.hidden = false;
      document.body.style.overflow = 'hidden';
      const p = vEl.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }

    function closeVideoModal() {
      if (!vModal || !vEl) return;
      vEl.pause();
      vEl.removeAttribute('src');
      vEl.load();
      vModal.hidden = true;
      document.body.style.overflow = '';
      modalOpen = false;
      syncVideos();
    }

    vClose?.addEventListener('click', closeVideoModal);
    vModal?.addEventListener('click', (e) => {
      if (e.target === vModal) closeVideoModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && vModal && !vModal.hidden) closeVideoModal();
    });

    updateMeta();
    syncVideos();
  }

  /* ========================================================================
     5. Featured Graphic Design 3D Spatial Carousel
     ======================================================================== */
  function initDesignCarousel(featured, openLightbox) {
    const stage = document.getElementById('design-stage');
    const track = document.getElementById('design-carousel-track');
    const counterEl = document.getElementById('design-carousel-counter');
    const catEl = document.getElementById('design-active-cat');
    const titleEl = document.getElementById('design-active-title');
    const descEl = document.getElementById('design-active-desc');
    const prevBtn = document.getElementById('design-prev');
    const nextBtn = document.getElementById('design-next');
    const inspectBtn = document.getElementById('design-inspect-btn');

    if (!stage || !track || !featured.length) return;

    let activeIndex = 0;
    const cards = [];

    featured.forEach((item, idx) => {
      const card = document.createElement('article');
      card.className = 'spatial-card design-spatial-card';

      const img = document.createElement('img');
      img.src = item.thumb;
      img.alt = item.alt;
      img.width = item.width;
      img.height = item.height;
      img.loading = idx < 3 ? 'eager' : 'lazy';
      img.decoding = 'async';

      const overlay = document.createElement('div');
      overlay.className = 'spatial-card-overlay';
      overlay.innerHTML = `<span class="spatial-card-num">NO. ${item.num} · ${item.group}</span><span class="spatial-card-title"></span>`;
      overlay.querySelector('.spatial-card-title').textContent = item.shortTitle;

      card.append(img, overlay);
      card.addEventListener('click', () => {
        if (idx === activeIndex) {
          openLightbox(item.id);
        } else {
          goTo(idx);
        }
      });

      track.appendChild(card);
      cards.push(card);
    });

    function render() {
      cards.forEach((card, idx) => {
        const delta = wrapDelta(idx, activeIndex, featured.length);
        applySpatialTransform(card, delta, true);
      });
      const cur = featured[activeIndex];
      if (counterEl) counterEl.textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${featured.length}`;
      if (catEl) catEl.textContent = `NO. ${cur.num} · ${cur.category}`;
      if (titleEl) titleEl.textContent = cur.title;
      if (descEl) descEl.textContent = cur.desc;
    }

    function goTo(next) {
      activeIndex = (next + featured.length) % featured.length;
      render();
    }

    prevBtn?.addEventListener('click', () => goTo(activeIndex - 1));
    nextBtn?.addEventListener('click', () => goTo(activeIndex + 1));
    inspectBtn?.addEventListener('click', () => openLightbox(featured[activeIndex].id));

    stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') goTo(activeIndex - 1);
      if (e.key === 'ArrowRight') goTo(activeIndex + 1);
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox(featured[activeIndex].id);
      }
    });

    bindSwipe(stage, () => goTo(activeIndex + 1), () => goTo(activeIndex - 1));
    window.addEventListener('resize', render, { passive: true });
    render();
  }

  /* ========================================================================
     6. Filterable, Searchable, Paginated 81-Piece Design Archive
     ======================================================================== */
  function initDesignArchive(openLightbox) {
    const filtersEl = document.getElementById('design-filters');
    const gridEl = document.getElementById('archive-grid');
    const searchEl = document.getElementById('design-search');
    const loadMoreBtn = document.getElementById('archive-load-more');
    const showingEl = document.getElementById('archive-showing');
    const countEl = document.getElementById('archive-count');

    if (!filtersEl || !gridEl) return;

    const PAGE_SIZE = IS_MOBILE() ? 12 : 16;
    const state = { group: 'All', search: '', limit: PAGE_SIZE };

    if (countEl) countEl.textContent = `01 — ${PortfolioDB.designs.length}`;
    if (searchEl) searchEl.placeholder = `Search ${PortfolioDB.designs.length} designs (e.g. camera, apparel, editorial)…`;

    // Render category filter pills
    const categories = PortfolioDB.getCategories();
    filtersEl.innerHTML = '';
    categories.forEach(([group, count]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-pill${group === 'All' ? ' is-active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(group === 'All'));
      btn.textContent = `${group} (${count})`;
      btn.addEventListener('click', () => {
        state.group = group;
        state.limit = PAGE_SIZE;
        filtersEl.querySelectorAll('.filter-pill').forEach((p) => {
          p.classList.toggle('is-active', p === btn);
          p.setAttribute('aria-selected', String(p === btn));
        });
        renderGrid();
      });
      filtersEl.appendChild(btn);
    });

    function renderGrid() {
      const { total, items, hasMore } = PortfolioDB.queryDesigns(state);
      gridEl.innerHTML = '';

      if (!items.length) {
        gridEl.innerHTML = `<div class="archive-empty glass-card">No designs matched “${escapeHtml(state.search)}”. Try another keyword or switch category.</div>`;
      } else {
        const frag = document.createDocumentFragment();
        items.forEach((d) => {
          const card = document.createElement('article');
          card.className = 'archive-card glass-card';
          card.tabIndex = 0;
          card.setAttribute('role', 'button');
          card.setAttribute('aria-label', `Inspect ${d.title}`);

          const thumbWrap = document.createElement('div');
          thumbWrap.className = 'archive-thumb';

          const img = document.createElement('img');
          img.src = d.thumb;
          img.dataset.src = d.src;
          img.alt = d.alt;
          img.width = d.width;
          img.height = d.height;
          img.loading = 'lazy';
          img.decoding = 'async';

          const num = document.createElement('span');
          num.className = 'archive-num';
          num.textContent = d.num;
          thumbWrap.append(img, num);

          const body = document.createElement('div');
          body.className = 'archive-body';
          const cat = document.createElement('span');
          cat.className = 'archive-cat';
          cat.textContent = d.group;
          const h4 = document.createElement('h4');
          h4.textContent = d.shortTitle;
          body.append(cat, h4);

          card.append(thumbWrap, body);
          card.addEventListener('click', () => openLightbox(d.id));
          card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openLightbox(d.id);
            }
          });
          frag.appendChild(card);
        });
        gridEl.appendChild(frag);
      }

      if (showingEl) showingEl.textContent = `Showing ${items.length} of ${total} designs`;
      if (loadMoreBtn) loadMoreBtn.hidden = !hasMore;
    }

    searchEl?.addEventListener('input', (e) => {
      state.search = e.target.value;
      state.limit = PAGE_SIZE;
      renderGrid();
    });

    loadMoreBtn?.addEventListener('click', () => {
      state.limit += PAGE_SIZE;
      renderGrid();
    });

    renderGrid();
  }

  /* ========================================================================
     7. Full-Resolution Design Lightbox Modal
     ======================================================================== */
  function createDesignLightbox() {
    const modal = document.getElementById('design-modal');
    const imgEl = document.getElementById('modal-design-img');
    const numEl = document.getElementById('modal-design-num');
    const catEl = document.getElementById('modal-design-cat');
    const titleEl = document.getElementById('modal-design-title');
    const descEl = document.getElementById('modal-design-desc');
    const closeBtn = document.getElementById('design-modal-close');
    const prevBtn = document.getElementById('modal-design-prev');
    const nextBtn = document.getElementById('modal-design-next');

    let currentIdx = 0;

    function showByIndex(idx) {
      const list = PortfolioDB.designs;
      if (!list.length || !modal) return;
      currentIdx = (idx + list.length) % list.length;
      const d = list[currentIdx];
      imgEl.src = d.src;
      imgEl.alt = d.alt;
      numEl.textContent = `NO. ${d.num}`;
      catEl.textContent = `${d.category} · ${d.aspect}`;
      titleEl.textContent = d.title;
      descEl.textContent = d.desc;
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
    }

    function openById(id) {
      const idx = PortfolioDB.designs.findIndex((d) => d.id === id);
      showByIndex(idx >= 0 ? idx : 0);
    }

    function close() {
      if (!modal) return;
      modal.hidden = true;
      imgEl.src = '';
      document.body.style.overflow = '';
    }

    closeBtn?.addEventListener('click', close);
    prevBtn?.addEventListener('click', () => showByIndex(currentIdx - 1));
    nextBtn?.addEventListener('click', () => showByIndex(currentIdx + 1));
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });
    document.addEventListener('keydown', (e) => {
      if (!modal || modal.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') showByIndex(currentIdx - 1);
      if (e.key === 'ArrowRight') showByIndex(currentIdx + 1);
    });

    return openById;
  }

  /* ========================================================================
     8. Shared Pointer / Touch Swipe Helper & Utilities
     ======================================================================== */
  function bindSwipe(el, onNext, onPrev) {
    let startX = null;
    el.addEventListener('pointerdown', (e) => {
      startX = e.clientX;
    });
    el.addEventListener('pointerup', (e) => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 42) {
        if (dx < 0) onNext();
        else onPrev();
      }
    });
    el.addEventListener('pointercancel', () => {
      startX = null;
    });
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */
  async function init() {
    initChrome();
    try {
      const { designs, reels } = await PortfolioDB.load();
      const statDesigns = document.getElementById('stat-designs');
      const statReels = document.getElementById('stat-reels');
      if (statDesigns) statDesigns.textContent = String(designs.length);
      if (statReels) statReels.textContent = String(reels.length);

      const openLightbox = createDesignLightbox();
      initShowreelCarousel(reels);
      initDesignCarousel(PortfolioDB.getFeaturedDesigns(), openLightbox);
      initDesignArchive(openLightbox);
    } catch (err) {
      console.error('Portfolio initialization error:', err);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
