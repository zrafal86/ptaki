/* Bramka dla rodzica – tylko w aplikacji (Capacitor), na stronie nic nie robi.
   Aplikacje dla dzieci (App Store – kategoria Kids, Google Play – Families) nie mogą wypuszczać
   dziecka poza aplikację (przeglądarka, inne strony) bez sprawdzenia, czy to dorosły.
   Używane przez index.html i privacy.html. */
(() => {
  "use strict";
  const cap = window.Capacitor;
  if (!(cap && cap.isNativePlatform && cap.isNativePlatform())) return;
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || !/^(https?:|mailto:)/i.test(a.getAttribute("href"))) return;
    e.preventDefault();
    const x = 6 + Math.floor(Math.random() * 4), y = 6 + Math.floor(Math.random() * 4);
    const ans = window.prompt(`Ten link otworzy inną aplikację.\nPytanie dla rodzica: ile to ${x} × ${y}?`);
    if (ans !== null && +ans.trim() === x * y) window.open(a.href, "_blank");
  }, true);
})();
