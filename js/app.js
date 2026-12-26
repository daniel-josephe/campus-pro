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

// Предзагрузка фоновых изображений новостей и истории.
const preloadedCarouselImages = new Map();
const imageUrlPattern = /url\(\s*(['"]?)(.*?)\1\s*\)/gi;

function collectStateImageUrls(state) {
  const urls = new Set();
  const elements = [state, ...state.querySelectorAll("*")];

  for (const el of elements) {
    if (el instanceof HTMLImageElement) {
      if (el.currentSrc) urls.add(el.currentSrc);
      else if (el.src) urls.add(el.src);
    }

    const styles = [
      el.getAttribute("style") || "",
      getComputedStyle(el).backgroundImage || "",
    ];

    for (const style of styles) {
      for (const match of style.matchAll(imageUrlPattern)) {
        const raw = match[2].trim();
        if (!raw || /^(?:data:|blob:)/i.test(raw)) continue;
        try {
          urls.add(new URL(raw, document.baseURI).href);
        } catch {}
      }
    }
  }

  return urls;
}

function preloadImage(url) {
  if (preloadedCarouselImages.has(url)) {
    return preloadedCarouselImages.get(url).promise;
  }

  const image = new Image();
  image.decoding = "async";
  image.fetchPriority = "high";
  const promise = new Promise((resolve) => {
    if (image.complete) return resolve();
    image.onload = () => resolve();
    image.onerror = () => resolve();
  });
  preloadedCarouselImages.set(url, { image, promise });
  image.src = url;
  if (image.complete) return Promise.resolve();
  return promise;
}

function preloadStateImages(state) {
  const urls = collectStateImageUrls(state);
  return Promise.allSettled([...urls].map(preloadImage));
}

function preloadCarouselImages() {
  for (const state of document.querySelectorAll(".state")) {
    preloadStateImages(state);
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

// Заголовок раздела переносится как общий элемент: он не мигает при смене карточек.
function findStoryHeading(state) {
  return Array.from(state.querySelectorAll(".l")).find((el) =>
    /^(Новости|История)$/.test(el.textContent.replace(/\\s+/g, " ").trim()),
  ) || null;
}

// Новости и история: сначала загружаем изображения целевого состояния,
// затем показываем его. Это исключает белые карточки во время переключения.
async function switchState(next, sourceCard = null) {
  const cur = document.querySelector(".state:not([hidden])");
  close();
  if (!next || cur === next || switching) return;
  switching = true;

  const y = scrollY;
  const targetLink = next.querySelector("a[data-state-target]");
  let targetCarousel = targetLink?.parentElement || null;
  let targetCard = null;

  // Ищем общий контейнер карусели: активная карточка в нём является
  // соседним элементом, а ссылки могут быть вложены в дополнительные div.
  while (targetCarousel && targetCarousel !== next) {
    targetCard = Array.from(targetCarousel.children).find(
      (el) =>
        el !== targetLink &&
        el.classList?.contains("n") &&
        el.classList.contains("clip") &&
        el.tagName !== "A",
    );
    if (targetCard) break;
    targetCarousel = targetCarousel.parentElement;
  }

  const sourceHeading = findStoryHeading(cur);
  const targetHeading = findStoryHeading(next);
  const canKeepHeading =
    sourceHeading &&
    targetHeading &&
    sourceHeading.textContent.trim() === targetHeading.textContent.trim();

  const canAnimateCard =
    !still &&
    typeof document.startViewTransition === "function" &&
    sourceCard?.matches("a.n.clip") &&
    targetCard;

  try {
    await Promise.race([
      preloadStateImages(targetCarousel || next.firstElementChild?.children[1] || next),
      new Promise((resolve) => setTimeout(resolve, 1200)),
    ]);

    const commit = () => {
      next.hidden = false;
      cur.hidden = true;
      scrollTo({ top: y, behavior: "instant" });
    };

    if (canAnimateCard) {
      // Переносим визуально именно нажатую карточку в её раскрытое состояние.
      sourceCard.style.viewTransitionName = "selected-story-card";
      targetCard.style.viewTransitionName = "selected-story-card";
      if (canKeepHeading) {
        sourceHeading.style.viewTransitionName = "story-section-heading";
        targetHeading.style.viewTransitionName = "story-section-heading";
      }

      const transition = document.startViewTransition(commit);
      try {
        await transition.finished;
      } catch {
        commit();
      } finally {
        sourceCard.style.viewTransitionName = "";
        targetCard.style.viewTransitionName = "";
        if (canKeepHeading) {
          sourceHeading.style.viewTransitionName = "";
          targetHeading.style.viewTransitionName = "";
        }
      }
    } else {
      commit();
    }
  } catch (error) {
    console.error("Не удалось переключить состояние страницы:", error);
    next.hidden = false;
    cur.hidden = true;
  } finally {
    switching = false;
  }
}
// Перехватываем переходы между новостями и историей на самом раннем
// этапе всплытия. Обработчик не зависит от того, успел ли другой скрипт
// вызвать preventDefault().
window.addEventListener("click", (e) => {
  if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;

  const target = e.target instanceof Element ? e.target : e.target?.parentElement;
  const link = target?.closest("a[href]");
  if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;

  // Карточки новостей и истории используют ссылки на состояние
  // внутри текущего документа, а не на отдельные HTML-файлы.
  const stateTarget = link.dataset.stateTarget;
  if (stateTarget) {
    const next = Array.from(document.querySelectorAll(".state[data-state]"))
      .find((state) => state.dataset.state.toLowerCase() === stateTarget.toLowerCase());

    e.preventDefault();
    e.stopImmediatePropagation();
    if (next) switchState(next, link);
    return;
  }

  // Совместимость с существующими внутренними ссылками на состояния.
  let url;
  try {
    url = new URL(link.href, document.baseURI);
  } catch {
    return;
  }

  if (url.origin !== location.origin || !url.pathname.toLowerCase().endsWith(".html")) return;

  let stateName;
  try {
    stateName = decodeURIComponent(url.pathname.split("/").pop().slice(0, -5));
  } catch {
    return;
  }

  const next = Array.from(document.querySelectorAll(".state[data-state]"))
    .find((state) => state.dataset.state.toLowerCase() === stateName.toLowerCase());

  if (!next) return;

  e.preventDefault();
  e.stopImmediatePropagation();
  switchState(next, link);
}, true);

// Остальные элементы управления страницы обрабатываются отдельно.
document.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : e.target?.parentElement;
  const control = target?.closest("[data-menu],[data-close],[data-back],.faq");
  if (!control) return;

  if (control.dataset.menu) openMenu(control.dataset.menu);
  else if ("close" in control.dataset) close();
  else if ("back" in control.dataset) leave(() => history.back());
  else toggle(control);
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
