// Lucian UX/UI Prompt #449 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#449
(() => {
  const root = document.getElementById("pages");
  const numbers = root.querySelector(".numbers");
  const prev = root.querySelector("#prev");
  const next = root.querySelector("#next");
  function slots(current, total) {
    if (total <= 7) return Array.from({length: total}, (_,i) => i+1);
    if (current <= 4) return [1,2,3,4,5,null,total];
    if (current >= total-3) return [1,null,total-4,total-3,total-2,total-1,total];
    return [1,null,current-1,current,current+1,null,total];
  }
  root.render = (current,total) => {
    root.hidden = total < 2;
    numbers.replaceChildren();
    if (root.hidden) return;
    prev.disabled = current === 1;
    next.disabled = current === total;
    prev.onclick = () => root.onPage(current-1);
    next.onclick = () => root.onPage(current+1);
    for (const n of slots(current,total)) {
      const item = document.createElement(n ? "button" : "span");
      item.textContent = n || "…";
      if (!n) item.setAttribute("aria-hidden","true");
      else {
        item.setAttribute("aria-label", window.YOUNI_I18N.t("pageAria", n));
        if (n === current) item.setAttribute("aria-current","page");
        else item.onclick = () => root.onPage(n);
      }
      numbers.append(item);
    }
    root.querySelector("[role=status]").textContent = window.YOUNI_I18N.t("pageStatus", current, total);
  };
})();
