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
  // 2. 16:9 SHOWREEL PROCEDURAL CANVAS + LOCAL MP4 LOADER
  // =========================================================
  const reelCanvas = document.getElementById("showreel-canvas");
  const reelCtx = reelCanvas?.getContext("2d");
  const reelVideo = document.getElementById("showreel-video");
  const reelCaption = document.getElementById("showreel-caption");
  const mp4Input = document.getElementById("mp4-input");
  const loadMp4Btn = document.getElementById("load-mp4-btn");
  const resetLoopBtn = document.getElementById("reset-loop-btn");

  let activeLoop = "ops";
  let videoLoaded = false;
  let activeObjectUrl = null;

  const LOOP_CAPTIONS = {
    ops: "Live procedural loop: Operations Flow — inbox triage, calendar blocks, and task routing.",
    edit: "Live procedural loop: Short-Form Edit Rhythm — timeline cuts, hook pacing, and caption cadence.",
    ascii: "Live procedural loop: ASCII Field — kinetic monochrome study.",
  };

  document.querySelectorAll("[data-loop]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("[data-loop]")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeLoop = btn.dataset.loop;
      if (videoLoaded) showProceduralMode();
      if (reelCaption) reelCaption.textContent = LOOP_CAPTIONS[activeLoop];
      if (prefersReducedMotion) drawShowreelFrame(0);
    });
  });

  function showProceduralMode() {
    videoLoaded = false;
    if (reelVideo) {
      reelVideo.pause();
      reelVideo.hidden = true;
    }
    if (reelCanvas) reelCanvas.hidden = false;
    if (resetLoopBtn) resetLoopBtn.hidden = true;
    if (reelCaption) reelCaption.textContent = LOOP_CAPTIONS[activeLoop];
  }

  loadMp4Btn?.addEventListener("click", () => mp4Input?.click());
  resetLoopBtn?.addEventListener("click", showProceduralMode);

  mp4Input?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file || !reelVideo) return;
    if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = URL.createObjectURL(file);
    reelVideo.src = activeObjectUrl;
    reelVideo.hidden = false;
    if (reelCanvas) reelCanvas.hidden = true;
    if (resetLoopBtn) resetLoopBtn.hidden = false;
    videoLoaded = true;
    if (reelCaption) reelCaption.textContent = `Loaded local clip: ${file.name}`;
    reelVideo.play().catch(() => {});
  });

  function drawShowreelFrame(nowMs) {
    if (!reelCtx || !reelCanvas || videoLoaded) return;
    const rect = reelCanvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(180, Math.floor(rect.height));

    if (reelCanvas.width !== w * dpr || reelCanvas.height !== h * dpr) {
      reelCanvas.width = w * dpr;
      reelCanvas.height = h * dpr;
    }

    const t = nowMs * 0.001;
    reelCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    reelCtx.fillStyle = "#070807";
    reelCtx.fillRect(0, 0, w, h);

    // Subtle hairline grid
    reelCtx.strokeStyle = "rgba(242, 239, 233, 0.07)";
    reelCtx.lineWidth = 1;
    const gridStep = 48;
    for (let x = gridStep; x < w; x += gridStep) {
      reelCtx.beginPath();
      reelCtx.moveTo(x, 0);
      reelCtx.lineTo(x, h);
      reelCtx.stroke();
    }
    for (let y = gridStep; y < h; y += gridStep) {
      reelCtx.beginPath();
      reelCtx.moveTo(0, y);
      reelCtx.lineTo(w, y);
      reelCtx.stroke();
    }

    if (activeLoop === "ops") {
      // Operations Flow: 3 horizontal lanes with kinetic packets
      const lanes = [h * 0.3, h * 0.5, h * 0.7];
      const labels = ["INBOX TRIAGE", "CALENDAR SYNC", "ASSET ROUTING"];
      reelCtx.font = `500 11px "IBM Plex Mono", monospace`;

      lanes.forEach((ly, i) => {
        reelCtx.strokeStyle = "rgba(242, 239, 233, 0.16)";
        reelCtx.beginPath();
        reelCtx.moveTo(w * 0.1, ly);
        reelCtx.lineTo(w * 0.9, ly);
        reelCtx.stroke();

        reelCtx.fillStyle = "rgba(156, 153, 144, 0.9)";
        reelCtx.fillText(labels[i], w * 0.1, ly - 12);

        const progress = ((t * (0.28 + i * 0.07) + i * 0.33) % 1);
        const px = w * 0.1 + progress * (w * 0.8);
        reelCtx.fillStyle = i === 1 ? "#E63B2E" : "#F2EFE9";
        reelCtx.fillRect(px - 18, ly - 4, 36, 8);
      });
    } else if (activeLoop === "edit") {
      // Short-Form Edit Rhythm: timeline clips + playhead + audio bars
      const barCount = 36;
      const barW = (w * 0.76) / barCount;
      const baseX = w * 0.12;
      const centerY = h * 0.48;

      for (let i = 0; i < barCount; i++) {
        const amp =
          18 +
          Math.abs(Math.sin(i * 0.55 + t * 4.2) * Math.cos(i * 0.25 - t * 2.1)) *
            (h * 0.24);
        const x = baseX + i * barW;
        reelCtx.fillStyle = i % 7 === 0 ? "#E63B2E" : "rgba(242, 239, 233, 0.78)";
        reelCtx.fillRect(x, centerY - amp * 0.5, Math.max(2, barW - 4), amp);
      }

      // Sweeping playhead
      const playX = baseX + ((t * 0.24) % 1) * (w * 0.76);
      reelCtx.strokeStyle = "#E63B2E";
      reelCtx.lineWidth = 1.5;
      reelCtx.beginPath();
      reelCtx.moveTo(playX, h * 0.16);
      reelCtx.lineTo(playX, h * 0.84);
      reelCtx.stroke();

      reelCtx.font = `500 11px "IBM Plex Mono", monospace`;
      reelCtx.fillStyle = "#F2EFE9";
      reelCtx.fillText("TIMELINE · 60FPS CUT RHYTHM", baseX, h * 0.16);
    } else {
      // ASCII Field study
      const chars = " .:-=+*#%@";
      const step = 18;
      reelCtx.font = `500 12px "IBM Plex Mono", monospace`;
      reelCtx.textAlign = "center";
      reelCtx.textBaseline = "middle";
      for (let y = 24; y < h - 16; y += step) {
        for (let x = 24; x < w - 16; x += step) {
          const v =
            (Math.sin(x * 0.025 + t * 2.2) + Math.cos(y * 0.03 - t * 1.7)) * 0.25 +
            0.5;
          const ch = chars[Math.floor(v * (chars.length - 1))];
          if (ch === " ") continue;
          reelCtx.fillStyle =
            v > 0.78 ? "#E63B2E" : `rgba(242, 239, 233, ${(0.25 + v * 0.65).toFixed(2)})`;
          reelCtx.fillText(ch, x, y);
        }
      }
      reelCtx.textAlign = "left";
    }
  }

  // Main animation loop
  if (prefersReducedMotion) {
    drawAsciiFrame(0);
    drawShowreelFrame(0);
  } else {
    function tick(nowMs) {
      drawAsciiFrame(nowMs);
      drawShowreelFrame(nowMs);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
})();
