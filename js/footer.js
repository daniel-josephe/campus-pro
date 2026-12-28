(() => {
  const scriptUrl = document.currentScript && document.currentScript.src;
  const footerUrl = new URL("../footer.html", scriptUrl || document.baseURI);

  async function mountSharedFooter() {
    const response = await fetch(footerUrl);
    if (!response.ok) {
      throw new Error(`Не удалось загрузить footer.html: HTTP ${response.status}`);
    }

    const template = document.createElement("template");
    template.innerHTML = (await response.text()).trim();
    const source = template.content.firstElementChild;
    if (!source) throw new Error("В footer.html не найден корневой элемент");

    for (const state of document.querySelectorAll(".state")) {
      const canvas = state.firstElementChild;
      if (!canvas || !canvas.classList.contains("layer")) continue;

      const canvasHeight = Number.parseFloat(canvas.style.height);
      if (!Number.isFinite(canvasHeight)) continue;

      const footer = source.cloneNode(true);
      footer.classList.add("site-footer");
      footer.style.top = `${canvasHeight - 404}px`;

      // На странице ошибки футер добавляется после блока 404.
      if (state.dataset.state === "oshibka") {
        footer.style.top = `${canvasHeight}px`;
        canvas.style.height = `${canvasHeight + 404}px`;
      }

      // Общий шаблон клонируется для состояний страницы, поэтому удаляем
      // идентификаторы исходного макета и не создаём повторяющиеся id.
      footer.removeAttribute("id");
      footer.querySelectorAll("[id]").forEach((element) => {
        element.removeAttribute("id");
      });

      canvas.appendChild(footer);
    }
  }

  mountSharedFooter().catch((error) => {
    console.error("CampusPro: ошибка загрузки общего футера.", error);
  });
})();
