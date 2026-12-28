(() => {
  const scriptUrl = document.currentScript && document.currentScript.src;
  const headerUrl = new URL("../header.html", scriptUrl || document.baseURI);

  const pageConfig = {
    "index.html": { menu: "menyu-obrazovanie" },
    "ob-universitete.html": { menu: "menyu-obrazovanie", active: "ob-universitete.html" },
    "programma.html": { menu: "menyu-obrazovanie", active: "ob-universitete.html" },
    "programmy.html": { menu: "menyu-obrazovanie", active: "ob-universitete.html" },
    "abiturientam.html": { menu: "menyu", active: "abiturientam.html" },
    "postuplenie.html": { menu: "menyu", active: "abiturientam.html" },
    "kalendar-priema.html": { menu: "menyu", active: "abiturientam.html" },
    "studentam.html": { menu: "menyu-studentam", active: "studentam.html" },
    "raspisanie.html": { menu: "menyu-studentam" },
    "lichnyy-kabinet.html": { menu: "menyu-studentam" },
    "partneram.html": { menu: "menyu-partneram", active: "partneram.html" },
    "vypusknikam.html": { menu: "menyu-vypusknikam", active: "partneram.html" },
    "kontakty.html": { menu: "menyu-kontakty" }
  };

  async function mountSharedHeader() {
    const response = await fetch(headerUrl);
    if (!response.ok) {
      throw new Error(`Не удалось загрузить header.html: HTTP ${response.status}`);
    }

    const template = document.createElement("template");
    template.innerHTML = (await response.text()).trim();
    const source = template.content.firstElementChild;
    if (!source) throw new Error("В header.html не найден корневой элемент");

    const pageName = decodeURIComponent(location.pathname.split("/").pop() || "index.html");
    const config = pageConfig[pageName] || { menu: "menyu" };

    for (const state of document.querySelectorAll(".state")) {
      const canvas = state.firstElementChild;
      if (!canvas || !canvas.classList.contains("layer")) continue;
      if (canvas.querySelector(":scope > .site-header")) continue;

      const header = source.cloneNode(true);
      header.classList.add("site-header");
      header.style.zIndex = "10";

      // Resolve the account icon from the shared header location, not the current page URL.
      let accountButton = header.querySelector('a[href="lichnyy-kabinet.html"]');

      // Если в локальной копии header.html отсутствует ссылка личного кабинета,
      // восстанавливаем её отдельно, не затрагивая кнопку меню.
      if (!accountButton) {
        accountButton = document.createElement("a");
        accountButton.className = "layer layer--clickable";
        accountButton.style.cssText =
          "width:67px;height:44px;left:1333px;top:17.5px;" +
          "background:linear-gradient(rgba(36,71,214,1),rgba(36,71,214,1));" +
          "border-radius:12px;";
        accountButton.href = "lichnyy-kabinet.html";
        accountButton.setAttribute("aria-label", "Личный кабинет");

        const iconContainer = document.createElement("div");
        iconContainer.className = "layer";
        iconContainer.style.cssText =
          "width:21px;height:24px;left:23px;top:10px";

        const avatar = document.createElement("img");
        avatar.src = new URL("img/avatar.svg", headerUrl).href;
        avatar.alt = "";
        avatar.setAttribute("aria-hidden", "true");
        avatar.style.cssText =
          "position:absolute;left:0;top:0;width:21px;height:24px;display:block";

        iconContainer.appendChild(avatar);
        accountButton.appendChild(iconContainer);
        header.appendChild(accountButton);
      }

      accountButton.style.display = "block";
      accountButton.style.visibility = "visible";
      accountButton.style.opacity = "1";
      accountButton.style.zIndex = "20";
      accountButton.style.pointerEvents = "auto";

      const accountAvatar = accountButton.querySelector("img");
      if (accountAvatar) {
        accountAvatar.src = new URL("img/avatar.svg", headerUrl).href;
      }

      const menuButton = header.querySelector("[data-menu]");
      if (menuButton) menuButton.dataset.menu = config.menu;

      if (config.active) {
        const activeLink = [...header.querySelectorAll("a[href]")].find(
          (link) => link.getAttribute("href") === config.active
        );
        if (activeLink) {
          const underline = activeLink.querySelector(":scope > .layer__border");
          if (underline) underline.style.borderColor = "rgba(36, 71, 214, 1)";
          activeLink.setAttribute("aria-current", "page");
          activeLink.style.pointerEvents = "none";
        }
      }

      header.removeAttribute("id");
      header.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
      canvas.insertBefore(header, canvas.firstChild);
    }
  }

  mountSharedHeader().catch((error) => {
    console.error("CampusPro: ошибка загрузки общей шапки.", error);
  });
})();
