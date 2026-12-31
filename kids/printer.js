// Printing one sheet, shared by the site (index.html) and the monster book (book.html).
// The sheet is printed from its own small page (print.html) in a hidden frame, not from the page the child is on:
// printing the whole page sent jobs the printer silently dropped, while the bare page prints every time.
// printSheet({ monster: 12 })              the monster's coloring page, with its QR code at the foot
// printSheet({ monster: 12, art: dataUrl }) a drawing of the child's own; with a monster, its QR code at the foot
// The child's drawing is too big for the address, so it is handed over in sessionStorage (same tab, same site).
function printSheet({ monster = 0, art = null } = {}) {
  const q = new URLSearchParams();
  if (monster) q.set("m", String(monster).padStart(2, "0"));
  if (art) {
    try { sessionStorage.setItem("nur-kids.print-art", art); q.set("art", "1"); }
    catch { /* storage full or blocked: the drawing cannot be handed over */ return false; }
  }
  document.getElementById("printFrame")?.remove();
  const frame = document.createElement("iframe");
  frame.id = "printFrame";
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  frame.src = "print.html?" + q;
  frame.onload = () => frame.contentWindow.printReady.then(() => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
  });
  document.body.append(frame);
  return true;
}
