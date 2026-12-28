/* gentle appearance of headings and cards */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const io = new IntersectionObserver((es) => {
    let i = 0;
    for (const e of es)
      if (e.isIntersecting) {
        io.unobserve(e.target);
        e.target.style.opacity = "";
        e.target.animate(
          [
            { opacity: 0, translate: "0 12px" },
            { opacity: 1, translate: "0 0" },
          ],
          {
            duration: 350,
            delay: Math.min(i++, 5) * 60,
            easing: "ease-out",
            fill: "backwards",
          },
        );
      }
  });
  // Скрытые варианты состояния не должны заранее получать opacity: 0.
  // Иначе при первом открытии они все разом проигрывают анимацию появления.
  const activeStates = document.querySelectorAll(".state:not([hidden])");
  for (const s of activeStates)
    for (const el of s.querySelectorAll(".layer")) {
      const card =
        parseFloat(el.style.borderRadius) >= 10 &&
        parseFloat(el.style.width) >= 180 &&
        parseFloat(el.style.height) >= 80;
      const heading =
        parseFloat(el.querySelector(":scope>.text>span")?.style.fontSize) >= 28;
      if (
        !(card || heading || el.matches(".faq")) ||
        el.style.opacity ||
        el.closest(".swap__hover,.layer--bleed,[data-io]") ||
        el.parentElement.closest(".faq") ||
        el.parentElement.closest("[data-io]")
      )
        continue;
      el.dataset.io = 1;
      el.style.opacity = 0;
      io.observe(el);
    }
})();
