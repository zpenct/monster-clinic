/**
 * X-ray tool: a light box with the patient's film and a magnifying lens.
 *
 * The player slides the lens over the film. When the glass is over the highlighted
 * region, the code draws a dashed ring around it and the clue is recorded. Films
 * with nothing to find (normal, empty) are read with the READ FILM button.
 * Region coordinates are film-local pixels; this class converts them to scene space.
 */
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { CursorManager } from '../ui/CursorManager';
import { EXAMINE, PAL, PROPS } from '../ui/layout';
import { reduceMotion } from '../ui/motion';
import { clampToFilm, lensFindsRegion, type Point } from './toolMath';
import type { ToolContext, ToolPanel } from './ToolPanel';

/** Pixels the lens moves per arrow key press. */
const KEY_STEP = 8;
/** Where the lens starts, in film pixels (away from every region). */
const LENS_START: Point = { x: 20, y: 20 };

export class XRayTool implements ToolPanel {
  readonly root: Phaser.GameObjects.Container;
  readonly capturesArrows = true;

  /** Top-left of the film window in scene pixels. */
  private readonly origin: Point;
  private readonly lens: Phaser.GameObjects.Image;
  private readonly ring: Phaser.GameObjects.Graphics;
  private lensAt: Point = { ...LENS_START };
  private done = false;
  private blinkMs = 0;

  constructor(private readonly ctx: ToolContext<'xray'>) {
    const { scene, finding } = ctx;
    const box = PROPS.xray.box;
    const win = PROPS.xray.window;
    const boxLeft = EXAMINE.centreX - box.w / 2 - 0.5;
    const boxTop = EXAMINE.stage.top;
    this.origin = { x: boxLeft + win.x, y: boxTop + win.y };

    this.root = scene.add.container(0, 0);
    this.root.add(scene.add.image(this.origin.x, this.origin.y, finding.film).setOrigin(0, 0));
    this.root.add(scene.add.image(boxLeft, boxTop, 'toolbig-xray').setOrigin(0, 0));
    this.ring = scene.add.graphics();
    this.root.add(this.ring);

    const c = PROPS.lens.centre;
    this.lens = scene.add.image(0, 0, 'ui-xray-lens').setOrigin(c.x / PROPS.lens.size, c.y / PROPS.lens.size);
    this.lens.setInteractive(
      new Phaser.Geom.Circle(c.x, c.y, 24),
      (circle: Phaser.Geom.Circle, x: number, y: number): boolean => Phaser.Geom.Circle.Contains(circle, x, y),
    );
    scene.input.setDraggable(this.lens);
    this.lens.on('pointerover', () => {
      CursorManager.set('examine');
    });
    this.lens.on('pointerout', () => {
      CursorManager.set('default');
    });
    this.lens.on('drag', (_p: Phaser.Input.Pointer, dragX: number, dragY: number) => {
      this.moveLens(dragX - this.origin.x, dragY - this.origin.y);
    });
    this.lens.on('dragend', () => {
      this.autoFind();
    });
    this.root.add(this.lens);
    this.moveLens(this.lensAt.x, this.lensAt.y);

    if (ctx.alreadyUsed) {
      this.done = true;
      this.drawRing();
      if (finding.region) this.putAwayLens();
      ctx.commit();
      ctx.setAction(null);
    } else {
      ctx.say('Move the lens over the film. Press READ FILM.');
      ctx.setAction('READ FILM', () => {
        this.read();
      });
    }
  }

  private moveLens(x: number, y: number): void {
    this.lensAt = clampToFilm({ x, y });
    this.lens.setPosition(this.origin.x + this.lensAt.x, this.origin.y + this.lensAt.y);
  }

  /** Dropping or nudging the lens over the region finds it without a button press. */
  private autoFind(): void {
    const region = this.ctx.finding.region;
    if (this.done || !region) return;
    if (lensFindsRegion(this.lensAt, region)) this.finish();
  }

  /** READ FILM: finds the region if the lens is over it, or reads a film with nothing to find. */
  private read(): void {
    if (this.done) return;
    const region = this.ctx.finding.region;
    if (region && !lensFindsRegion(this.lensAt, region)) {
      this.ctx.say('Nothing odd under the lens. Look elsewhere.');
      return;
    }
    this.finish();
  }

  private finish(): void {
    this.done = true;
    this.drawRing();
    // The lens frame would cover the ring, so it is put away once the finding is made.
    if (this.ctx.finding.region) this.putAwayLens();
    if (this.ctx.commit()) {
      audioManager.play('sfx-xray');
      audioManager.play('sfx-clue', { delayMs: 380 });
    }
    this.ctx.setAction(null);
  }

  private putAwayLens(): void {
    this.lens.disableInteractive();
    this.lens.setVisible(false);
    CursorManager.set('default');
  }

  /** Dashed ring around the finding, drawn in code (never baked into the film). */
  private drawRing(): void {
    this.ring.clear();
    const region = this.ctx.finding.region;
    if (!region) return;
    const cx = this.origin.x + region.x;
    const cy = this.origin.y + region.y;
    const r = region.r + 4;
    const segments = 16;
    const draw = (width: number, colour: number): void => {
      this.ring.lineStyle(width, colour, 1);
      for (let i = 0; i < segments; i += 2) {
        this.ring.beginPath();
        this.ring.arc(cx, cy, r, (i / segments) * Math.PI * 2, ((i + 1) / segments) * Math.PI * 2);
        this.ring.strokePath();
      }
    };
    draw(4, PAL.ink);
    draw(2, PAL.yellow);
  }

  update(deltaMs: number): void {
    if (!this.done || !this.ctx.finding.region || reduceMotion()) return;
    // Stepped blink: on for 400 ms, off for 200 ms.
    this.blinkMs = (this.blinkMs + deltaMs) % 600;
    this.ring.setVisible(this.blinkMs < 400);
  }

  onArrow(dx: number, dy: number): void {
    this.moveLens(this.lensAt.x + dx * KEY_STEP, this.lensAt.y + dy * KEY_STEP);
    this.autoFind();
  }

  destroy(): void {
    CursorManager.set('default');
    this.root.destroy();
  }
}
