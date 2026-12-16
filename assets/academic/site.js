(() => {
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const themeButton = one(".theme");
  function theme(dark) {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    themeButton.title = "Switch to " + (dark ? "light" : "dark") + " mode";
    themeButton.setAttribute("aria-label", themeButton.title);
  }
  try {
    theme(localStorage.getItem("slResearchColor") === "dark");
  } catch (e) {
    theme(false);
  }
  themeButton.addEventListener("click", () => {
    theme(document.documentElement.dataset.theme !== "dark");
    try {
      localStorage.setItem("slResearchColor", document.documentElement.dataset.theme);
    } catch (e) {}
  });

  if (!one("#research")) return;

  // Save each original source before the gallery swaps the visible image.
  const media = new Map(
    all("[data-asset]").map((image) => [
      image.dataset.asset,
      {
        src: image.dataset.src || image.src,
        alt: image.alt || image.dataset.alt,
        title: image.dataset.title,
        poster: image.dataset.pdf,
      },
    ])
  );
  const controls = all(".toggle"),
    expand = one(".expand");
  function setOpen(toggle, on) {
    const block = document.getElementById(toggle.getAttribute("aria-controls"));
    block.hidden = !on;
    toggle.setAttribute("aria-expanded", String(on));
    one("span", toggle).textContent = on ? "Hide details" : "Details";
    toggle.setAttribute("aria-label", (on ? "Hide" : "Show") + " details for " + toggle.closest(".study").querySelector("h2").textContent);
    const every = controls.every((x) => x.getAttribute("aria-expanded") === "true");
    expand.setAttribute("aria-expanded", String(every));
    one("span", expand).textContent = every ? "Collapse all" : "Expand all";
  }
  controls.forEach((button) => button.addEventListener("click", () => setOpen(button, button.getAttribute("aria-expanded") !== "true")));
  expand.addEventListener("click", () => {
    const on = expand.getAttribute("aria-expanded") !== "true";
    controls.forEach((b) => setOpen(b, on));
  });
  all(".art").forEach((figure) => {
    const tabs = all(".tabs button", figure),
      image = one(".visual img", figure),
      button = one(".visual", figure);
    function select(index) {
      const key = tabs[index].dataset.slide;
      const source = media.get(key);
      tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(i === index)));
      button.dataset.view = key;
      button.setAttribute("aria-label", "Enlarge " + source.title);
      image.src = source.src;
      image.alt = source.alt;
      image.classList.toggle("inside", index !== 0);
      one(".figure-label", figure).textContent = source.title;
    }
    tabs.forEach((tab, i) => tab.addEventListener("click", () => select(i)));
    figure.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const index = tabs.findIndex((t) => t.getAttribute("aria-pressed") === "true");
      const next = (index + tabs.length + (e.key === "ArrowRight" ? 1 : -1)) % tabs.length;
      select(next);
      if (e.target !== button) tabs[next].focus();
    });
    let start = null;
    button.addEventListener(
      "touchstart",
      (e) => {
        start = e.touches[0];
      },
      { passive: true }
    );
    button.addEventListener(
      "touchend",
      (e) => {
        if (!start) return;
        const to = e.changedTouches[0],
          dx = to.clientX - start.clientX,
          dy = to.clientY - start.clientY;
        start = null;
        if (Math.abs(dx) > 45 && Math.abs(dx) > 2 * Math.abs(dy)) {
          if (e.cancelable) e.preventDefault();
          const i = tabs.findIndex((t) => t.getAttribute("aria-pressed") === "true");
          select((i + tabs.length + (dx < 0 ? 1 : -1)) % tabs.length);
        }
      },
      { passive: false }
    );
  });
  const modal = one("#viewer"),
    img = one("#big"),
    canvas = one(".canvas"),
    pdf = one("#pdf"),
    less = one("#less"),
    more = one("#more");
  let zoom = 1,
    baseWidth = 0,
    isPoster = false,
    anchor = null,
    restoreFocus = null;
  function size() {
    if (!modal.open || !img.naturalWidth) return;
    const height = Math.max(
      100,
      Math.min(
        window.innerHeight * (innerWidth <= 535 ? 0.6 : 0.7),
        window.innerHeight * 0.91 - one(".viewbar").offsetHeight - one(".caption").offsetHeight
      )
    );
    canvas.style.maxHeight = height + "px";
    baseWidth = Math.min(canvas.clientWidth, (height * img.naturalWidth) / img.naturalHeight);
    img.style.width = baseWidth * zoom + "px";
    img.style.cursor = zoom > 1.05 ? "zoom-out" : "zoom-in";
    less.disabled = zoom <= 1;
    more.disabled = zoom >= 6;
  }
  function zoomTo(value, evt) {
    const prev = img.getBoundingClientRect(),
      box = canvas.getBoundingClientRect();
    if (!prev.width) return;
    const x = evt ? evt.clientX - box.left : canvas.clientWidth / 2;
    const y = evt ? evt.clientY - box.top : canvas.clientHeight / 2;
    const fx = evt ? (evt.clientX - prev.left) / prev.width : Math.min(1, Math.max(0, (box.left + box.width / 2 - prev.left) / prev.width));
    const fy = evt ? (evt.clientY - prev.top) / prev.height : Math.min(1, Math.max(0, (box.top + box.height / 2 - prev.top) / prev.height));
    zoom = Math.min(6, Math.max(1, value));
    size();
    canvas.scrollLeft = fx * img.clientWidth - x;
    canvas.scrollTop = fy * img.clientHeight - y;
  }
  function openMedia(el) {
    const key = el.dataset.view,
      source = media.get(key);
    if (!source) return;
    restoreFocus = el;
    one("#media-title").textContent = source.title;
    one("#media-description").textContent = source.alt;
    isPoster = Boolean(source.poster);
    pdf.hidden = !isPoster;
    if (isPoster) {
      pdf.href = source.poster;
      pdf.download = "Lee-GenAI4Health-2026.pdf";
    } else {
      pdf.removeAttribute("href");
    }
    zoom = 1;
    img.style.width = "100%";
    img.alt = source.alt;
    img.onload = () => {
      size();
      canvas.scrollTo(0, 0);
    };
    img.src = source.src;
    modal.showModal();
    if (img.complete) size();
    canvas.scrollTo(0, 0);
  }
  all("button[data-view]").forEach((button) => button.addEventListener("click", () => openMedia(button)));
  one(".close").addEventListener("click", () => modal.close());
  less.addEventListener("click", () => zoomTo(zoom / 1.5));
  more.addEventListener("click", () => zoomTo(zoom * 1.5));
  one("#fit").addEventListener("click", () => zoomTo(1));
  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      const r = modal.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
    }
  });
  modal.addEventListener("close", () => {
    pdf.removeAttribute("href");
    img.removeAttribute("src");
    if (restoreFocus) restoreFocus.focus({ preventScroll: true });
  });
  img.addEventListener("click", (e) => {
    if (anchor?.moved) {
      anchor = null;
      return;
    }
    zoomTo(zoom > 1.05 ? 1 : isPoster ? 2.7 : 2, e);
  });
  img.addEventListener("pointerdown", (e) => {
    anchor = null;
    if (e.pointerType === "touch" || zoom === 1) return;
    anchor = { x: e.clientX, y: e.clientY, sx: canvas.scrollLeft, sy: canvas.scrollTop, moved: false };
    img.setPointerCapture(e.pointerId);
  });
  img.addEventListener("pointermove", (e) => {
    if (!anchor || !img.hasPointerCapture(e.pointerId)) return;
    const x = anchor.x - e.clientX,
      y = anchor.y - e.clientY;
    if (Math.abs(x) + Math.abs(y) > 5) anchor.moved = true;
    if (anchor.moved) {
      canvas.scrollLeft = anchor.sx + x;
      canvas.scrollTop = anchor.sy + y;
    }
  });
  modal.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey) return;
    if (e.key === "+" || e.key === "=") zoomTo(zoom * 1.5);
    if (e.key === "-") zoomTo(zoom / 1.5);
    if (e.key === "0") zoomTo(1);
  });
  window.addEventListener("resize", size);
})();
