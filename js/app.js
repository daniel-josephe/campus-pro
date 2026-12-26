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

// Анимируем только карточки карусели. Остальная страница не участвует
// в переходе и не получает общих снимков или эффектов затухания.
// Карточки новостей и истории находятся в отдельной карусели.
// Переключаем только её содержимое: заголовок и остальные блоки страницы
// остаются теми же DOM-элементами и не мигают.
function isStoryCard(el) {
  return (
    el?.classList?.contains("n") &&
    el.classList.contains("clip") &&
    (el.tagName === "A" || el.tagName === "DIV")
  );
}

function findStoryCarousel(state, link) {
  for (let node = link?.parentElement; node && node !== state; node = node.parentElement) {
    const children = Array.from(node.children);
    const hasExpandedCard = children.some(
      (child) => isStoryCard(child) && child.tagName !== "A",
    );
    const hasLinkedCards = children.some(
      (child) =>
        isStoryCard(child) &&
        child.tagName === "A" &&
        child.hasAttribute("data-state-target"),
    );
    if (hasExpandedCard && hasLinkedCards) return node;
  }
  return null;
}

function storyCardKey(card) {
  const label =
    card.getAttribute("aria-label") || card.querySelector(".l")?.textContent || "";
  return label.replace(/\s+/g, " ").trim().toLocaleLowerCase("ru");
}

function captureStoryCardPositions(carousel) {
  const positions = new Map();
  for (const card of Array.from(carousel.children).filter(isStoryCard)) {
    const key = storyCardKey(card);
    if (!key) continue;
    if (!positions.has(key)) positions.set(key, []);
    positions.get(key).push(card.getBoundingClientRect());
  }
  return positions;
}

// FLIP-анимация: каждая карточка плавно переезжает из старой позиции
// в новую, одновременно меняя размер. Остальные части страницы не затрагиваются.
async function animateStoryCards(carousel, previousPositions) {
  if (still) return;

  const zoom = Math.max(0.01, Number.parseFloat(page.style.zoom) || 1);
  const parentRect = carousel.getBoundingClientRect();
  const cards = Array.from(carousel.children).filter(isStoryCard);
  const animations = [];

  for (const card of cards) {
    const key = storyCardKey(card);
    const oldRect = previousPositions.get(key)?.shift();
    const newRect = card.getBoundingClientRect();

    if (oldRect && newRect.width && newRect.height) {
      // Анимируем геометрию самой карточки, а не scale всей карточки.
      // Благодаря этому текст и описание сохраняют исходный размер
      // и не сжимаются вместе с узкой карточкой.
      const from = {
        left: (oldRect.left - parentRect.left) / zoom,
        top: (oldRect.top - parentRect.top) / zoom,
        width: oldRect.width / zoom,
        height: oldRect.height / zoom,
      };
      const to = {
        left: (newRect.left - parentRect.left) / zoom,
        top: (newRect.top - parentRect.top) / zoom,
        width: newRect.width / zoom,
        height: newRect.height / zoom,
      };

      animations.push(
        card.animate([from, to], {
          duration: 520,
          easing: "cubic-bezier(0.22, 0.75, 0.25, 1)",
        }),
      );
    } else {
      animations.push(
        card.animate(
          [{ opacity: 0, clipPath: "inset(0 0 0 0)" }, { opacity: 1, clipPath: "inset(0 0 0 0)" }],
          { duration: 420, easing: "ease-out" },
        ),
      );
    }
  }

  await Promise.all(animations.map((animation) => animation.finished.catch(() => {})));
}
async function switchState(next, sourceCard) {
  const current = document.querySelector(".state:not([hidden])");
  if (!current || !next || !sourceCard || switching) return;

  const sourceCarousel = findStoryCarousel(current, sourceCard);
  const targetLink = next.querySelector("a[data-state-target]");
  const targetCarousel = findStoryCarousel(next, targetLink);

  // Не переключаем целую страницу, если структура неожиданно отличается.
  // Это безопаснее, чем снова показывать/скрывать все разделы.
  if (!sourceCarousel || !targetCarousel) {
    console.error("Не удалось определить карусель для переключения карточки.");
    return;
  }

  switching = true;
  close();

  try {
    await Promise.race([
      preloadStateImages(targetCarousel),
      new Promise((resolve) => setTimeout(resolve, 1200)),
    ]);

    const previousPositions = captureStoryCardPositions(sourceCarousel);
    const targetCopy = targetCarousel.cloneNode(true);

    // Сохраняем текущий контейнер карусели и заменяем только его детей.
    // Заголовки «Новости» / «История», шапка, подвал и остальные блоки
    // не удаляются, не скрываются и не создаются заново.
    sourceCarousel.replaceChildren(
      ...Array.from(targetCopy.childNodes, (node) => node.cloneNode(true)),
    );

    await new Promise((resolve) => requestAnimationFrame(resolve));
    await animateStoryCards(sourceCarousel, previousPositions);
  } catch (error) {
    console.error("Не удалось переключить карточку:", error);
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
