(() => {
  const filterBtns = document.querySelectorAll("[data-design-filter]");
  const designCards = document.querySelectorAll(".design-piece");
  const modal = document.getElementById("design-modal");
  const backdrop = document.getElementById("design-modal-backdrop");
  const closeBtn = document.getElementById("design-modal-close");
  const modalNum = document.getElementById("design-modal-num");
  const modalTitle = document.getElementById("design-modal-title");
  const modalStage = document.getElementById("design-modal-stage");
  const modalDetail = document.getElementById("design-modal-detail");

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.dataset.designFilter;
      designCards.forEach((card) => {
        const match = target === "all" || card.dataset.category === target;
        card.hidden = !match;
      });
    });
  });

  function openDesignModal(card) {
    if (!modal || !modalStage) return;
    const svg = card.querySelector(".design-art svg");
    if (modalNum) modalNum.textContent = card.dataset.num || "01";
    if (modalTitle) modalTitle.textContent = card.dataset.title || "Design Study";
    if (modalDetail) modalDetail.textContent = card.dataset.detail || "";
    modalStage.innerHTML = "";
    if (svg) {
      const clone = svg.cloneNode(true);
      clone.removeAttribute("width");
      clone.removeAttribute("height");
      modalStage.appendChild(clone);
    }
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeDesignModal() {
    if (!modal) return;
    modal.hidden = true;
    if (modalStage) modalStage.innerHTML = "";
    document.body.style.overflow = "";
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
