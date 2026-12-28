// Общие блоки страницы: <template id="c-N"> хранит разметку один раз,
// <i data-c="c-N" data-ids="..."></i> вставляет её копию со своими id.
// Подключается раньше остальных скриптов и работает без загрузки файлов.
(() => {
  for (const slot of document.querySelectorAll("i[data-c]")) {
    const copy = document.getElementById(slot.dataset.c).content.cloneNode(true);
    const ids = slot.dataset.ids.split(" ");
    copy.querySelectorAll("[id]").forEach((el, n) => (el.id = ids[n]));
    slot.replaceWith(copy);
  }
})();
