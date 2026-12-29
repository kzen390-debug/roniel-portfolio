(() => {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Mobile nav toggle
  const menuToggle = document.getElementById("menu-toggle");
  const mobileNav = document.getElementById("mobile-nav");
  menuToggle?.addEventListener("click", () => {
    const isOpen = !mobileNav.hidden;
    mobileNav.hidden = isOpen;
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
  });
  mobileNav?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      mobileNav.hidden = true;
      menuToggle?.setAttribute("aria-expanded", "false");
    });
  });

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  // =========================================================
  // 0. SCROLL PROGRESS HAIRLINE & EDITORIAL REVEALS
  // =========================================================
  const headerEl = document.querySelector(".site-header");
  if (headerEl) {
    const progressEl = document.createElement("div");
    progressEl.className = "scroll-progress";
    progressEl.setAttribute("aria-hidden", "true");
    headerEl.appendChild(progressEl);

    const updateProgress = () => {
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      const ratio = maxScroll > 0 ? Math.min(1, window.scrollY / maxScroll) : 0;
      progressEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    window.addEventListener("scroll", updateProgress, { passive: true });
    updateProgress();
  }

  const revealTargets = document.querySelectorAll(
    ".section-header-row, .about-editorial-grid, .social-showcase-band, .tools-badge-wrap, .index-row, .showreel-bar, .showreel-frame, .faq-item, .contact-layout"
  );
  if (!prefersReducedMotion && "IntersectionObserver" in window) {
    revealTargets.forEach((el, idx) => {
      el.classList.add("reveal-item");
      el.style.transitionDelay = `${(idx % 4) * 55}ms`;
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );
    revealTargets.forEach((el) => observer.observe(el));
  }

  // =========================================================
  // 1. LIVE FULL-VIEWPORT ASCII BACKGROUND (DPR-capped, 60fps)
  // =========================================================
  const bgCanvas = document.getElementById("ascii-bg");
  const bgCtx = bgCanvas?.getContext("2d");
  const isMobileViewport = () =>
    window.matchMedia("(max-width: 768px), (pointer: coarse)").matches;
  let hasDrawnStaticBg = false;

  const CHARSETS = {
    classic: " .:-=+*#%@",
    blocks: " ░▒▓█",
    braille: " ⠁⠃⠇⠏⠟⠿⡿⣿",
  };

  let activeMode = "topo";
  let activeCharset = "classic";
  let pointerX = -9999;
  let pointerY = -9999;
  const ripples = [];

  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("[data-mode]")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeMode = btn.dataset.mode;
      if (prefersReducedMotion || isMobileViewport()) { hasDrawnStaticBg = false; drawAsciiFrame(0); }
    });
  });

  document.querySelectorAll("[data-charset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("[data-charset]")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeCharset = btn.dataset.charset;
      if (prefersReducedMotion || isMobileViewport()) { hasDrawnStaticBg = false; drawAsciiFrame(0); }
    });
  });

  window.addEventListener(
    "pointermove",
    (e) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
    },
    { passive: true }
  );

  window.addEventListener("click", (e) => {
    ripples.push({
      x: e.clientX,
      y: e.clientY,
      born: performance.now(),
    });
    if (ripples.length > 6) ripples.shift();
  });

  let bgWidth = 0;
  let bgHeight = 0;
  let bgDpr = 1;
  let lastBgDrawMs = -100;

  function resizeBg() {
    if (!bgCanvas) return;
    bgDpr = isMobileViewport() ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    bgWidth = window.innerWidth;
    bgHeight = window.innerHeight;
    bgCanvas.width = Math.floor(bgWidth * bgDpr);
    bgCanvas.height = Math.floor(bgHeight * bgDpr);
    hasDrawnStaticBg = false;
  }

  window.addEventListener("resize", () => {
    resizeBg();
  });
  resizeBg();

  function drawAsciiFrame(nowMs) {
    if (!bgCtx || !bgWidth || !bgHeight) return;
    // On mobile/touch devices, render a single crisp static frame to save GPU/battery
    if (isMobileViewport()) {
      if (hasDrawnStaticBg) return;
      hasDrawnStaticBg = true;
    } else if (nowMs - lastBgDrawMs < 42) {
      // Cap desktop ASCII background to ~24fps to keep main thread fast
      return;
    }
    lastBgDrawMs = nowMs;

    const time = nowMs * 0.001;
    const chars = CHARSETS[activeCharset] || CHARSETS.classic;
    const cellW = bgWidth < 640 ? 20 : 22;
    const cellH = bgWidth < 640 ? 24 : 26;

    bgCtx.setTransform(bgDpr, 0, 0, bgDpr, 0, 0);
    bgCtx.clearRect(0, 0, bgWidth, bgHeight);
    bgCtx.font = `400 ${cellH - 6}px "IBM Plex Mono", monospace`;
    bgCtx.textAlign = "center";
    bgCtx.textBaseline = "middle";

    // Prune finished ripples (> 1.8s)
    for (let i = ripples.length - 1; i >= 0; i--) {
      if (nowMs - ripples[i].born > 1800) ripples.splice(i, 1);
    }

    const cols = Math.ceil(bgWidth / cellW);
    const rows = Math.ceil(bgHeight / cellH);

    for (let r = 0; r < rows; r++) {
      const y = r * cellH + cellH * 0.5;
      for (let c = 0; c < cols; c++) {
        const x = c * cellW + cellW * 0.5;

        // Continuous flowing wave math by mode
        let val = 0;
        if (activeMode === "topo") {
          const w1 = Math.sin(c * 0.14 + time * 1.15 + Math.cos(r * 0.11 - time * 0.6));
          const w2 = Math.cos(r * 0.18 - time * 0.85 + Math.sin(c * 0.08 + time * 0.4));
          val = (w1 + w2) * 0.25 + 0.5;
        } else if (activeMode === "thermal") {
          const cx = c * 0.11;
          const cy = r * 0.13;
          const blob1 = Math.sin(cx + time * 0.9) * Math.cos(cy - time * 0.7);
          const blob2 = Math.sin((cx + cy) * 0.7 - time * 1.2);
          val = (blob1 * 0.6 + blob2 * 0.4) * 0.5 + 0.5;
        } else {
          // glyphs kinetic stream
          const stream = Math.sin(c * 0.22 - time * 1.8 + Math.sin(r * 0.25) * 1.6);
          const cross = Math.cos(r * 0.12 + time * 0.7);
          val = (stream * 0.65 + cross * 0.35) * 0.5 + 0.5;
        }

        // Mouse proximity distortion & illumination
        const dx = x - pointerX;
        const dy = y - pointerY;
        const dist = Math.hypot(dx, dy);
        let proxBoost = 0;
        if (dist < 170) {
          proxBoost = (1 - dist / 170) * 0.55;
          val = Math.min(1, val + proxBoost * 0.5);
        }

        // Click-to-ripple vermilion wave
        let rippleHit = 0;
        for (let i = 0; i < ripples.length; i++) {
          const age = Math.max(0, (nowMs - ripples[i].born) * 0.001);
          const radius = age * 460;
          const rDist = Math.abs(Math.hypot(x - ripples[i].x, y - ripples[i].y) - radius);
          if (rDist < 64) {
            const fade = Math.max(0, 1 - age / 1.8);
            const ring = (1 - rDist / 64) * fade;
            if (ring > rippleHit) rippleHit = ring;
          }
        }

        const clamped = Math.max(0, Math.min(1, val + rippleHit * 0.75));
        let charIndex = Math.min(
          chars.length - 1,
          Math.floor(clamped * (chars.length - 1))
        );
        if (rippleHit > 0.12 && charIndex < 2) {
          charIndex = Math.min(chars.length - 1, 3);
        }
        const ch = chars[charIndex];
        if (ch === " ") continue;

        if (rippleHit > 0.06) {
          const alpha = Math.min(1, 0.45 + rippleHit * 0.55);
          bgCtx.fillStyle = `rgba(230, 59, 46, ${alpha.toFixed(2)})`;
        } else {
          const baseAlpha = 0.1 + clamped * 0.24 + proxBoost * 0.28;
          bgCtx.fillStyle = `rgba(242, 239, 233, ${Math.min(0.55, baseAlpha).toFixed(2)})`;
        }

        bgCtx.fillText(ch, x, y);
      }
    }
  }

  // =========================================================
  // 2. CONCAVE 3D PANORAMIC VIDEO CAROUSEL + MULTI-MP4 LOADER
  // =========================================================
  const arcViewport = document.getElementById("arc-carousel");
  const arcTrack = document.getElementById("arc-track");

  const REEL_SLIDES = [
    {
      num: "01",
      title: "Product Promo Ad",
      mode: "bars",
      src: "videos/promo-ad-1.mp4",
      detail: "Brief: Product promotional ad → Action: Paced cuts, visual focus & social ad framing → Result: Ready-to-run promotional video.",
    },
    {
      num: "02",
      title: "Talking-Head Podcast",
      mode: "edit",
      src: "videos/talking-head-podcast.mp4",
      detail: "Brief: Long podcast interview → Action: Multi-cam cuts, 01–04 topic cards & word-by-word captions → Result: High-retention 23s vertical clip.",
    },
    {
      num: "03",
      title: "Operations Flow",
      mode: "ops",
      src: "videos/03_operations_flow.mp4",
      detail: "Brief: Unorganized records & files → Action: Structured folders & daily tracker → Result: Fast lookup & zero missed tasks.",
    },
    {
      num: "04",
      title: "Reels / TikTok Hook",
      mode: "edit",
      src: "videos/04_reels_tiktok_hook.mp4",
      detail: "Brief: Long recording → Action: 3-second visual hook + clean pacing → Result: Higher early-second retention.",
    },
    {
      num: "05",
      title: "Excel & Data Audit",
      mode: "grid",
      src: "videos/05_excel_data_audit.mp4",
      detail: "Brief: Raw CSV/sheet data → Action: Formatting, formulas & error checks → Result: Clean, accurate report.",
    },
    {
      num: "06",
      title: "Web QA & Bug Check",
      mode: "pulse",
      src: "videos/06_web_qa_bug_check.mp4",
      detail: "Brief: Staging webpage → Action: Cross-viewport testing & bug log → Result: Clear reproduction steps for devs.",
    },
    {
      num: "07",
      title: "CAD & Kinetic Study",
      mode: "ascii",
      src: "videos/07_ascii_cad_study.mp4",
      detail: "Brief: Technical coursework & visual study → Action: 3D CAD / motion showcase → Result: Technical precision.",
    },
    {
      num: "08",
      title: "Timeline Pacing",
      mode: "edit",
      src: "videos/08_timeline_pacing.mp4",
      detail: "Brief: Multi-clip footage → Action: Audio cleanup & beat-matched cuts → Result: Smooth viewer flow.",
    },
    {
      num: "09",
      title: "Document Formatting",
      mode: "ops",
      src: "videos/09_document_formatting.mp4",
      detail: "Brief: Plain unformatted draft → Action: Clean hierarchy, spacing & layout → Result: Client-ready report.",
    },
    {
      num: "10",
      title: "History Time Illusion",
      mode: "edit",
      src: "videos/10_history_time_illusion.mp4",
      detail: "Brief: Educational history short-form Reel → Action: Editorial color-flip motion design, keyed museum cutouts, voice-synced kinetic captions & custom score → Result: High-retention 23s vertical motion essay.",
    },
    {
      num: "11",
      title: "Quantum Touch Illusion",
      mode: "pulse",
      src: "videos/11_quantum_touch_illusion.mp4",
      detail: "Brief: Science & physics short-form Reel → Action: Dark-mode 3D spatial glassmorphic telemetry cards, keyed macro cutouts, crimson repulsion shift & voice-synced captions → Result: High-retention 28.8s vertical motion spec.",
    },
  {
    num: "12",
    title: "Kohi No. 04 Cold Brew",
    mode: "pulse",
    src: "videos/12_kohi_cold_brew.mp4",
    detail: "Brief: Luxury specialty beverage commercial spot → Action: Multiply-blended apothecary bottle branding, hollow outline Z-depth typography, 3D DoF roasted coffee bean parallax, cream parchment color-flip & voice-synced captions → Result: High-craft 24.8s vertical commercial Reel.",
  },
    {
    num: "13",
    title: "HDMI Secret Keys Leaked",
    mode: "pulse",
    src: "videos/13_hdmi_secret_keys.mp4",
    detail: "Brief: Investigative tech documentary intro → Action: Obsidian-and-copper 3D hardware staging, shallow-DoF document highlights, radial hex tunnel, 303-port matrix morph & voice-synced dark electronic score → Result: 63s widescreen 3D motion documentary.",
  },
  {
    num: "14",
    title: "78 Minutes: CrowdStrike Outage",
    mode: "ops",
    src: "videos/14_crowdstrike_78_minutes.mp4",
    detail: "Brief: Tech-infrastructure mini-documentary pilot → Action: Arctic steel-blue blueprint diagrams, 21-vs-20 memory fault animation, Ring 0 kernel shockwave, global telemetry cascade & voice-synced clinical score → Result: 81s widescreen investigative documentary.",
  },
    {
    num: "15",
    title: "Why the Pantheon Still Stands",
    mode: "pulse",
    src: "videos/15_pantheon_concrete_secret.mp4",
    detail: "Brief: Architecture & structural engineering short-form Reel → Action: Swiss blueprint & technical HUD motion, drafting-paper color-flip, museum dome & volcanic stone cutouts, official Kael Builds Isometric KB Block v2 branding & voice-synced captions → Result: High-craft 27.6s vertical motion documentary.",
  },
  {
    num: "16",
    title: "The Decoy Effect Trap",
    mode: "pulse",
    src: "videos/16_decoy_effect_trap.mp4",
    detail: "Brief: Behavioral psychology & pricing design short-form Reel → Action: Clean white-space animated pricing-tier UI cards, obsidian dark-mode flips, studio popcorn & matte chess knight cutouts, official Kael Builds Isometric KB Block v2 branding & voice-synced captions → Result: High-retention 25.0s vertical explainer Reel.",
  },
  {
    num: "17",
    title: "Velox Pay — Spatial UI Spec Ad",
    mode: "pulse",
    src: "videos/17_velox_spatial_ui.mp4",
    detail: "Brief: SaaS & fintech 3D spatial UI spec ad → Action: Dark-mode midnight carbon frosted glassmorphic cards, laser-etched titanium card & frosted wireframe globe cutouts, official Kael Builds Isometric KB Block v2 branding & voice-synced captions → Result: High-craft 20.8s vertical product launch Reel.",
  },
  {
    num: "18",
    title: "Why Watches Stop at 10:10",
    mode: "edit",
    src: "videos/18_ten_ten_watch_rule.mp4",
    detail: "Brief: Visual design & horology craft breakdown Reel → Action: British racing green & alabaster ivory magazine color-flip, keyed luxury dress watch & rotating Swiss balance wheel cutouts, golden symmetry protractor overlay, official Kael Builds Isometric KB Block v2 branding & voice-synced captions → Result: High-craft 29.0s vertical design essay.",
  },
  {
    num: "19",
    title: "Why Plane Windows Are Round",
    mode: "pulse",
    src: "videos/19_round_airplane_windows.mp4",
    detail: "Brief: Aerospace engineering forensics short-form Reel → Action: Stratosphere charcoal & cockpit paper color-flip, animated 90-degree corner fatigue stress simulation, keyed 1950s brushed-aluminum jet & riveted oval fuselage window cutouts, official Kael Builds Isometric KB Block v2 branding & voice-synced captions → Result: High-craft 26.4s vertical engineering documentary.",
  },
  {
    num: "20",
    title: "Why Concert Halls Sound Alive",
    mode: "edit",
    src: "videos/20_acoustic_hall_secret.mp4",
    detail: "Architectural acoustics motion breakdown exploring why 1870 wooden concert halls outperform million-dollar speakers through carved-plaster diffusion and a golden 2.0-second RT60 decay profile."
  },
  {
    num: "21",
    title: "Why 3 Milliseconds Cost $300M",
    mode: "edit",
    src: "videos/21_three_millisecond_tunnel.mp4",
    detail: "Financial infrastructure motion breakdown detailing the 827-mile laser-straight fiber-optic tunnel blasted through the Allegheny Mountains to shave 3 milliseconds off Chicago-to-New-Jersey market execution."
  },
  {
    num: "22",
    title: "Why Bees Build Hexagons",
    mode: "edit",
    src: "videos/22_honeycomb_math_secret.mp4",
    detail: "Botanical geometry motion breakdown proving why honeybee hexagonal cells pack maximum area with 18% less wax than squares, fifty million years before Thomas Hales' 1999 proof."
  },
  {
    num: "23",
    title: "Why Subway Maps Lie To You",
    mode: "edit",
    src: "videos/23_subway_map_illusion.mp4",
    detail: "Information design breakdown of Harry Beck's 1931 London Underground diagram, showing how replacing geographic reality with 45-degree and 90-degree circuit topology transformed modern transit wayfinding."
  },
  {
    num: "24",
    title: "Pulse OS — Spatial SaaS Launch",
    mode: "edit",
    src: "videos/24_pulse_saas_launch.mp4",
    detail: "Clean white-space SaaS product launch spec ad with an Obsidian Night spatial UI flip, showcasing magnetic tab consolidation, live Kanban velocity, and a 42ms Command-K workflow engine."
  },
  {
    num: "25",
    title: "The 1951 Scream Hidden In 400 Movies",
    mode: "edit",
    src: "videos/25_wilhelm_scream_secret.mp4",
    detail: "Cinema sound-archive documentary tracing how a 1.2-second 1951 studio tape sat in Warner Bros.' vault for 26 years before Star Wars sound designer Ben Burtt turned the Wilhelm Scream into Hollywood's favorite inside joke."
  },
  {
    num: "26",
    title: "Solis Botanica — Golden Hour Serum",
    mode: "edit",
    src: "videos/26_solis_botanica_ad.mp4",
    detail: "Luxury botanical skincare commercial combining 5-layer studio photo-manipulation, Multiply-blended packaging, Z-depth hollow display typography, split-screen clinical specs, and speech-synced motion."
  },
  {
    num: "27",
    title: "The 3-Layer Depth Trick",
    mode: "edit",
    src: "videos/27_three_layer_depth_tutorial.mp4",
    detail: "Graphic design tutorial Reel demonstrating 3-layer Z-depth poster compositing with Swiss blueprint grids, hollow and solid display typography, studio sneaker cutouts, foreground accents, and a live before-and-after split wipe."
  },
  {
    num: "28",
    title: "Solaris Sound Fest 2027",
    mode: "edit",
    src: "videos/28_solaris_fest_teaser.mp4",
    detail: "Live music festival teaser & lineup motion poster — 5-strip neon colorblock DJ ticker, holographic turntable cutout, 128 BPM reactive EQ bars, and early-bird pass drop.",
  },
  {
    num: "29",
    title: "Kuro Matcha Bar — First Harvest",
    mode: "edit",
    src: "videos/29_kuro_matcha_promo.mp4",
    detail: "Food & beverage commercial motion ad — Kyoto washi-cream to forest-jade color-flip, Z-depth iced ceremonial matcha hero, ceramic chawan & bamboo whisk cutout, animated tasting meters, and seasonal drop card.",
  },
  {
    num: "30",
    title: "Pulse Pay 2.0 — App Launch",
    mode: "edit",
    src: "videos/30_pulse_pay_app_launch.mp4",
    detail: "Mobile fintech app launch & dark-mode 3D spatial UI showcase — brushed titanium metal card cutout, live 4-way bill-split settlement UI, smart vaults dashboard, and real-time spend sparkline.",
  },
  {
    num: "31",
    title: "AeroStride V4 — Signal Carbon Pack",
    mode: "edit",
    src: "videos/31_aerostride_sneaker_drop.mp4",
    detail: "Athletic footwear & limited sneaker drop hype commercial — raw concrete lookbook opening, signal-orange color-flip, floating carbon-plate runner cutout, engineering telemetry cards, and tactile shoebox release label.",
  },
  {
    num: "32",
    title: "The Floating Dome — Florence 1420",
    mode: "edit",
    src: "videos/32_florence_dome_story.mp4",
    detail: "Architectural history mini-documentary — archival vellum exhibition opening, full-bleed Tuscan terracotta 45.5m span ruler, espresso engineering breakdown of Brunelleschi's double-shell herringbone dome, and museum exhibition placard.",
  },
  {
    num: "33",
    title: "SONIC-09 — Pocket Synthesizer",
    mode: "edit",
    src: "videos/33_sonic09_synth_visualizer.mp4",
    detail: "Industrial audio hardware product launch & reactive visualizer — anodized silver-chalk dot-matrix opening with oscilloscope waveform, electric cobalt 24-band spectrum analyzer, live chasing 16-step LED sequencer deck, and pre-order spec card.",
  },
  {
    num: "34",
    title: "Valkyrie FC — 2027 Midnight Gold Kit",
    mode: "edit",
    src: "videos/34_valkyrie_jersey_drop.mp4",
    detail: "Sports apparel & sublimation jersey drop hype reel — obsidian stadium floodlight reveal, metallic championship-gold color-flip, royal-emerald kit tech breakdown, and woven collector hang-tag drop card.",
  },
  {
    num: "35",
    title: "Kyoto in Four Layers — Paper Diorama",
    mode: "edit",
    src: "videos/35_kyoto_paper_diorama.mp4",
    detail: "3D paper-cutout shadowbox diorama & travel mini-reel — cotton-paper frame with handcrafted five-story pagoda sculpture, vermilion concentric paper-ring color-flip, cedar-indigo night-lantern itinerary, and stamped travel postcard.",
  },
];

  const reelDetailLabel = document.querySelector(".reel-detail-label");
  const reelDetailText = document.getElementById("reel-detail-text");
  const videoModal = document.getElementById("video-modal");
  const videoModalBackdrop = document.getElementById("video-modal-backdrop");
  const videoModalClose = document.getElementById("video-modal-close");
  const modalVideo = document.getElementById("modal-video");
  const modalNum = document.getElementById("modal-num");
  const modalTitle = document.getElementById("modal-title");
  const modalDetail = document.getElementById("modal-detail");

  function openVideoModal(slide, videoSrc) {
    if (!videoModal || !modalVideo || !videoSrc) return;
    isPausedByClick = true;
    arcCards.forEach((other) => {
      other.video.muted = true;
      if (!other.video.paused) other.video.pause();
      other.el.classList.remove("is-playing-sound");
    });
    if (modalNum) modalNum.textContent = slide.num;
    if (modalTitle) modalTitle.textContent = slide.title;
    if (modalDetail) modalDetail.textContent = slide.detail || "";
    modalVideo.src = videoSrc;
    modalVideo.muted = false;
    videoModal.hidden = false;
    document.body.style.overflow = "hidden";
    modalVideo.play().catch(() => {});
  }

  function closeVideoModal() {
    if (!videoModal || !modalVideo) return;
    modalVideo.pause();
    modalVideo.removeAttribute("src");
    modalVideo.load();
    videoModal.hidden = true;
    document.body.style.overflow = "";
    isPausedByClick = false;
    if (reelDetailLabel) {
      reelDetailLabel.textContent = reelDetailLabel.textContent.replace(" (PAUSED)", "");
    }
  }

  videoModalClose?.addEventListener("click", closeVideoModal);
  videoModalBackdrop?.addEventListener("click", closeVideoModal);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && videoModal && !videoModal.hidden) {
      closeVideoModal();
    }
  });

  const arcCards = [];
  let objectUrls = [];
  let isPausedByClick = false;
  let isDraggingArc = false;
  let dragStartX = 0;
  let dragLastX = 0;
  let dragMoved = false;
  let dragVelocity = 0;
  let scrollOffset = 0;
  let lastTickMs = performance.now();
  let lastCenterIdx = -1;
  let isHoveringCard = false;
  let suppressClickUntil = 0;

  if (arcTrack) {
    REEL_SLIDES.forEach((slide, idx) => {
      const card = document.createElement("div");
      card.className = "arc-card";
      card.dataset.mode = slide.mode;

      const v = document.createElement("video");
      v.loop = true;
      v.muted = true;
      v.playsInline = true;
      v.autoplay = false;
      v.preload = "none";
      v.setAttribute("muted", "");
      v.setAttribute("playsinline", "");
      v.setAttribute("webkit-playsinline", "");
      v.setAttribute("loop", "");
      if (slide.src) {
        const stem = slide.src.split("/").pop().replace(/\.[^.]+$/, "");
        v.poster = `videos/posters/${stem}.webp`;
      }

      const meta = document.createElement("div");
      meta.className = "arc-card-meta";
      meta.innerHTML = `<span class="arc-card-num">${slide.num}</span><span class="arc-card-title">${slide.title}</span>`;

      card.appendChild(v);
      card.appendChild(meta);
      arcTrack.appendChild(card);

      card.addEventListener("mouseenter", () => {
        isHoveringCard = true;
        if (reelDetailLabel) reelDetailLabel.textContent = `${slide.num} · ${slide.title.toUpperCase()}`;
        if (reelDetailText && slide.detail) reelDetailText.textContent = slide.detail;
      });
      card.addEventListener("mouseleave", () => {
        isHoveringCard = false;
      });

      card.addEventListener("click", () => {
        if (dragMoved || performance.now() < suppressClickUntil) return;
        if (reelDetailLabel) {
          reelDetailLabel.textContent = `${slide.num} · ${slide.title.toUpperCase()}`;
        }
        if (reelDetailText && slide.detail) reelDetailText.textContent = slide.detail;

        const currentSrc = slide.src || (v.currentSrc || v.src || "").split("#")[0];
        if (currentSrc) {
          openVideoModal(
            {
              num: slide.num,
              title: meta.querySelector(".arc-card-title")?.textContent || slide.title,
              detail: slide.detail,
            },
            currentSrc
          );
        }
      });

      arcCards.push({ el: card, video: v, meta, slide, idx, hasSrc: false, isHidden: false });
    });

    // Auto-resume carousel and mute audio when user scrolls away from Showreel
    if ("IntersectionObserver" in window && arcViewport) {
      const reelVisibilityObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting && isPausedByClick) {
              isPausedByClick = false;
              arcCards.forEach((item) => {
                item.video.muted = true;
                item.el.classList.remove("is-playing-sound");
              });
              if (reelDetailLabel) {
                reelDetailLabel.textContent = reelDetailLabel.textContent.replace(" (PAUSED)", "");
              }
            }
          });
        },
        { threshold: 0.1 }
      );
      reelVisibilityObserver.observe(arcViewport);
    }

    // Smooth unified touch + mouse drag & time-normalized inertia
    let activePointerId = null;
    let dragLastMs = 0;
    let touchStartX = 0;
    let touchStartY = 0;
    let touchLastX = 0;
    let touchLastMs = 0;
    let touchAxis = null;

    const recordVelocity = (dx, nowMs, prevMs) => {
      const dtSec = Math.max(0.004, (nowMs - prevMs) * 0.001);
      const instantVel = -dx / dtSec;
      const clamped = Math.max(-2400, Math.min(2400, instantVel));
      dragVelocity = dragVelocity * 0.45 + clamped * 0.55;
    };

    const endMouseDrag = () => {
      if (!isDraggingArc) return;
      isDraggingArc = false;
      activePointerId = null;
      arcViewport?.classList.remove("is-dragging");
      if (dragMoved) suppressClickUntil = performance.now() + 180;
    };

    // Mouse / pen drag via Pointer Events (touch handled natively below for smooth iOS/Android swipe)
    arcViewport?.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch" || e.button !== 0) return;
      activePointerId = e.pointerId;
      isDraggingArc = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragLastX = e.clientX;
      dragLastMs = performance.now();
      dragVelocity = 0;
      arcViewport.classList.add("is-dragging");
      try {
        arcViewport.setPointerCapture(e.pointerId);
      } catch (_) {}
    });

    arcViewport?.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" || !isDraggingArc || e.pointerId !== activePointerId) return;
      const nowMs = performance.now();
      const dx = e.clientX - dragLastX;
      if (Math.abs(e.clientX - dragStartX) > 8) dragMoved = true;
      dragLastX = e.clientX;
      scrollOffset -= dx;
      recordVelocity(dx, nowMs, dragLastMs);
      dragLastMs = nowMs;
    });

    arcViewport?.addEventListener("pointerup", (e) => {
      if (e.pointerType === "touch" || e.pointerId !== activePointerId) return;
      endMouseDrag();
    });
    arcViewport?.addEventListener("pointercancel", endMouseDrag);
    window.addEventListener("pointerup", endMouseDrag);

    // Native Touch Events with horizontal/vertical axis lock so finger swipes glide smoothly
    // while vertical page scrolling over the showreel still works naturally
    arcViewport?.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length !== 1) return;
        const t = e.touches[0];
        touchStartX = t.clientX;
        touchStartY = t.clientY;
        touchLastX = t.clientX;
        touchLastMs = performance.now();
        touchAxis = null;
        dragMoved = false;
        dragVelocity = 0;
      },
      { passive: true }
    );

    arcViewport?.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length !== 1) return;
        const t = e.touches[0];
        const totalDx = t.clientX - touchStartX;
        const totalDy = t.clientY - touchStartY;

        if (!touchAxis) {
          if (Math.abs(totalDx) < 6 && Math.abs(totalDy) < 6) return;
          if (Math.abs(totalDx) >= Math.abs(totalDy)) {
            touchAxis = "x";
            isDraggingArc = true;
            dragMoved = true;
            arcViewport.classList.add("is-dragging");
          } else {
            touchAxis = "y";
            return;
          }
        }

        if (touchAxis === "x") {
          e.preventDefault();
          const nowMs = performance.now();
          const dx = t.clientX - touchLastX;
          touchLastX = t.clientX;
          scrollOffset -= dx * 1.08;
          recordVelocity(dx * 1.08, nowMs, touchLastMs);
          touchLastMs = nowMs;
        }
      },
      { passive: false }
    );

    const endTouchDrag = () => {
      if (touchAxis === "x") {
        isDraggingArc = false;
        arcViewport?.classList.remove("is-dragging");
        suppressClickUntil = performance.now() + 220;
      }
      touchAxis = null;
    };

    arcViewport?.addEventListener("touchend", endTouchDrag, { passive: true });
    arcViewport?.addEventListener("touchcancel", endTouchDrag, { passive: true });

    arcViewport?.addEventListener(
      "wheel",
      (e) => {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
          e.preventDefault();
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          scrollOffset += delta * 0.85;
        }
      },
      { passive: false }
    );
  }

  let lastVideoBlitMs = 0;

  function attachVideoSrc(item) {
    const v = item.video;
    if (!v || !item.slide?.src || item.hasSrc) return;
    v.preload = "auto";
    v.src = item.slide.src;
    item.hasSrc = true;
  }

  function detachVideoSrc(item) {
    const v = item.video;
    if (!v || !item.hasSrc) return;
    if (!v.paused) v.pause();
    v.removeAttribute("src");
    v.preload = "none";
    v.load();
    item.hasSrc = false;
  }

  function drawCardLoop(item, _shouldBlit, shouldPlay) {
    const v = item.video;
    if (!v || !item.slide?.src) return;
    if (!item.hasSrc) {
      attachVideoSrc(item);
    }
    if (shouldPlay && v.paused && (videoModal?.hidden ?? true)) {
      v.play().catch(() => {});
    } else if (!shouldPlay && !v.paused) {
      v.pause();
    }
  }

  let isReelInView = true;
  if ("IntersectionObserver" in window && arcViewport) {
    const perfObserver = new IntersectionObserver(
      (entries) => {
        isReelInView = entries[0]?.isIntersecting ?? true;
        if (!isReelInView) {
          arcCards.forEach((item) => {
            detachVideoSrc(item);
          });
        }
      },
      { threshold: 0.05 }
    );
    perfObserver.observe(arcViewport);
  }

  // Pause desktop 4-row design marquee animations when scrolled offscreen
  const designMarquee = document.querySelector(".design-marquee");
  if ("IntersectionObserver" in window && designMarquee) {
    const marqueeObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        designMarquee.classList.toggle("is-offscreen", !visible);
      },
      { threshold: 0.01, rootMargin: "120px 0px" }
    );
    marqueeObserver.observe(designMarquee);
  }

  function updateArcCarousel(nowMs) {
    if (!arcViewport || !arcCards.length) return;
    const dt = Math.min(0.1, Math.max(0, (nowMs - lastTickMs) * 0.001));
    lastTickMs = nowMs;

    if (!isReelInView) return;

    const vw = arcViewport.clientWidth;
    const isMobile = vw < 640;
    const cardW = arcCards[0].el.offsetWidth || (isMobile ? 210 : 216);
    const gap = isMobile ? 16 : 22;
    const stride = cardW + gap;
    const totalW = stride * arcCards.length;

    if (!isDraggingArc) {
      if (Math.abs(dragVelocity) > 8) {
        scrollOffset += dragVelocity * dt;
        dragVelocity *= Math.pow(0.06, dt);
      } else {
        dragVelocity = 0;
        if (!isPausedByClick) {
          scrollOffset += dt * (isMobile ? 28 : 44);
        }
      }
    }
    scrollOffset = ((scrollOffset % totalW) + totalW) % totalW;

    // Cap video canvas blits to ~30fps (all source clips are 30fps)
    const shouldBlit = nowMs - lastVideoBlitMs >= 33;
    if (shouldBlit) lastVideoBlitMs = nowMs;

    let closestCard = null;
    let closestDist = Infinity;

    arcCards.forEach((item, i) => {
      let x = i * stride - scrollOffset;
      // Wrap seamlessly around the ribbon center
      while (x < -totalW * 0.5) x += totalW;
      while (x > totalW * 0.5) x -= totalW;

      const absX = Math.abs(x);
      if (absX < closestDist) {
        closestDist = absX;
        closestCard = item;
      }

      // Cull far-offscreen cards to avoid wasted per-frame transform updates & GPU layers
      const renderLimit = (isMobile ? vw * 1.15 : vw * 0.85) + cardW;
      if (absX > renderLimit) {
        if (!item.isHidden) {
          item.el.style.visibility = "hidden";
          item.isHidden = true;
        }
        detachVideoSrc(item);
        return;
      }
      if (item.isHidden) {
        item.el.style.visibility = "visible";
        item.isHidden = false;
      }

      if (isMobile) {
        // Mobile hero-centered coverflow: crisp front center card, gently receding side previews
        const u = Math.max(-1.6, Math.min(1.6, x / (vw * 0.56)));
        const absU = Math.abs(u);
        const screenX = vw * 0.5 + x - cardW * 0.5;
        const rotateY = -u * 16;
        const scale = Math.max(0.82, 1 - absU * 0.16);
        const translateZ = -absU * 60;
        const opacity = Math.max(0.45, 1 - absU * 0.42);

        item.el.style.transform = `translate3d(${screenX.toFixed(1)}px, -50%, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        item.el.style.zIndex = String(Math.round(200 - absU * 80));
        item.el.style.opacity = opacity.toFixed(2);
      } else {
        const u = Math.max(-1.25, Math.min(1.25, x / (vw * 0.48)));
        const curvedX = x * (1 + Math.abs(u) * 0.025);
        const screenX = vw * 0.5 + curvedX - cardW * 0.5;

        // Concave cylindrical arc: recessed center, deeply angled & flared edges
        const rotateY = -u * 38;
        const curveSq = u * u;
        const scale = 0.85 + curveSq * 0.24;
        const translateZ = curveSq * 95;

        item.el.style.transform = `translate3d(${screenX.toFixed(1)}px, -50%, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        item.el.style.zIndex = String(Math.round(100 + curveSq * 30));
        item.el.style.opacity = "1";
      }

      // Virtualized video decoders: max 1 active video on mobile (center only), max 3 on desktop;
      // outer cards display their lightweight WebP poster and release hardware decoders immediately.
      const attachLimit = stride * (isMobile ? 0.65 : 1.35);
      const detachLimit = stride * (isMobile ? 0.95 : 1.65);
      if (absX < attachLimit) {
        const isCenterFocus = absX < stride * (isMobile ? 0.55 : 1.15);
        drawCardLoop(item, shouldBlit, isCenterFocus);
      } else if (absX >= detachLimit) {
        detachVideoSrc(item);
      } else if (item.hasSrc && !item.video.paused) {
        item.video.pause();
      }
    });

    if (closestCard && closestCard.idx !== lastCenterIdx) {
      lastCenterIdx = closestCard.idx;
      arcCards.forEach((c) => c.el.classList.toggle("is-center-card", c.idx === lastCenterIdx));
      if (!isHoveringCard && !isPausedByClick) {
        if (reelDetailLabel) {
          reelDetailLabel.textContent = `${closestCard.slide.num} · ${closestCard.slide.title.toUpperCase()}`;
        }
        if (reelDetailText && closestCard.slide.detail) {
          reelDetailText.textContent = closestCard.slide.detail;
        }
      }
    }
  }

  // Main animation loop (pauses background rendering while video modal is open)
  function tick(nowMs) {
    if (document.hidden || (videoModal && !videoModal.hidden)) {
      lastTickMs = nowMs;
      requestAnimationFrame(tick);
      return;
    }
    drawAsciiFrame(nowMs);
    updateArcCarousel(nowMs);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
