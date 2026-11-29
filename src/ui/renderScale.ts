/**
 * Sharp text on a 320×180 layout.
 *
 * Scenes are laid out in base units (320×180), but the canvas is rendered at a
 * whole multiple of that size and the camera is zoomed by the same factor.
 * Pixel art stays blocky; text is rasterised at screen resolution, so a normal
 * (non-pixel) font stays smooth and readable at small sizes.
 */
import Phaser from 'phaser';

export const BASE_SIZE = { width: 320, height: 180 } as const;

let factor = 1;

/** Canvas pixels per base unit. */
export function renderScale(): number {
  return factor;
}

export function setRenderScale(value: number): void {
  factor = Math.max(1, Math.floor(value));
}

function sharpenText(objects: Phaser.GameObjects.GameObject[]): void {
  for (const obj of objects) {
    if (obj instanceof Phaser.GameObjects.Text) obj.setResolution(factor);
    else if (obj instanceof Phaser.GameObjects.Container) sharpenText(obj.list);
  }
}

/** Call at the start of every scene that draws something. */
export function useBaseCamera(scene: Phaser.Scene): void {
  const apply = (): void => {
    scene.cameras.main.setZoom(factor).centerOn(BASE_SIZE.width / 2, BASE_SIZE.height / 2);
    sharpenText(scene.children.list);
  };
  apply();
  scene.scale.on(Phaser.Scale.Events.RESIZE, apply);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, apply);
  });
}
