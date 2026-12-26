const menu = document.getElementById("menu"),
  page = document.getElementById("page");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches,
  ms = (t) => (still ? 0 : t);
const fit = () => {
  const z = Math.min(1, document.documentElement.clientWidth / 1440);
  page.style.zoom = z;
  page.style.margin =
    "0 " +
    Math.max(0, (document.documentElement.clientWidth - 1440) / 2) +
    "px";
  if (menu.firstElementChild) menu.firstElementChild.style.zoom = z;
};
addEventListener("resize", fit);
fit();

// Заранее загружаем изображения всех вариантов новостей/истории,
// чтобы при переключении браузеру не приходилось ждать сетевой ответ.
const preloadedCarouselImages = new Map();

function preloadCarouselImages() {
  const imageUrls = new Set();
  const urlPattern = /url\(\s*["']?([^)"']+)["']?\s*\)/gi;

  for (const state of document.querySelectorAll(".state")) {
    // Состояния скрыты через display:none, поэтому собираем изображения
    // со всей страницы состояния, а не только с видимой карусели.
    for (const el of [state, ...state.querySelectorAll("*")]) {
      if (el instanceof HTMLImageElement) {
        if (el.currentSrc) imageUrls.add(el.currentSrc);
        else if (el.src) imageUrls.add(el.src);
      }
      const style = el.getAttribute("style") || "";
      for (const match of style.matchAll(urlPattern)) {
        const raw = match[1].trim();
        if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) continue;
        try {
          imageUrls.add(new URL(raw, document.baseURI).href);
        } catch {}
      }
    }
  }

  for (const url of imageUrls) {
    if (preloadedCarouselImages.has(url)) continue;
    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = "low";
    image.src = url;
    preloadedCarouselImages.set(url, image);
  }
}

const scheduleImagePreload = () => preloadCarouselImages();
if ("requestIdleCallback" in window) {
  requestIdleCallback(scheduleImagePreload, { timeout: 1500 });
} else {
  setTimeout(scheduleImagePreload, 300);
}

let timer;
function openMenu(name) {
  clearTimeout(timer);
  const show = () => {
    menu.innerHTML = MENUS[name];
    fit();
    const n = menu.firstElementChild;
    n.classList.add("swap");
    n.offsetWidth;
    n.classList.remove("swap");
  };
  if (menu.hidden) {
    menu.classList.add("off");
    menu.hidden = false;
    show();
    menu.classList.remove("off");
  } else {
    menu.classList.remove("off");
    menu.firstElementChild.classList.add("swap");
    timer = setTimeout(show, ms(130));
  }
}
function close() {
  if (menu.hidden) return;
  clearTimeout(timer);
  menu.classList.add("off");
  timer = setTimeout(() => {
    menu.hidden = true;
    menu.innerHTML = "";
  }, ms(250));
}
const top_ = (e) => parseFloat(e.style.top),
  h_ = (e) => parseFloat(e.style.height);
function toggle(f) {
  const on = f.classList.toggle("on");
  f.setAttribute("aria-expanded", on);
  const d = (on ? 1 : -1) * (f.dataset.oh - f.dataset.h),
    move = (el, k, v) => {
      el.classList.add("moving");
      el.style[k] = v + "px";
    };
  for (
    let e = f;
    !e.parentElement.classList.contains("state");
    e = e.parentElement
  ) {
    const bottom = top_(e) + h_(e) - (e === f ? 0 : d);
    for (const s of e.parentElement.children)
      if (s !== e && s.classList.contains("n") && top_(s) >= bottom - 1)
        move(s, "top", top_(s) + d);
    if (e === f) move(f, "height", +(on ? f.dataset.oh : f.dataset.h));
    move(e.parentElement, "height", h_(e.parentElement) + d);
  }
  /* the expand icon turns into its new shape */
  for (const l of f.querySelectorAll((on ? ".open" : ".shut") + " .l"))
    if (/^[+−–×✕▾▴⌄]$/.test(l.textContent.trim()) && !still)
      l.animate([{ rotate: on ? "-90deg" : "90deg" }, { rotate: "0deg" }], {
        duration: 250,
        easing: "ease-in-out",
      });
}
function leave(go) {
  go();
}
addEventListener("pageshow", (e) => {
  document.body.classList.remove("leaving");
  if (e.persisted && !still)
    page.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 160,
      easing: "ease-out",
    });
});
let switching = false;

// Новости и история: меняем только общий блок карусели, не всю страницу.
function isCarouselBlock(el) {
  const s = el.style;
  return s.width === "1360px" && s.height === "520px" &&
    s.left === "0px" && s.top === "79px";
}
function findCarouselBlock(root, link) {
  if (link) {
    for (let el = link; el && el !== root; el = el.parentElement) {
      if (el.classList?.contains("n") && isCarouselBlock(el)) return el;
    }
    return null;
  }
  return Array.from(root.querySelectorAll(".n")).find(isCarouselBlock) || null;
}
function switchCarousel(current, next, link) {
  if (switching) return true;
  const currentBlock = findCarouselBlock(current, link);
  const nextBlock = findCarouselBlock(next);
  if (!currentBlock || !nextBlock || currentBlock === nextBlock) return false;

  switching = true;
  const incoming = nextBlock.cloneNode(true);
  incoming.style.opacity = "0";
  incoming.style.pointerEvents = "none";
  // Клон должен находиться выше соседних секций, иначе они могут
  // перекрыть его своим фоном во время переключения.
  incoming.style.zIndex = "9999";
  currentBlock.parentElement.insertBefore(incoming, currentBlock.nextSibling);

  const duration = ms(220);
  const outgoingAnimation = currentBlock.animate(
    [{ opacity: 1 }, { opacity: 0 }],
    { duration, easing: "ease-in-out", fill: "forwards" },
  );
  const incomingAnimation = incoming.animate(
    [{ opacity: 0 }, { opacity: 1 }],
    { duration, easing: "ease-in-out", fill: "forwards" },
  );

  Promise.all([outgoingAnimation.finished, incomingAnimation.finished]).then(() => {
    currentBlock.remove();
    incoming.style.removeProperty("opacity");
    incoming.style.removeProperty("pointer-events");
    incoming.style.removeProperty("z-index");
    outgoingAnimation.cancel();
    incomingAnimation.cancel();
    switching = false;
  }).catch(() => {
    currentBlock.remove();
    incoming.style.removeProperty("opacity");
    incoming.style.removeProperty("pointer-events");
    incoming.style.removeProperty("z-index");
    outgoingAnimation.cancel();
    incomingAnimation.cancel();
    switching = false;
  });
  return true;
}
function switchState(next) {
  const cur = document.querySelector(".state:not([hidden])");
  close();
  if (!next || cur === next || switching) return;
  switching = true;

  const y = scrollY;
  const duration = ms(220);
  next.hidden = false;
  scrollTo({ top: y, behavior: "instant" });

  const out = cur.animate(
    [{ opacity: 1 }, { opacity: 0 }],
    { duration, easing: "ease-in-out", fill: "forwards" },
  );
  const incoming = next.animate(
    [{ opacity: 0 }, { opacity: 1 }],
    { duration, easing: "ease-in-out", fill: "both" },
  );

  Promise.all([out.finished, incoming.finished]).then(() => {
    cur.hidden = true;
    out.cancel();
    incoming.cancel();
    switching = false;
  }).catch(() => {
    cur.hidden = true;
    next.hidden = false;
    out.cancel();
    incoming.cancel();
    switching = false;
  });
}
addEventListener("click", (e) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const t = e.target.closest(
    '[data-menu],[data-close],[data-back],.faq,a[href]',
  );
  if (!t) return;

  if (t.matches("a[href]")) {
    const href = t.getAttribute("href");
    if (!href || /^(?:[a-z]+:)?\/\//i.test(href) || href.startsWith("mailto:") || href.startsWith("tel:")) return;

    const file = href.split(/[?#]/, 1)[0].split("/").pop();
    if (!file || !file.endsWith(".html")) return;

    const stateName = decodeURIComponent(file.slice(0, -5));
    const next = Array.from(document.querySelectorAll(".state[data-state]"))
      .find((state) => state.dataset.state === stateName);

    if (next) {
      e.preventDefault();
      const current = document.querySelector(".state:not([hidden])");
      if (!switchCarousel(current, next, t)) switchState(next);
    }
  } else if (t.dataset.menu) openMenu(t.dataset.menu);
  else if ("close" in t.dataset) close();
  else if ("back" in t.dataset) leave(() => history.back());
  else toggle(t);
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape") close();
});
document.querySelectorAll(".faq").forEach((f) => {
  f.tabIndex = 0;
  f.setAttribute("role", "button");
  f.setAttribute("aria-expanded", "false");
  f.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle(f);
    }
  });
});
