export class Input {
  keys = new Set<string>();
  keysPressed = new Set<string>();
  mouse = { x: 0, y: 0, down: false, clicked: false, released: false };
  wheel = 0;

  attach(target: HTMLElement) {
    window.addEventListener("keydown", (e) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Space"].includes(e.key)) {
        e.preventDefault();
      }
      const k = this.norm(e.key);
      if (!this.keys.has(k)) this.keysPressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(this.norm(e.key));
    });
    target.addEventListener("pointerdown", (e) => {
      if ((e.target as HTMLElement).closest("[data-ui]")) return;
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.syncMouse(e, target);
    });
    window.addEventListener("pointerup", () => {
      if (this.mouse.down) this.mouse.released = true;
      this.mouse.down = false;
    });
    window.addEventListener("pointermove", (e) => this.syncMouse(e, target));
    target.addEventListener(
      "wheel",
      (e) => {
        this.wheel += Math.sign(e.deltaY);
        e.preventDefault();
      },
      { passive: false },
    );
  }

  private syncMouse(e: PointerEvent, target: HTMLElement) {
    const r = target.getBoundingClientRect();
    this.mouse.x = e.clientX - r.left;
    this.mouse.y = e.clientY - r.top;
  }

  private norm(key: string): string {
    if (key === " ") return "space";
    return key.length === 1 ? key.toLowerCase() : key;
  }

  down(k: string) {
    return this.keys.has(k);
  }

  pressed(k: string) {
    return this.keysPressed.has(k);
  }

  endFrame() {
    this.keysPressed.clear();
    this.mouse.clicked = false;
    this.mouse.released = false;
    this.wheel = 0;
  }
}
