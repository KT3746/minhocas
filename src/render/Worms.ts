import { Container, Graphics, Text } from "pixi.js";
import { TEAM_META } from "../config";
import type { Worm } from "../entities/types";

export class WormLayer {
  root = new Container();
  private body = new Graphics();
  private labels = new Container();
  private texts = new Map<Worm, Text>();

  constructor() {
    this.root.addChild(this.body, this.labels);
  }

  draw(worms: Worm[], active: Worm | null, aimAssistPts: { x: number; y: number }[] | null, now: number) {
    const g = this.body;
    g.clear();
    for (const w of worms) {
      if (w.state === "drown" && w.drownT > 1.4) continue;
      drawWorm(g, w, w === active, now);
    }
    if (active && active.alive && aimAssistPts) {
      for (let i = 0; i < aimAssistPts.length; i++) {
        const p = aimAssistPts[i]!;
        g.circle(p.x, p.y, i === aimAssistPts.length - 1 ? 3.2 : 2);
        g.fill({ color: 0xffffff, alpha: 0.55 - i * 0.03 });
      }
    }
    if (active && active.alive) {
      const len = 28;
      const ax = active.x + Math.cos(active.aim) * len;
      const ay = active.y - 4 + Math.sin(active.aim) * len;
      g.moveTo(active.x + Math.cos(active.aim) * 12, active.y - 4 + Math.sin(active.aim) * 12);
      g.lineTo(ax, ay);
      g.stroke({ color: 0x111111, width: 2, alpha: 0.8 });
      g.circle(ax, ay, 3.5);
      g.fill({ color: 0xffee55 });
      g.circle(ax, ay, 3.5);
      g.stroke({ color: 0x111, width: 1 });
    }

    const seen = new Set<Worm>();
    for (const w of worms) {
      if (w.state === "drown" && w.drownT > 1.2) continue;
      seen.add(w);
      let t = this.texts.get(w);
      if (!t) {
        t = new Text({
          text: "",
          style: {
            fontFamily: "Nunito, sans-serif",
            fontSize: 12,
            fontWeight: "800",
            fill: 0xffffff,
            stroke: { color: 0x111111, width: 3 },
          },
        });
        t.anchor.set(0.5, 1);
        this.texts.set(w, t);
        this.labels.addChild(t);
      }
      t.text = w.dead ? "RIP" : `${w.name} ${Math.max(0, Math.ceil(w.health))}`;
      t.x = w.x;
      t.y = w.y - 22;
      t.alpha = w === active ? 1 : 0.86;
    }
    for (const [w, t] of this.texts) {
      if (!seen.has(w)) {
        t.destroy();
        this.texts.delete(w);
      }
    }
  }
}

function drawWorm(g: Graphics, w: Worm, active: boolean, now: number) {
  const team = TEAM_META[w.team];
  const flash = w.flash > 0 && Math.floor(now * 20) % 2 === 0;
  const body = flash ? 0xffffff : 0xf2d7a6;
  const x = w.x;
  const y = w.y;
  const dir = w.facing;
  const bob = w.grounded && w.state !== "walk" ? Math.sin(now * 3 + x) * 0.8 : 0;
  const squash = w.grounded ? 1 : 0.92;
  const walk = w.state === "walk" ? Math.sin(w.walkPhase) * 2 : 0;

  if (w.dead) {
    g.roundRect(x - 7, y - 16, 14, 18, 2);
    g.fill({ color: 0xdedede });
    g.roundRect(x - 11, y - 20, 22, 6, 2);
    g.fill({ color: team.color });
    g.rect(x - 1, y - 14, 2, 12);
    g.fill({ color: 0x333 });
    return;
  }

  g.ellipse(x - dir * 5, y + 3 + bob, 7, 5.5 * squash);
  g.fill({ color: 0xe8c48a });
  g.ellipse(x, y + 1 + bob + walk * 0.2, 8.5, 7 * squash);
  g.fill({ color: body });
  g.circle(x + dir * 5, y - 6 + bob, 8.2);
  g.fill({ color: body });

  g.ellipse(x + dir * 5, y - 13 + bob, 9, 4.5);
  g.fill({ color: team.color });
  g.ellipse(x + dir * 5, y - 13 + bob, 9, 4.5);
  g.stroke({ color: team.dark, width: 1.2 });

  const eyeX = x + dir * 7;
  const eyeY = y - 7 + bob;
  g.circle(eyeX, eyeY, 3.1);
  g.fill({ color: 0xffffff });
  g.circle(eyeX + dir * 0.6, eyeY + 0.4, 1.5);
  g.fill({ color: 0x1a1a1a });
  g.circle(eyeX - dir * 3.2, eyeY + 0.2, 2.4);
  g.fill({ color: 0xffffff });
  g.circle(eyeX - dir * 2.6, eyeY + 0.4, 1.2);
  g.fill({ color: 0x1a1a1a });

  g.ellipse(x + dir * 6, y - 2 + bob, 3.2, 1.6);
  g.fill({ color: 0xe07a7a, alpha: 0.55 });

  g.moveTo(x + dir * 9, y - 1 + bob);
  g.lineTo(x + dir * 13, y + 1 + bob);
  g.stroke({ color: 0xc9a06a, width: 2 });

  if (active) {
    g.circle(x, y + 12, 5);
    g.stroke({ color: 0xfff36a, width: 2, alpha: 0.7 });
  }
}
