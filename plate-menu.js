export function initPlateMenu({ categories, selectedCategory, onSelectCategory }) {
  // Opret tallerken-skuffen automatisk, hvis den ikke allerede findes på siden
  if (!document.getElementById("plateDrawer")) {
    const markup = `
      <div id="plateOverlay" class="plate-overlay"></div>
      <aside id="plateDrawer" class="plate-drawer" aria-label="Kategorier">
        <div id="plateWheel" class="plate-wheel">
          <img src="logo.png" alt="" class="plate-bg-img" id="plateBgImg" />
          <div id="plateLabelsLayer" class="plate-labels-layer"></div>
        </div>
      </aside>
      <div class="plate-scroll-hint">Træk op/ned på tallerkenen for flere kategorier</div>
    `;
    document.body.insertAdjacentHTML("beforeend", markup);
  }

  const menuTrigger = document.getElementById("menuTrigger");
  const plateDrawer = document.getElementById("plateDrawer");
  const plateOverlay = document.getElementById("plateOverlay");
  const plateWheel = document.getElementById("plateWheel");
  const plateBgImg = document.getElementById("plateBgImg");
  const plateLabelsLayer = document.getElementById("plateLabelsLayer");

  let wheelAngle = 0;
  let isDragging = false;
  let lastY = 0;
  let activeCat = selectedCategory || "alle";

  function render() {
    plateBgImg.style.transform = `rotate(${wheelAngle}deg)`;
    const stepDeg = Math.max(22, Math.min(32, 150 / Math.max(categories.length, 1)));

    plateLabelsLayer.innerHTML = categories.map((cat, idx) => {
      const baseAngle = (idx - Math.floor(categories.length / 2)) * stepDeg + wheelAngle;
      const norm = ((baseAngle + 180) % 360 + 360) % 360 - 180;
      const isVisible = norm > -78 && norm < 78;
      const catValue = idx === 0 ? "alle" : cat;
      const isActive = activeCat.toLowerCase() === catValue.toLowerCase();

      return `
        <button
          type="button"
          class="plate-item ${isActive ? "active" : ""}"
          data-cat="${catValue}"
          style="
            transform: translateY(-50%) rotate(${norm}deg) translateX(118px);
            opacity: ${isVisible ? 1 : 0};
            pointer-events: ${isVisible ? "auto" : "none"};
          "
        >${cat}</button>
      `;
    }).join("");

    plateLabelsLayer.querySelectorAll(".plate-item").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        activeCat = btn.dataset.cat;
        toggle(false);
        render();

        if (onSelectCategory) {
          onSelectCategory(activeCat);
        } else {
          // På undersider: gå til forsiden med den valgte kategori aktiv
          window.location.href = activeCat === "alle"
            ? "index.html"
            : `index.html?cat=${encodeURIComponent(activeCat)}`;
        }
      });
    });
  }

  function rotate(delta) {
    const stepDeg = Math.max(22, Math.min(32, 150 / Math.max(categories.length, 1)));
    const maxAngle = Math.max(0, (categories.length - 3) * (stepDeg * 0.65));
    wheelAngle = Math.max(-maxAngle, Math.min(maxAngle, wheelAngle + delta));
    render();
  }

  function toggle(open) {
    const shouldOpen = typeof open === "boolean" ? open : !plateDrawer.classList.contains("open");
    plateDrawer.classList.toggle("open", shouldOpen);
    plateOverlay.classList.toggle("open", shouldOpen);
  }

  menuTrigger?.addEventListener("click", (e) => {
    e.preventDefault();
    toggle();
  });

  plateOverlay.addEventListener("click", () => toggle(false));

  plateWheel.addEventListener("wheel", (e) => {
    e.preventDefault();
    rotate(e.deltaY * -0.18);
  }, { passive: false });

  plateWheel.addEventListener("pointerdown", (e) => {
    if (e.target.classList.contains("plate-item")) return;
    isDragging = true;
    lastY = e.clientY;
  });

  window.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const dy = e.clientY - lastY;
    lastY = e.clientY;
    rotate(dy * 0.35);
  });

  window.addEventListener("pointerup", () => {
    isDragging = false;
  });

  render();

  return {
    reset() {
      activeCat = "alle";
      wheelAngle = 0;
      render();
    }
  };
}