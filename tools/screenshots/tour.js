// Przechodzi przez ekrany do zrzutów; host robi zrzut po komunikacie "SHOT <nazwa>".
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const go = async (hash) => { location.hash = hash; await wait(400); window.scrollTo(0, 0); };
  const loaded = async () => { for (let i = 0; i < 30; i++) { if ([...document.images].every((im) => im.complete)) break; await wait(200); } await wait(900); };
  const shot = async (name) => { await loaded(); console.log("SHOT " + name); await wait(3500); };
  const level = async (v) => { const s = $("#level"); s.value = String(v); s.dispatchEvent(new Event("change")); await wait(300); };
  await wait(2500);
  await go("#start"); await shot("01-start");
  await go("#ptaki"); await shot("02-atlas");
  ($('[data-open="dzieciol"]') || $("[data-open]")).click(); await wait(500); document.activeElement?.blur(); await shot("03-karta");
  $("#detail")?.close();
  await level(1); await go("#ptaki/quiz/main"); await shot("04-quiz");
  await go("#drzewa/memory"); await wait(300);
  const cards = [...document.querySelectorAll(".mcard")];
  const a = cards[0], b = cards.slice(1).find((c) => c.querySelector(".b").innerHTML === a.querySelector(".b").innerHTML);
  a?.click(); await wait(700); b?.click(); await wait(1200);
  cards.find((c) => c !== a && c !== b && c !== cards[1])?.click(); await wait(800);
  await shot("05-memory");
  await level(2); await go("#misja"); await shot("06-wyprawa");
  await go("#album"); await shot("07-album");
  console.log("SHOT done");
})();
