/**
 * Print one part of the page (receipt, statement, ID card): everything else is hidden
 * while printing. The element needs an id; see the `printing` rules in globals.css.
 */
export function printElement(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add("print-target");
  document.body.classList.add("printing");
  // Paper is white: print with the light theme's colours even in dark mode
  const previousTheme = el.getAttribute("data-theme");
  el.setAttribute("data-theme", "light");
  const cleanup = () => {
    el.classList.remove("print-target");
    document.body.classList.remove("printing");
    if (previousTheme === null) el.removeAttribute("data-theme");
    else el.setAttribute("data-theme", previousTheme);
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
  setTimeout(cleanup, 1000);
}
