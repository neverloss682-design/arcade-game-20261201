// Keyboard + mouse input, in field coordinates.
// The canvas is a fixed logical field (FIELD_W x FIELD_H) scaled by CSS, so
// mouse positions are mapped back through the canvas bounding box.
import { FIELD_W, FIELD_H } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseX = FIELD_W / 2;
    this.mouseY = FIELD_H / 2 - 120;
    this.mouseDown = false;
    this.mouseSeen = false;
    this.pressed = new Set(); // keys pressed since last poll (edge-triggered)
    this.clicked = false; // mouse pressed since last poll

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
    });

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * FIELD_W;
      this.mouseY = ((e.clientY - r.top) / r.height) * FIELD_H;
      this.mouseSeen = true;
    });
    canvas.addEventListener('mousedown', (e) => {
      e.preventDefault();
      this.mouseDown = true;
      this.clicked = true;
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * FIELD_W;
      this.mouseY = ((e.clientY - r.top) / r.height) * FIELD_H;
      this.mouseSeen = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(code) {
    return this.keys.has(code);
  }

  // True once per physical press; callers drain it each frame.
  wasPressed(code) {
    return this.pressed.has(code);
  }

  wasClicked() {
    return this.clicked;
  }

  // Movement vector from WASD or arrows, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.down('KeyW') || this.down('ArrowUp')) y -= 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  firing() {
    return this.mouseDown || this.down('Space');
  }

  endFrame() {
    this.pressed.clear();
    this.clicked = false;
  }
}
