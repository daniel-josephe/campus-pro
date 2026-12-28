(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const q = (s, r = document) => [...r.querySelectorAll(s)],
    el = (i) => document.getElementById("n" + i);
  const results = el("1030-182"),
    grid = el("1030-201"),
    box = el("1030-140"),
    main = el("1030-131"),
    findFooter = () => main.closest(".state").firstElementChild.querySelector(":scope > .site-footer"),
    page = main.parentElement,
    start = el("1029-141");
  const cards = q(":scope>.layer", grid),
    chips = q(".chip", el("1030-141")),
    px = (e) => parseFloat(e.style.height);
  const word = (c) => c.textContent.trim().replace(/\s*▾/, "");
  const groups = {
    level: ["Бакалавриат", "Специалитет", "Магистратура", "Аспирантура"],
    subject: ["Русский язык", "Математика"],
    form: ["Очная", "Очно-заочная", "Заочная"],
    pay: ["Бюджет", "Платное"],
  };
  const data = cards.map((c) => {
    const lines = q(".text", c).map((l) => l.textContent),
      meta = lines[0].split("·").map((x) => x.trim().toLowerCase()),
      text = lines.join(" ").toLowerCase();
    return {
      el: c,
      level: meta[0],
      form: meta[1],
      subjects: text.includes("егэ:") ? text.slice(text.indexOf("егэ:")) : "",
      name: q(":scope>.layer", c),
    };
  });
  const tpl = (id) => {
    const d = document.createElement("div");
    d.innerHTML = document.getElementById(id).innerHTML;
    const n = d.firstElementChild;
    n.style.position = "absolute";
    n.style.left = "0";
    n.hidden = true;
    results.append(n);
    return n;
  };
  const empty = tpl("empty"),
    bar = tpl("bar");
  const reset = q(".layer", empty).filter(
    (n) => n.textContent.trim() === "Сбросить фильтры",
  )[0];
  reset.classList.add("layer--clickable");
  reset.tabIndex = 0;
  reset.setAttribute("role", "button");
  empty.style.top = "0";
  bar.style.top = "0";
  const baseH = {
    results: px(results),
    box: px(box),
    main: px(main),
    page: px(page),
    foot: parseFloat(main.closest(".state").firstElementChild.style.height) - 404,
  };
  const initW = new Map(chips.map((c) => [c, parseFloat(c.style.width)]));
  const aside = el("1030-141"),
    more = chips.find((c) => word(c).startsWith("ещё"));
  /* «ещё»: subjects that occur in the exam lines of the programmes */
  const extraNames = [
    "Информатика",
    "Физика",
    "Химия",
    "Биология",
    "Иностранный язык",
  ];
  groups.subject.push(...extraNames);
  const base = chips.find((c) => word(c) === "Математика"),
    step = 52,
    moreTop = parseFloat(more.style.top);
  const extra = extraNames.map((name, i) => {
    const c = base.cloneNode(true);
    c.removeAttribute("id");
    q("[id]", c).forEach((x) => x.removeAttribute("id"));
    const s = c.querySelector(".text span");
    s.textContent = name;
    c.style.top = moreTop + i * step + "px";
    c.hidden = true;
    base.parentElement.append(c);
    chips.push(c);
    initW.set(c, 0);
    return c;
  });
  function expand() {
    const open = extra[0].hidden,
      d = (open ? 1 : -1) * extra.length * step;
    extra.forEach((c) => {
      c.hidden = !open;
      if (open) {
        const l = c.querySelector(".text");
        const width =
          l.offsetWidth +
          parseFloat(getComputedStyle(l.parentElement).left || 0) * 0 +
          46;
        c.style.width = width + "px";
        initW.set(c, width);
        if (!still) c.animate([{ opacity: 0 }, { opacity: 1 }], 250);
      }
    });
    more.style.top = parseFloat(more.style.top) + d + "px";
    more.querySelector(".text span").textContent = open ? "свернуть ▴" : "ещё ▾";
    more.style.width = open ? "125px" : "83px";
    for (let e = base.parentElement; e !== box; e = e.parentElement) {
      e.style.height = px(e) + d + "px";
      for (let n = e.nextElementSibling; n; n = n.nextElementSibling)
        if (e !== aside) n.style.top = parseFloat(n.style.top) + d + "px";
    }
    apply();
  }
  function apply() {
    const on = (k) =>
      chips
        .filter(
          (c) =>
            c.classList.contains("chip--selected") &&
            groups[k].includes(word(c).replace("✕", "").trim()),
        )
        .map((c) => word(c).replace("✕", "").trim().toLowerCase());
    const L = on("level"),
      S = on("subject"),
      F = on("form");
    let n = 0;
    for (const d of data) {
      const ok =
        (!L.length || L.includes(d.level)) &&
        (!F.length || F.includes(d.form)) &&
        S.every((s) => d.subjects.includes(s.split(" ")[0]));
      d.el.style.display = ok ? "" : "none";
      if (ok) {
        d.el.style.left = (n % 2) * 529 + "px";
        d.el.style.top = Math.floor(n / 2) * 330 + "px";
        n++;
      }
    }
    const none = !n;
    if (!still) grid.animate([{ opacity: 0.3 }, { opacity: 1 }], 250);
    empty.hidden = !none;
    grid.style.display = none ? "none" : "";
    const rows = Math.ceil(n / 2),
      gh = none ? 0 : rows * 330 - 10;
    grid.style.height = gh + "px";
    drawBar(none);
    const h = Math.max(px(aside), none ? 360 : 90 + gh),
      d = h - baseH.box;
    results.style.height = h + "px";
    box.style.height = h + "px";
    main.style.height = baseH.main + d + "px";
    page.style.height = baseH.page + d + "px";
    const foot = findFooter();
    if (foot) foot.style.top = baseH.foot + d + "px";
  }
  const picked = [];
  const pills = q(".layer", bar).filter((c) =>
    [...c.children].some(
      (x) => x.classList.contains("layer") && x.textContent.trim() === "✕",
    ),
  );
  function drawBar(none) {
    bar.hidden = none || !picked.length;
    start.style.display = none || picked.length ? "none" : "";
    const count = q(".text", bar).find((l) => l.textContent.includes("Выбрано"));
    count.firstElementChild.textContent = "Выбрано: " + picked.length + "/3";
    pills.forEach((p, i) => {
      p.style.display = picked[i] ? "" : "none";
      if (!picked[i]) return;
      const l = q(".text", p).filter((x) => x.textContent.trim() !== "✕");
      l[0].firstElementChild.textContent = picked[i].title;
      l[0].classList.add("text--truncated");
      l.slice(1).forEach((x) => (x.style.display = "none"));
      p.dataset.drop = i;
      p.classList.add("layer--clickable");
    });
  }
  const toggles = [];
  for (const d of data) {
    const lab = q(".text", d.el).find((l) => l.textContent.trim() === "сравнить");
    const hit = lab.closest(".layer").parentElement;
    const title = q(".text", d.el)[1].textContent.trim();
    hit.classList.add("layer--clickable", "layer--compare");
    hit.tabIndex = 0;
    hit.setAttribute("role", "button");
    toggles.push({ hit, title });
  }
  function pick(t) {
    const i = picked.indexOf(t);
    if (i >= 0) picked.splice(i, 1);
    else if (picked.length < 3) picked.push(t);
    toggles.forEach((x) => {
      x.hit.classList.toggle("layer--picked", picked.includes(x));
      x.hit.setAttribute("aria-pressed", picked.includes(x));
    });
    apply();
  }
  const setChip = (c, v) => {
    c.classList.toggle("chip--selected", v);
    c.setAttribute("aria-pressed", v);
    if (c !== more) {
      const label = q(".text", c).at(-1);
      const text = label.querySelector("span");
      const w = text.textContent.replace("✕", "").trim();
      text.textContent = w;
      label.querySelector(".chip__clear")?.remove();
      if (v) {
        const clear = document.createElement("span");
        clear.className = "chip__clear";
        clear.textContent = "✕";
        clear.setAttribute("aria-hidden", "true");
        clear.style.cssText = "display:inline-block;margin-left:8px;font-size:14px;line-height:1;vertical-align:1px;";
        label.append(clear);
      }
      c.style.width = initW.get(c) + (v ? 24 : 0) + "px";
    }
  };
  document.addEventListener(
    "click",
    (e) => {
      const c = e.target.closest(".chip");
      if (c && chips.includes(c)) {
        if (c === more) expand();
        else {
          setChip(c, !c.classList.contains("chip--selected"));
          apply();
        }
        return;
      }
      const t = toggles.find((x) => x.hit.contains(e.target));
      if (t) {
        e.preventDefault();
        pick(t);
        return;
      }
      const drop = e.target.closest("[data-drop]");
      if (drop) {
        e.preventDefault();
        e.stopPropagation();
        pick(picked[drop.dataset.drop]);
        return;
      }
      if (reset.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
        chips.forEach((c) => setChip(c, false));
        apply();
      }
    },
    true,
  );
  document.addEventListener("keydown", (e) => {
    const t = toggles.find((x) => x.hit === e.target);
    if (t && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      pick(t);
    }
  });
})();
