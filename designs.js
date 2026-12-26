(() => {
  // Keep aria-hidden marquee clones non-focusable for keyboard & WCAG compliance
  document.querySelectorAll('.marquee-set[aria-hidden="true"] [tabindex="0"], article[aria-hidden="true"][tabindex="0"]').forEach((el) => {
    el.setAttribute("tabindex", "-1");
  });

  const designCards = document.querySelectorAll(".design-piece");
  const modal = document.getElementById("design-modal");
  const backdrop = document.getElementById("design-modal-backdrop");
  const closeBtn = document.getElementById("design-modal-close");
  const modalNum = document.getElementById("design-modal-num");
  const modalTitle = document.getElementById("design-modal-title");
  const modalImg = document.getElementById("design-modal-img");
  const modalDetail = document.getElementById("design-modal-detail");
  let lastFocusedEl = null;

  if (modalImg && modalImg.getAttribute("src") === "") {
    modalImg.removeAttribute("src");
  }

  function openDesignModal(card) {
    if (!modal || !modalImg) return;
    lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : card;
    if (modalNum) modalNum.textContent = card.dataset.num || "01";
    if (modalTitle) modalTitle.textContent = card.dataset.title || "Design Sample";
    if (modalDetail) modalDetail.textContent = card.dataset.detail || "";
    const src = card.dataset.src || card.dataset.img || "";
    if (src) {
      modalImg.src = src;
    } else {
      modalImg.removeAttribute("src");
    }
    modalImg.alt = card.dataset.alt || card.dataset.title || "Design Sample";
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    closeBtn?.focus();
  }

  function closeDesignModal() {
    if (!modal) return;
    modal.hidden = true;
    if (modalImg) {
      modalImg.removeAttribute("src");
      modalImg.alt = "";
    }
    document.body.style.overflow = "";
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
      lastFocusedEl = null;
    }
  }

  designCards.forEach((card) => {
    card.addEventListener("click", () => openDesignModal(card));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openDesignModal(card);
      }
    });
  });

  closeBtn?.addEventListener("click", closeDesignModal);
  backdrop?.addEventListener("click", closeDesignModal);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.hidden) closeDesignModal();
  });
})();
