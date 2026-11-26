import type { Actor, Camera, FootageFrame, Frame, Simulation } from '../contracts/sim';
import { figures, sceneAt } from './scenery';
import type { UiHost } from '../ui/host';
import evidenceArt from '../content/scenes/evidence.json';

export function exhibitPlate(sim: Simulation, target?: string) {
  // A search keeps its public item ID after the key opens the truck box.
  const id = target === 'box' && JSON.parse(sim.save()).truckOpened ? 'openedBox' : target;
  return evidenceArt.find(row => row.id === id)?.plate;
}

const images = new Map<string, Promise<HTMLImageElement>>();
function image(url: string) {
  let loaded = images.get(url);
  if (!loaded) {
    const img = new Image();
    img.src = url;
    loaded = img.decode().then(() => img);
    images.set(url, loaded);
  }
  return loaded;
}

// The simulation exposes a priced recording command. Scrubbing samples the same
// saved trajectories without entering evidence or charging another lookup.
function recorded(sim: Simulation, camera: Camera, time: number): FootageFrame[] {
  const { tracks } = JSON.parse(sim.save()) as { tracks: Record<Actor, Frame[]> };
  return (Object.keys(tracks) as Actor[]).flatMap(actor => {
    const frame = tracks[actor].findLast(frame => frame.t <= time);
    if (!frame) return [];
    const zone = sim.ship.find(zone => zone.id === frame.zone);
    if (zone?.spots.find(spot => spot.id === frame.spot)?.camera !== camera) return [];
    if (camera === 3 && Math.floor(time) === 36 && actor === 'kang')
      return [{ ...frame, actor: null, band: 'indistinct' } as FootageFrame];
    return [{ ...frame, actor }];
  });
}

const thresholds = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function dither(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const pixels = ctx.getImageData(0, 0, width, height);
  const bytes = pixels.data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (bytes[i]! > bytes[i + 2]! + 60) continue;
      const luminance = bytes[i]! * .299 + bytes[i + 1]! * .587 + bytes[i + 2]! * .114;
      const lit = luminance * 1.3 > (thresholds[(y % 4) * 4 + x % 4]! + .5) * 16;
      bytes[i] = bytes[i + 1] = bytes[i + 2] = lit && y % 5 !== 0 ? 217 : 21;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

export function frameRenderer(simulation: () => Simulation, framed: (target: string | null) => void): UiHost['mountFrame'] {
  return (slot, channel, time, footage, target) => {
    const sim = simulation();
    const place = sim.snapshot().purser;
    const { plate, view } = sceneAt(place);
    const monitor = typeof channel === 'number';
    if (!monitor) framed(null);
    const exhibit = exhibitPlate(sim, channel === 'original' ? 'original' : target);
    const url = monitor ? '/assets/ui/cam-' + channel + '.webp' : exhibit ?? plate;
    const canvas = document.createElement('canvas');
    canvas.width = monitor ? 320 : channel === 'original' ? 1920 : 1280;
    canvas.height = canvas.width * 9 / 16;
    slot.append(canvas);
    let active = true;
    async function paint() {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const still = await image(url);
      const { width, height } = canvas;
      const at = target && !exhibit ? view.objects[target] : undefined;
      const zoom = channel === 'original' ? 1 + Math.min(8, Math.max(0, (time - 36) * 60)) * .008 : at ? 1.6 : 1;
      const ratio = Math.min(still.width / width, still.height / height) / zoom;
      const sw = width * ratio;
      const sh = height * ratio;
      const sx = Math.max(0, Math.min(still.width - sw, still.width * (at?.[0] ?? 50) / 100 - sw / 2));
      const sy = Math.max(0, Math.min(still.height - sh, still.height * (at?.[1] ?? 50) / 100 - sh / 2));
      if (!active) return;
      ctx.drawImage(still, sx, sy, sw, sh, 0, 0, width, height);
      if (target === 'log' || target === 'manifest') {
        const entry = sim.snapshot().notebook.entries.findLast(entry => entry.kind === 'record' && entry.at?.zone === place.zone);
        if (entry) {
          const paper = target === 'manifest';
          ctx.font = paper ? '22px Batang' : '20px Galmuri';
          ctx.fillStyle = paper ? '#202320' : '#d4dfd8';
          const left = width * (paper ? .54 : .22);
          let y = height * (paper ? .34 : .28);
          let line = '';
          for (const word of entry.text.split(/\s+/)) {
            if (line && ctx.measureText(line + ' ' + word).width > width * .28) {
              ctx.fillText(line, left, y);
              y += 30;
              line = '';
            }
            line += (line ? ' ' : '') + word;
          }
          ctx.fillText(line, left, y);
        }
      }
      if (typeof channel === 'number') {
        const frames = footage?.frames ?? recorded(sim, channel, time);
        for (const [index, frame] of frames.entries()) {
          const generic = !frame.actor || frame.actor === 'baek' || frame.actor === 'purser';
          const figure = await image(figures[frame.actor && frame.actor in figures ? frame.actor as keyof typeof figures : 'lee'].plate);
          if (!active) return;
          const x = frame.band === 'indistinct' ? width - 28 : 45 + index * 43;
          const y = 74 + index % 2 * 12;
          ctx.filter = generic ? 'brightness(0.12) blur(1px)' : 'brightness(.65)';
          ctx.drawImage(figure, x, y, 36, 59);
          ctx.filter = 'none';
          if (frame.band !== 'none') {
            ctx.strokeStyle = '#edbc39';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x + 11, y + 17);
            ctx.lineTo(x + 24, y + (frame.band === 'horizontal' ? 17 : frame.band === 'x' ? 27 : 19));
            if (frame.band === 'x') {
              ctx.moveTo(x + 24, y + 17);
              ctx.lineTo(x + 11, y + 27);
            }
            ctx.stroke();
          }
        }
        dither(ctx, width, height);
      }
      if (!monitor) framed(target ?? null);
      canvas.dataset.ready = 'true';
    }
    void paint().catch(console.error);
    return () => { active = false; canvas.remove(); };
  };
}
