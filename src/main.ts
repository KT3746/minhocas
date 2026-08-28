import { Application } from "pixi.js";
import { Game } from "./game/GameApp";
import { DomUI } from "./ui/DomUI";

async function boot() {
  const stage = document.querySelector<HTMLElement>("#stage")!;
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: "#6ec8f5",
    antialias: true,
    autoDensity: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
    preference: "webgl",
  });
  stage.appendChild(app.canvas);
  const ui = new DomUI();
  const game = new Game(app, ui);
  app.ticker.add((ticker) => {
    const dt = Math.min(0.05, ticker.deltaMS / 1000);
    game.update(dt);
  });
}

boot().catch((err) => {
  console.error(err);
  document.body.innerHTML = `<p style="font-family:sans-serif;padding:24px">Não deu para iniciar o jogo. Atualize a página.<br>${String(err)}</p>`;
});
