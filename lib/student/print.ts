/**
 * Print one part of the page (receipt, statement, ID card): everything else is hidden
 * while printing. The element needs an id; see the `printing` rules in globals.css.
 */
export function printElement(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add("print-target");
  document.body.classList.add("printing");
  const cleanup = () => {
    el.classList.remove("print-target");
    document.body.classList.remove("printing");
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
  setTimeout(cleanup, 1000);
}
