import { Application, Container, Graphics } from "pixi.js";
import { DEFAULT_CONFIG, type MatchConfig, TEAM_META } from "../config";
import { Input } from "../input/Input";
import { Camera } from "./Camera";
import { Match } from "./Match";
import { AIController } from "./AI";
import { AudioBus } from "../audio/AudioBus";
import { Background } from "../render/Background";
import { WaterLayer } from "../render/Water";
import { WormLayer } from "../render/Worms";
import { FxLayer } from "../render/Fx";
import { WEAPONS, type WeaponId } from "../weapons/catalog";
import { ACHIEVEMENTS, loadSave, unlock, writeSave, type SaveData } from "./save";
import { DomUI } from "../ui/DomUI";

export class Game {
  app: Application;
  world = new Container();
  overlay = new Container();
  input = new Input();
  camera = new Camera();
  audio = new AudioBus();
  ui: DomUI;
  match: Match | null = null;
  ai = new AIController();
  save: SaveData;
  config: MatchConfig;
  private bg: Background | null = null;
  private water: WaterLayer | null = null;
  private wormsR = new WormLayer();
  private fx = new FxLayer();
  private minimap = new Graphics();
  private windGfx = new Graphics();
  private time = 0;
  private lastPhase = "";
  private lastEvent = "";
  private paused = false;
  private flash = new Graphics();

  constructor(app: Application, ui: DomUI) {
    this.app = app;
    this.ui = ui;
    this.save = loadSave();
    this.config = { ...DEFAULT_CONFIG, ...(this.save.config as Partial<MatchConfig>) };
    app.stage.addChild(this.world, this.overlay);
    this.overlay.addChild(this.flash, this.minimap, this.windGfx);
    this.input.attach(app.canvas);
    this.ui.bind(this);
    this.ui.showMenu(this.save, this.config);
  }

  startMatch(cfg: MatchConfig) {
    this.config = { ...cfg };
    this.save.config = { ...cfg };
    writeSave(this.save);
    this.audio.unlock();
    this.audio.click();
    this.match = new Match(cfg);
    this.ai.reset();
    this.paused = false;
    this.world.removeChildren();
    const t = this.match.terrain;
    this.camera.worldW = t.width;
    this.camera.worldH = t.height;
    this.camera.viewW = this.app.renderer.width;
    this.camera.viewH = this.app.renderer.height;
    this.camera.x = t.width / 2;
    this.camera.y = t.height / 2;
    this.camera.showAll();
    this.bg = new Background(t.width, t.height, t.palette, t.theme === "vulcao");
    this.water = new WaterLayer(t.width, t.height, t.waterY, t.palette);
    this.world.addChild(this.bg.root, t.sprite, this.wormsR.root, this.fx.gfx, this.water.root);
    this.ui.showHud();
    this.ui.setEvent("A batalha começou! Olhe o mapa...");
  }

  backToMenu() {
    this.match = null;
    this.world.removeChildren();
    this.ui.showMenu(this.save, this.config);
  }

  togglePause() {
    if (!this.match || this.match.phase === "over") return;
    this.paused = !this.paused;
    this.ui.setPaused(this.paused);
  }

  update(dt: number) {
    this.time += dt;
    this.camera.viewW = this.app.renderer.width;
    this.camera.viewH = this.app.renderer.height;
    const m = this.match;
    if (!m) {
      this.input.endFrame();
      return;
    }
    if (this.input.pressed("Escape") || this.input.pressed("p")) this.togglePause();
    if (this.paused) {
      this.input.endFrame();
      return;
    }

    if (m.phase === "intro") this.camera.showAll();
    else {
      const f = m.follow ?? m.active;
      if (f) {
        const z = m.phase === "watch" || m.phase === "retreat" ? 0.95 : 1.12;
        this.camera.follow(f.x, f.y - 10, z);
      }
    }

    this.handlePlayInput(m, dt);

    const human = m.control(m.teamTurn) === "human";
    if (!human && (m.phase === "aim" || m.phase === "retreat")) this.ai.update(m, dt);
    else if (human && m.phase === "aim") this.ai.reset();

    const prevShots = m.stats.shots;
    m.update(dt);
    if (this.water) this.water.y = m.waterY;
    this.bg?.update(dt);
    this.water?.update(dt);

    if (m.stats.shots > prevShots) this.audio.fire();
    if (m.lastEvent && m.lastEvent !== this.lastEvent) {
      this.lastEvent = m.lastEvent;
      this.ui.setEvent(m.lastEvent);
      if (m.lastEvent.includes("afogou")) this.audio.splash();
      if (m.lastEvent.includes("combate") || m.lastEvent.includes("feriu")) this.audio.hurt();
      if (m.lastEvent.includes("caixa") || m.lastEvent.includes("achou") || m.lastEvent.includes("recuperou")) this.audio.collect();
      if (m.lastEvent.includes("súbita")) this.audio.tick();
    }
    if (m.phase !== this.lastPhase) {
      if (m.phase === "aim") this.ai.reset();
      if (this.lastPhase === "watch" || this.lastPhase === "settle") {
        /* turn swapped */
      }
      this.lastPhase = m.phase;
      if (m.phase === "over") this.onOver(m);
    }

    if (m.lastBlast) {
      this.camera.bump(Math.min(24, m.lastBlast * 0.25));
      this.audio.explosion(m.lastBlast > 55);
      m.lastBlast = 0;
    }
    this.wormsR.draw(
      m.worms,
      m.active,
      this.config.aimAssist && m.phase === "aim" ? m.aimPreview(m.charge ?? 0.7) : null,
      this.time,
    );
    this.fx.draw(m.projectiles, m.crates, m.particles, m.fires, this.time);
    this.camera.update(dt, this.world);
    this.drawMinimap(m);
    this.ui.updateHud(m, human);

    if (m.charge !== null) {
      this.ui.setPower(m.charge);
    } else this.ui.setPower(null);

    this.input.endFrame();
  }

  private handlePlayInput(m: Match, dt: number) {
    const human = m.control(m.teamTurn) === "human";
    if (!human || m.phase === "over") return;

    if (this.input.pressed("tab")) {
      if (!m.movedThisTurn && m.phase === "aim") {
        const list = m.living(m.teamTurn);
        if (list.length) m.wormCursor[m.teamTurn] = (m.wormCursor[m.teamTurn] + 1) % list.length;
      }
    }

    if (this.input.wheel) m.cycleWeapon(this.input.wheel > 0 ? 1 : -1);
    if (this.input.pressed("q")) m.cycleWeapon(-1);
    if (this.input.pressed("e")) m.cycleWeapon(1);
    for (let i = 1; i <= 9; i++) {
      if (this.input.pressed(String(i))) {
        const w = WEAPONS[i - 1];
        if (w) m.selectWeapon(w.id);
      }
    }
    if (this.input.pressed("r")) {
      m.fuse = m.fuse === 1 ? 3 : m.fuse === 3 ? 5 : 1;
      this.ui.setEvent(`Timer da granada: ${m.fuse}s`);
    }
    if (this.input.pressed("Enter") || this.input.pressed("n")) {
      if (m.phase === "aim") m.endTurn(false);
    }

    const w = m.active;
    if (!w || !w.alive) return;

    if (m.phase === "aim" || m.phase === "retreat") {
      const left = this.input.down("a") || this.input.down("ArrowLeft");
      const right = this.input.down("d") || this.input.down("ArrowRight");
      const jump = this.input.pressed("w") || this.input.pressed("space");
      const dir = (right ? 1 : 0) + (left ? -1 : 0);
      if (m.phase === "retreat" || m.charge === null) m.walkActive(dir, jump, dt);
      if (jump && m.phase === "aim") this.audio.jump();
    }

    const world = this.camera.screenToWorld(this.input.mouse.x, this.input.mouse.y, this.world);
    if (m.phase === "aim") {
      m.setAimFromVector(world.x - w.x, world.y - (w.y - 4));
      if (this.input.down("ArrowUp")) m.nudgeAim(-1.6 * dt);
      if (this.input.down("ArrowDown")) m.nudgeAim(1.6 * dt);

      const defId = m.weapon;
      const targeting = m.targeting;
      const tap = defId === "espingarda" || defId === "uzi";
      const inst = ["dinamite", "mina", "taco", "empurrão", "pular"].includes(defId);
      if (targeting && (this.input.mouse.clicked || this.input.pressed("f"))) {
        m.fire(1, world.x, world.y);
      } else if (inst || tap) {
        if (this.input.mouse.clicked || this.input.pressed("f")) {
          m.fire(1);
          if (defId !== "pular") this.audio.fire();
        }
      } else if (!targeting) {
        if (this.input.pressed("f") && m.charge === null) {
          m.fire(0.68);
        } else {
          if (this.input.mouse.clicked) {
            m.startCharge();
            this.audio.charge();
          }
          if (m.charge !== null) {
            const auto = m.updateCharge(dt);
            if (auto || this.input.mouse.released) {
              m.releaseCharge();
            }
          }
        }
      }
    }

    m.steerHoming(
      world.x,
      world.y,
      this.input.down("a") || this.input.down("ArrowLeft"),
      this.input.down("d") || this.input.down("ArrowRight"),
      dt,
    );
  }

  private drawMinimap(m: Match) {
    const g = this.minimap;
    g.clear();
    const w = 230;
    const h = 74;
    const x = this.app.renderer.width - w - 16;
    const y = 12;
    g.roundRect(x, y, w, h, 8);
    g.fill({ color: 0x0b1220, alpha: 0.55 });
    g.roundRect(x, y, w, h, 8);
    g.stroke({ color: 0xffffff, width: 1, alpha: 0.2 });
    const sx = w / m.terrain.width;
    const sy = h / m.terrain.height;
    g.rect(x, y + m.waterY * sy, w, h);
    g.fill({ color: 0x3b82f6, alpha: 0.25 });
    for (const worm of m.worms) {
      if (worm.state === "drown" && worm.drownT > 1) continue;
      g.circle(x + worm.x * sx, y + worm.y * sy, worm.alive ? 3 : 2);
      g.fill({ color: TEAM_META[worm.team].color, alpha: worm.alive ? 1 : 0.4 });
    }
    const a = m.active;
    if (a) {
      g.circle(x + a.x * sx, y + a.y * sy, 5);
      g.stroke({ color: 0xfff36a, width: 1 });
    }
  }

  private onOver(m: Match) {
    const vsAi = this.config.teamA !== this.config.teamB;
    const humanWon =
      vsAi &&
      ((m.winner === 0 && this.config.teamA === "human") ||
        (m.winner === 1 && this.config.teamB === "human"));
    this.save.matches++;
    this.save.damage += m.stats.damage;
    this.save.drowned += m.stats.drowned;
    this.save.crates += m.stats.crates;
    if (m.winner === null) this.save.draws++;
    else if (vsAi && humanWon) this.save.wins++;
    else if (vsAi) this.save.losses++;
    unlock(this.save, "first");
    if (humanWon) unlock(this.save, "win");
    if (m.stats.drowned > 0) unlock(this.save, "drown");
    if (m.stats.crates > 0) unlock(this.save, "crate");
    if (this.save.matches >= 10) unlock(this.save, "maps");
    if (this.save.matches >= 30) unlock(this.save, "veteran");
    if (m.winner !== null) {
      const team = m.winner;
      const lost = m.worms.filter((w) => w.team === team && !w.alive).length;
      if (lost === 0 && humanWon) unlock(this.save, "perfect");
    }
    writeSave(this.save);
    if (humanWon || !vsAi) this.audio.win();
    else this.audio.lose();
    this.ui.showGameOver(m, this.save, ACHIEVEMENTS);
  }

  mute() {
    this.audio.unlock();
    this.audio.toggleMute();
    this.ui.setMute(this.audio.muted);
  }
}

export { WEAPONS };
export type { WeaponId };
