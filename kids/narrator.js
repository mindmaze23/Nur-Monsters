"use strict";
/* The narrator (Shira) reads the result at the end of a game: Narrator.say("hide-07", "record-nur") plays
   media/results/NAME.mp3 one after the other. A recording that is missing is skipped. The lines are listed in
   tools/results/script.py. One <audio> is used for everything and woken by the first tap on the page, because phones only
   let an element that a tap has started speak later by itself. */
const Narrator = (() => {
  const VERSION = "?v=1", SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
  const el = new Audio();
  let turn = 0, release = null;
  const settle = () => { const r = release; release = null; r?.(); };
  function one(name) {
    return new Promise(res => {
      release = res;
      el.onended = el.onerror = settle;
      el.src = `media/results/${name}.mp3${VERSION}`;
      el.play().catch(settle);
    });
  }
  addEventListener("click", () => { if (!release) { el.src = SILENCE; el.play().catch(() => {}); } }, { once: true, capture: true });
  return {
    stop() { turn++; el.pause(); settle(); },
    async say(...names) {
      this.stop();
      const mine = turn;
      for (const n of names) { if (mine !== turn) return; if (n) await one(n); }
    },
  };
})();
