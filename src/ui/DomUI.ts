import type { Game } from "../game/GameApp";
import { DEFAULT_CONFIG, type MatchConfig, TEAM_META } from "../config";
import { WEAPONS, type WeaponId } from "../weapons/catalog";
import type { Match } from "../game/Match";
import type { SaveData } from "../game/save";

export class DomUI {
  private game: Game | null = null;
  private menu = document.querySelector<HTMLElement>("#menu")!;
  private hud = document.querySelector<HTMLElement>("#hud")!;
  private pause = document.querySelector<HTMLElement>("#pause")!;
  private over = document.querySelector<HTMLElement>("#over")!;
  private howto = document.querySelector<HTMLElement>("#howto")!;
  private eventEl = document.querySelector<HTMLElement>("#event")!;
  private power = document.querySelector<HTMLElement>("#power")!;
  private powerFill = document.querySelector<HTMLElement>("#power-fill")!;
  private weapons = document.querySelector<HTMLElement>("#weapons")!;
  private turn = document.querySelector<HTMLElement>("#turn")!;
  private timer = document.querySelector<HTMLElement>("#timer")!;
  private wind = document.querySelector<HTMLElement>("#wind")!;
  private hint = document.querySelector<HTMLElement>("#hint")!;

  bind(game: Game) {
    this.game = game;
    document.querySelector("#btn-vs-ai")!.addEventListener("click", () => {
      const cfg = this.readConfig();
      cfg.teamA = "human";
      cfg.teamB = "ai";
      game.startMatch(cfg);
    });
    document.querySelector("#btn-hotseat")!.addEventListener("click", () => {
      const cfg = this.readConfig();
      cfg.teamA = "human";
      cfg.teamB = "human";
      game.startMatch(cfg);
    });
    document.querySelector("#btn-howto")!.addEventListener("click", () => {
      this.howto.classList.add("show");
    });
    document.querySelector("#btn-howto-close")!.addEventListener("click", () => {
      this.howto.classList.remove("show");
    });
    document.querySelector("#btn-pause-resume")!.addEventListener("click", () => game.togglePause());
    document.querySelector("#btn-pause-menu")!.addEventListener("click", () => {
      this.pause.classList.remove("show");
      game.backToMenu();
    });
    document.querySelector("#btn-again")!.addEventListener("click", () => {
      this.over.classList.remove("show");
      game.startMatch(game.config);
    });
    document.querySelector("#btn-over-menu")!.addEventListener("click", () => {
      this.over.classList.remove("show");
      game.backToMenu();
    });
    document.querySelector("#btn-mute")!.addEventListener("click", () => game.mute());
    this.weapons.addEventListener("click", (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>("[data-w]")?.dataset.w as WeaponId | undefined;
      if (id && game.match) game.match.selectWeapon(id);
    });
  }

  readConfig(): MatchConfig {
    const num = (id: string) => Number(document.querySelector<HTMLInputElement>(id)!.value);
    const val = (id: string) => document.querySelector<HTMLSelectElement>(id)!.value;
    const chk = (id: string) => document.querySelector<HTMLInputElement>(id)!.checked;
    return {
      ...DEFAULT_CONFIG,
      wormsPerTeam: num("#cfg-worms"),
      health: num("#cfg-hp"),
      turnTime: num("#cfg-time"),
      layout: val("#cfg-map") as MatchConfig["layout"],
      theme: val("#cfg-theme") as MatchConfig["theme"],
      wind: val("#cfg-wind") as MatchConfig["wind"],
      crates: val("#cfg-crates") as MatchConfig["crates"],
      suddenDeath: chk("#cfg-sd"),
      aiLevel: val("#cfg-ai") as MatchConfig["aiLevel"],
      aimAssist: chk("#cfg-aim"),
    };
  }

  applyConfig(cfg: MatchConfig) {
    set("#cfg-worms", String(cfg.wormsPerTeam));
    set("#cfg-hp", String(cfg.health));
    set("#cfg-time", String(cfg.turnTime));
    set("#cfg-map", cfg.layout);
    set("#cfg-theme", cfg.theme);
    set("#cfg-wind", cfg.wind);
    set("#cfg-crates", cfg.crates);
    const sd = document.querySelector<HTMLInputElement>("#cfg-sd")!;
    sd.checked = cfg.suddenDeath;
    set("#cfg-ai", cfg.aiLevel);
    document.querySelector<HTMLInputElement>("#cfg-aim")!.checked = cfg.aimAssist;
  }

  showMenu(save: SaveData, cfg: MatchConfig) {
    this.menu.classList.add("show");
    this.hud.classList.remove("show");
    this.pause.classList.remove("show");
    this.over.classList.remove("show");
    this.applyConfig(cfg);
    document.querySelector("#stats-line")!.textContent =
      `${save.matches} partidas · ${save.wins} vitórias · ${save.losses} derrotas`;
    const box = document.querySelector("#achievements")!;
    box.innerHTML = save.achievements.length
      ? save.achievements
          .map((id) => {
            const a = [
              { id: "first", n: "Primeira batalha" },
              { id: "win", n: "General da terra" },
              { id: "perfect", n: "Time intacto" },
              { id: "drown", n: "Molhou o pé" },
              { id: "crate", n: "Presente do céu" },
              { id: "maps", n: "Explorador" },
              { id: "veteran", n: "Veterano" },
            ].find((x) => x.id === id);
            return `<span class="ach">${a?.n ?? id}</span>`;
          })
          .join("")
      : `<span class="muted">Jogue para desbloquear medalhas.</span>`;
  }

  showHud() {
    this.menu.classList.remove("show");
    this.over.classList.remove("show");
    this.hud.classList.add("show");
    this.pause.classList.remove("show");
  }

  setPaused(v: boolean) {
    this.pause.classList.toggle("show", v);
  }

  setMute(v: boolean) {
    document.querySelector("#btn-mute")!.textContent = v ? "Som off" : "Som on";
  }

  setEvent(text: string) {
    this.eventEl.textContent = text;
    this.eventEl.classList.remove("pop");
    void this.eventEl.offsetWidth;
    this.eventEl.classList.add("pop");
  }

  setPower(v: number | null) {
    this.power.classList.toggle("show", v !== null);
    if (v !== null) this.powerFill.style.width = `${Math.round(v * 100)}%`;
  }

  updateHud(m: Match, human: boolean) {
    const team = TEAM_META[m.teamTurn];
    const w = m.active;
    const phase =
      m.phase === "intro"
        ? "Olhando o mapa"
        : m.phase === "retreat"
          ? "Fuja!"
          : m.phase === "watch" || m.phase === "settle"
            ? "Aguarde..."
            : human
              ? "Sua vez"
              : "Computador pensando";
    this.turn.innerHTML = `<b style="color:${team.colorCss}">${team.name}</b> · ${w?.name ?? "—"} · ${phase}`;
    const t = Math.max(0, Math.ceil(m.timeLeft));
    this.timer.textContent = String(t);
    this.timer.classList.toggle("low", t <= 5 && m.phase === "aim");
    const wdir = m.wind === 0 ? "·" : m.wind > 0 ? "→" : "←";
    const bars = Math.min(5, Math.round(Math.abs(m.wind) / 20));
    this.wind.textContent = `Vento ${wdir.repeat(Math.max(1, bars))}`;
    const def = WEAPONS.find((x) => x.id === m.weapon);
    this.hint.textContent = human
      ? `${def?.icon ?? ""} ${def?.name ?? ""} — ${def?.hint ?? ""}  |  A/D andar · clique (segurar = força) · Enter passa a vez`
      : "O computador está jogando...";

    const ammo = m.ammo[m.teamTurn];
    this.weapons.innerHTML = WEAPONS.map((wp) => {
      const a = ammo[wp.id] ?? 0;
      const empty = a === 0;
      const on = wp.id === m.weapon;
      const count = a < 0 ? "∞" : String(a);
      return `<button data-w="${wp.id}" class="${on ? "on" : ""} ${empty ? "empty" : ""}" title="${wp.name}">${wp.icon}<small>${count}</small></button>`;
    }).join("");
  }

  showGameOver(m: Match, save: SaveData, _ach: { id: string; name: string }[]) {
    this.hud.classList.add("show");
    this.over.classList.add("show");
    const title = document.querySelector("#over-title")!;
    const sub = document.querySelector("#over-sub")!;
    if (m.winner === null) {
      title.textContent = "Empate!";
      sub.textContent = "Ninguém restou na ilha.";
    } else {
      const t = TEAM_META[m.winner];
      title.innerHTML = `Vitória do time <span style="color:${t.colorCss}">${t.name}</span>`;
      sub.textContent = `${save.wins} vitórias no total · ${save.matches} partidas jogadas`;
    }
  }
}

function set(sel: string, v: string) {
  const el = document.querySelector<HTMLInputElement>(sel);
  if (el) el.value = v;
}
