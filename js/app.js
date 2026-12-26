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
function switchState(next) {
  const cur = document.querySelector(".state:not([hidden])");
  close();
  if (!next || cur === next || switching) return;
  switching = true;

  const y = scrollY;
  const duration = ms(180);
  const out = cur.animate(
    [{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-6px)" }],
    { duration, easing: "ease-in-out", fill: "forwards" },
  );

  out.finished.then(() => {
    cur.hidden = true;
    out.cancel();

    next.hidden = false;
    next.style.opacity = "0";
    next.style.transform = "translateY(6px)";
    scrollTo({ top: y, behavior: "instant" });

    const incoming = next.animate(
      [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }],
      { duration, easing: "ease-out" },
    );
    incoming.finished.then(() => {
      next.style.removeProperty("opacity");
      next.style.removeProperty("transform");
      switching = false;
    }).catch(() => {
      next.style.removeProperty("opacity");
      next.style.removeProperty("transform");
      switching = false;
    });
  }).catch(() => {
    cur.hidden = true;
    next.hidden = false;
    next.style.removeProperty("opacity");
    next.style.removeProperty("transform");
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
      switchState(next);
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
