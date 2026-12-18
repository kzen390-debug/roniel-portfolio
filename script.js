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
    ".section-header-row, .index-row, .showreel-bar, .showreel-frame, .faq-item, .contact-layout"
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
      if (prefersReducedMotion) drawAsciiFrame(0);
    });
  });

  document.querySelectorAll("[data-charset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("[data-charset]")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeCharset = btn.dataset.charset;
      if (prefersReducedMotion) drawAsciiFrame(0);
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

  function resizeBg() {
    if (!bgCanvas) return;
    bgDpr = Math.min(window.devicePixelRatio || 1, 2);
    bgWidth = window.innerWidth;
    bgHeight = window.innerHeight;
    bgCanvas.width = Math.floor(bgWidth * bgDpr);
    bgCanvas.height = Math.floor(bgHeight * bgDpr);
  }

  window.addEventListener("resize", () => {
    resizeBg();
    if (prefersReducedMotion) drawAsciiFrame(0);
  });
  resizeBg();

  function drawAsciiFrame(nowMs) {
    if (!bgCtx || !bgWidth || !bgHeight) return;

    const time = nowMs * 0.001;
    const chars = CHARSETS[activeCharset] || CHARSETS.classic;
    const cellW = bgWidth < 640 ? 15 : 17;
    const cellH = bgWidth < 640 ? 20 : 22;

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
  const reelCaption = document.getElementById("showreel-caption");
  const mp4Input = document.getElementById("mp4-input");
  const loadMp4Btn = document.getElementById("load-mp4-btn");
  const resetLoopBtn = document.getElementById("reset-loop-btn");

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

  if (arcTrack) {
    REEL_SLIDES.forEach((slide, idx) => {
      const card = document.createElement("div");
      card.className = "arc-card";
      card.dataset.mode = slide.mode;

      const c = document.createElement("canvas");
      c.width = 220;
      c.height = 275;
      const v = document.createElement("video");
      v.loop = true;
      v.muted = true;
      v.autoplay = true;
      v.playsInline = true;
      v.preload = "auto";
      v.setAttribute("muted", "");
      v.setAttribute("autoplay", "");
      v.setAttribute("playsinline", "");
      v.setAttribute("loop", "");
      if (slide.src) {
        v.src = slide.src;
        v.load();
        v.play().catch(() => {});
      }

      const meta = document.createElement("div");
      meta.className = "arc-card-meta";
      meta.innerHTML = `<span class="arc-card-num">${slide.num}</span><span class="arc-card-title">${slide.title}</span>`;

      card.appendChild(c);
      card.appendChild(v);
      card.appendChild(meta);
      arcTrack.appendChild(card);

      card.addEventListener("mouseenter", () => {
        if (reelDetailLabel) reelDetailLabel.textContent = `${slide.num} · ${slide.title.toUpperCase()}`;
        if (reelDetailText && slide.detail) reelDetailText.textContent = slide.detail;
      });

      card.addEventListener("click", () => {
        if (dragMoved) return;
        if (reelDetailLabel) {
          reelDetailLabel.textContent = `${slide.num} · ${slide.title.toUpperCase()}`;
        }
        if (reelDetailText && slide.detail) reelDetailText.textContent = slide.detail;

        const currentSrc = v.currentSrc || v.src || slide.src;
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

      arcCards.push({ el: card, canvas: c, ctx: c.getContext("2d"), video: v, meta, slide, idx });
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

    // Smooth pointer drag & inertia + horizontal wheel scroll
    arcViewport?.addEventListener("pointerdown", (e) => {
      isDraggingArc = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragLastX = e.clientX;
      dragVelocity = 0;
    });

    window.addEventListener("pointermove", (e) => {
      if (!isDraggingArc) return;
      const dx = e.clientX - dragLastX;
      if (Math.abs(e.clientX - dragStartX) > 6) dragMoved = true;
      dragLastX = e.clientX;
      scrollOffset -= dx;
      dragVelocity = -dx * 28;
    });

    window.addEventListener("pointerup", () => {
      isDraggingArc = false;
    });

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

  loadMp4Btn?.addEventListener("click", () => mp4Input?.click());

  resetLoopBtn?.addEventListener("click", () => {
    objectUrls.forEach((u) => URL.revokeObjectURL(u));
    objectUrls = [];
    arcCards.forEach((item, i) => {
      item.video.pause();
      item.video.removeAttribute("src");
      item.el.classList.remove("is-playing-sound");
      const titleEl = item.meta.querySelector(".arc-card-title");
      if (titleEl) titleEl.textContent = REEL_SLIDES[i].title;
    });
    if (resetLoopBtn) resetLoopBtn.hidden = true;
    if (reelCaption) {
      reelCaption.textContent =
        "Hover to pause · Click any card to play/pause · Load your own .mp4/.webm clips into the ribbon.";
    }
  });

  mp4Input?.addEventListener("change", (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    objectUrls.forEach((u) => URL.revokeObjectURL(u));
    objectUrls = [];

    arcCards.forEach((item, i) => {
      const file = files[i % files.length];
      const url = URL.createObjectURL(file);
      objectUrls.push(url);
      item.video.src = url;
      item.video.muted = true;
      item.video.load();
      item.video.play().catch(() => {});
      const titleEl = item.meta.querySelector(".arc-card-title");
      if (titleEl) titleEl.textContent = file.name.replace(/\.[^/.]+$/, "");
    });

    if (resetLoopBtn) resetLoopBtn.hidden = false;
    if (reelCaption) {
      reelCaption.textContent = `Loaded ${files.length} clip(s) into the 3D carousel — click any video to toggle sound.`;
    }
  });

  function drawCardLoop(item, t) {
    if (!item.ctx) return;
    const c = item.canvas;
    const ctx = item.ctx;
    const w = 220;
    const h = 275;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }

    // If a real video is attached and decoded, draw it onto the 4:5 canvas (cover crop)
    const v = item.video;
    if (v && v.src && v.readyState >= 2 && v.videoWidth > 0) {
      if (v.paused && !isPausedByClick) {
        v.play().catch(() => {});
      }
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      const targetRatio = w / h;
      const srcRatio = vw / vh;
      let sx = 0, sy = 0, sw = vw, sh = vh;
      if (srcRatio > targetRatio) {
        sw = vh * targetRatio;
        sx = (vw - sw) * 0.5;
      } else {
        sh = vw / targetRatio;
        sy = (vh - sh) * 0.5;
      }
      ctx.drawImage(v, sx, sy, sw, sh, 0, 0, w, h);
      return;
    }

    ctx.fillStyle = "#0B0C0B";
    ctx.fillRect(0, 0, w, h);

    // Subtle 1px hairline grid
    ctx.strokeStyle = "rgba(242, 239, 233, 0.06)";
    ctx.lineWidth = 1;
    for (let x = 36; x < w; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 36; y < h; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const mode = item.slide.mode;
    const phase = t + item.idx * 0.7;

    if (mode === "ops" || mode === "grid") {
      for (let i = 0; i < 4; i++) {
        const y = 55 + i * 44;
        ctx.strokeStyle = "rgba(242, 239, 233, 0.16)";
        ctx.beginPath();
        ctx.moveTo(24, y);
        ctx.lineTo(w - 24, y);
        ctx.stroke();

        const p = (phase * (0.28 + i * 0.06) + i * 0.25) % 1;
        const px = 24 + p * (w - 64);
        ctx.fillStyle = i === 1 ? "#E63B2E" : "#F2EFE9";
        ctx.fillRect(px, y - 3, 22, 6);
      }
    } else if (mode === "edit" || mode === "bars") {
      const bars = 18;
      const bw = (w - 48) / bars;
      for (let i = 0; i < bars; i++) {
        const amp = 16 + Math.abs(Math.sin(i * 0.55 + phase * 3.4)) * 96;
        ctx.fillStyle = i % 5 === 0 ? "#E63B2E" : "rgba(242, 239, 233, 0.75)";
        ctx.fillRect(24 + i * bw, h * 0.48 - amp * 0.5, Math.max(2, bw - 3), amp);
      }
    } else if (mode === "pulse") {
      const cx = w * 0.5;
      const cy = h * 0.46;
      for (let r = 1; r <= 3; r++) {
        const rad = ((phase * 38 + r * 28) % 86) + 10;
        ctx.strokeStyle = r === 1 ? "rgba(230, 59, 46, 0.75)" : "rgba(242, 239, 233, 0.22)";
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const chars = " .:-=+*#%@";
      ctx.font = `500 11px "IBM Plex Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let y = 26; y < h - 46; y += 18) {
        for (let x = 22; x < w - 16; x += 16) {
          const v = (Math.sin(x * 0.04 + phase * 2) + Math.cos(y * 0.04 - phase * 1.5)) * 0.25 + 0.5;
          const ch = chars[Math.floor(v * (chars.length - 1))];
          if (ch === " ") continue;
          ctx.fillStyle = v > 0.76 ? "#E63B2E" : `rgba(242, 239, 233, ${(0.22 + v * 0.55).toFixed(2)})`;
          ctx.fillText(ch, x, y);
        }
      }
    }
  }

  function updateArcCarousel(nowMs) {
    if (!arcViewport || !arcCards.length) return;
    const dt = Math.min(0.1, Math.max(0, (nowMs - lastTickMs) * 0.001));
    lastTickMs = nowMs;

    const vw = arcViewport.clientWidth;
    const cardW = arcCards[0].el.offsetWidth || 216;
    const gap = 22;
    const stride = cardW + gap;
    const totalW = stride * arcCards.length;

    if (!isDraggingArc) {
      if (Math.abs(dragVelocity) > 0.5) {
        scrollOffset += dragVelocity * dt;
        dragVelocity *= Math.pow(0.08, dt);
      } else if (!isPausedByClick) {
        scrollOffset += dt * 44;
      }
    }
    scrollOffset = ((scrollOffset % totalW) + totalW) % totalW;

    const t = nowMs * 0.001;
    arcCards.forEach((item, i) => {
      let x = i * stride - scrollOffset;
      // Wrap seamlessly around the ribbon center
      while (x < -totalW * 0.5) x += totalW;
      while (x > totalW * 0.5) x -= totalW;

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

      // Only draw procedural canvas if within visible ribbon
      if (Math.abs(x) < vw * 0.75) {
        drawCardLoop(item, t);
      }
    });
  }

  // Main animation loop (always runs so Windows reduced-motion setting doesn't freeze the portfolio)
  function tick(nowMs) {
    drawAsciiFrame(nowMs);
    updateArcCarousel(nowMs);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
