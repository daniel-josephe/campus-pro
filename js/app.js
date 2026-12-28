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
    image.onload = resolve;
    image.onerror = resolve;
    image.src = url;

    // Проверяем complete только после присваивания src:
    // до этого новая картинка тоже может считаться complete.
    if (image.complete) resolve();
  }).then(async () => {
    // Ждём не только загрузку файла, но и декодирование изображения.
    // Ошибка отдельной картинки не должна блокировать переключение.
    if (image.naturalWidth > 0 && typeof image.decode === "function") {
      try {
        await image.decode();
      } catch {}
    }
  });

  preloadedCarouselImages.set(url, { image, promise });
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
    n.classList.add("menu__panel", "menu__panel--switching");
    n.offsetWidth;
    n.classList.remove("menu__panel--switching");
  };
  if (menu.hidden) {
    menu.classList.add("menu--hidden");
    menu.hidden = false;
    show();
    menu.classList.remove("menu--hidden");
  } else {
    // При переключении разделов не скрываем весь оверлей меню.
    // Подменяем только содержимое и плавно показываем новый экран.
    show();
  }
}
function close(immediate = false) {
  if (menu.hidden) return;
  clearTimeout(timer);

  if (immediate) {
    menu.hidden = true;
    menu.innerHTML = "";
    menu.classList.remove("menu--hidden");
    return;
  }

  menu.classList.add("menu--hidden");
  timer = setTimeout(() => {
    menu.hidden = true;
    menu.innerHTML = "";
    menu.classList.remove("menu--hidden");
  }, ms(250));
}

// При уходе со страницы убираем меню до возможного восстановления
// документа из back-forward cache.
addEventListener("pagehide", () => {
  clearTimeout(timer);
  menu.hidden = true;
  menu.innerHTML = "";
  menu.classList.remove("menu--hidden");
});
const top_ = (e) => parseFloat(e.style.top),
  h_ = (e) => parseFloat(e.style.height);
function toggle(f) {
  const on = f.classList.toggle("faq--open");
  f.setAttribute("aria-expanded", on);
  const d = (on ? 1 : -1) * (f.dataset.oh - f.dataset.h),
    move = (el, k, v) => {
      el.classList.add("layer--moving");
      el.style[k] = v + "px";
    };
  for (
    let e = f;
    !e.parentElement.classList.contains("state");
    e = e.parentElement
  ) {
    const bottom = top_(e) + h_(e) - (e === f ? 0 : d);
    for (const s of e.parentElement.children)
      if (s !== e && s.classList.contains("layer") && top_(s) >= bottom - 1)
        move(s, "top", top_(s) + d);
    if (e === f) move(f, "height", +(on ? f.dataset.oh : f.dataset.h));
    move(e.parentElement, "height", h_(e.parentElement) + d);
  }
  /* the expand icon turns into its new shape */
  for (const l of f.querySelectorAll((on ? ".faq__opened" : ".faq__closed") + " .text"))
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
  document.body.classList.remove("page-body--leaving");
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
    el?.classList.contains("layer") &&
    el.classList.contains("layer--clipped") &&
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
    if (hasExpandedCard && hasLinkedCards) {
      node.classList.add("story-carousel");
      for (const card of children)
        if (isStoryCard(card) && card.tagName !== "A")
          card.classList.add("story-carousel__card", "story-carousel__card--expanded");
      return node;
    }
  }
  return null;
}

// Сохраняем исходную разметку каждой карусели до первого переключения.
// Иначе переход обратно к исходному состоянию будет копировать уже изменённую
// активную карусель вместо её первоначального содержимого.
const storyCarouselTemplates = new WeakMap();
for (const state of document.querySelectorAll(".state[data-state]")) {
  const firstLink = state.querySelector("a[data-state-target]");
  const carousel = findStoryCarousel(state, firstLink);
  if (carousel) storyCarouselTemplates.set(state, carousel.cloneNode(true));
}

function storyCardKey(card) {
  const label =
    card.getAttribute("aria-label") || card.querySelector(".text")?.textContent || "";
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

// Карточки плавно появляются без смещения и изменения масштаба.
async function animateStoryCards(carousel) {
  const cards = Array.from(carousel.children).filter(isStoryCard);

  // При отключённой анимации всё равно снимаем начальную прозрачность.
  if (still) {
    for (const card of cards) card.style.removeProperty("opacity");
    return;
  }

  const animations = cards.map((card) =>
    card.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      {
        duration: 750,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "both",
      },
    ),
  );

  await Promise.all(
    animations.map(async (animation, index) => {
      await animation.finished.catch(() => {});
      // Убираем inline opacity: 0 до отмены эффекта анимации,
      // иначе карточка останется невидимой после её завершения.
      cards[index].style.removeProperty("opacity");
      animation.cancel();
    }),
  );
}

async function switchState(next, sourceCard) {
  const current = document.querySelector(".state:not([hidden])");
  if (!current || !next || !sourceCard || switching) return;

  const sourceCarousel = findStoryCarousel(current, sourceCard);
  const targetTemplate = storyCarouselTemplates.get(next);

  // Берём неизменённый исходный шаблон. Это также корректно обрабатывает
  // переход обратно к состоянию, которое сейчас отображается на странице.
  if (!sourceCarousel || !targetTemplate) {
    console.error("Не удалось определить карусель для переключения карточки.");
    return;
  }

  switching = true;
  close();

  try {
    // Не показываем карточки, пока все их изображения не загружены
    // и не декодированы: иначе картинки появляются уже после карточек.
    await preloadStateImages(targetTemplate);

    const targetCopy = targetTemplate.cloneNode(true);
    const targetCards = Array.from(targetCopy.children).filter(isStoryCard);

    // Скрываем карточки до вставки в DOM, чтобы браузер не успел
    // показать их одним кадром без анимации.
    for (const card of targetCards) card.style.opacity = "0";

    // Сохраняем текущий контейнер карусели и заменяем только его детей.
    // Заголовки «Новости» / «История», шапка, подвал и остальные блоки
    // не удаляются, не скрываются и не создаются заново.
    sourceCarousel.replaceChildren(
      ...Array.from(targetCopy.childNodes, (node) => node.cloneNode(true)),
    );

    await animateStoryCards(sourceCarousel);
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

  // Закрываем раскрытое меню при выборе любого его пункта.
  // Это нужно и для обычной навигации, и для переключения состояний
  // внутри текущего документа.
  if (link.closest("#menu")) close(true);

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

  const current = document.querySelector(".state:not([hidden])");
  if (!current || current === next) return;

  const sourceCarousel = findStoryCarousel(current, link);
  const targetTemplate = storyCarouselTemplates.get(next);

  e.preventDefault();
  e.stopImmediatePropagation();

  if (sourceCarousel && targetTemplate) {
    // Для новостей и истории меняем только содержимое карусели.
    switchState(next, link);
    return;
  }

  // На страницах с несколькими статическими состояниями, например
  // в расписании, переключаем весь активный блок. Тогда меняются
  // и диапазон дат, и соответствующее содержимое недели.
  current.hidden = true;
  next.hidden = false;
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
