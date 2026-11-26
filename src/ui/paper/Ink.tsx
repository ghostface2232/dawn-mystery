import type { ComponentChildren } from 'preact';
import { loop, line, seeded, thread } from './rough';
import type { Point } from './rough';

/**
 * SVG filters that make crisp vector text and lines behave like ink on paper:
 * the edge frays into the grain, the line wavers, and the density is uneven
 * along the stroke. Mounted once; referenced from paper.css by id.
 */
export function InkFilters() {
  return (
    <svg class="ink-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        {/* Fountain or ballpoint pen: slight waver, frayed edge, pooling. */}
        <filter id="ink-pen" x="-4%" y="-8%" width="108%" height="116%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="3" result="waver" />
          <feDisplacementMap in="SourceGraphic" in2="waver" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="wavered" />
          <feTurbulence type="fractalNoise" baseFrequency="0.95" numOctaves="2" seed="8" result="grain" />
          <feDisplacementMap in="wavered" in2="grain" scale="0.9" xChannelSelector="G" yChannelSelector="R" result="frayed" />
          <feGaussianBlur in="frayed" stdDeviation="0.22" result="soft" />
          <feTurbulence type="fractalNoise" baseFrequency="0.014 0.06" numOctaves="2" seed="5" result="flow" />
          <feColorMatrix in="flow" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.7 0 0 0 0.6" result="density" />
          <feComposite in="soft" in2="density" operator="in" />
        </filter>

        {/* Pencil: broken by the paper's tooth, lighter, no pooling. */}
        <filter id="ink-pencil" x="-4%" y="-8%" width="108%" height="116%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="11" result="waver" />
          <feDisplacementMap in="SourceGraphic" in2="waver" scale="1.4" xChannelSelector="R" yChannelSelector="G" result="wavered" />
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" seed="21" result="tooth" />
          <feColorMatrix in="tooth" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 2.4 0 0 -0.55" result="mask" />
          <feComposite in="wavered" in2="mask" operator="in" result="broken" />
          <feGaussianBlur in="broken" stdDeviation="0.18" />
        </filter>

        {/* Rubber stamp: blotchy coverage with bare patches, soft edge. */}
        <filter id="ink-stamp" x="-6%" y="-10%" width="112%" height="120%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="13" result="grain" />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.5" xChannelSelector="R" yChannelSelector="G" result="frayed" />
          <feTurbulence type="fractalNoise" baseFrequency="0.07 0.11" numOctaves="3" seed="29" result="blotch" />
          <feColorMatrix in="blotch" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 2.6 0 -0.5" result="coverage" />
          <feComposite in="frayed" in2="coverage" operator="in" result="patchy" />
          <feGaussianBlur in="patchy" stdDeviation="0.3" />
        </filter>

        {/* Printed or typed matter: dot gain and the faintest unevenness. */}
        <filter id="ink-print" x="-2%" y="-4%" width="104%" height="108%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="1" seed="17" result="grain" />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="0.55" xChannelSelector="R" yChannelSelector="G" result="frayed" />
          <feGaussianBlur in="frayed" stdDeviation="0.16" result="soft" />
          <feTurbulence type="fractalNoise" baseFrequency="0.02 0.3" numOctaves="1" seed="19" result="flow" />
          <feColorMatrix in="flow" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.5 0 0 0 0.72" result="density" />
          <feComposite in="soft" in2="density" operator="in" />
        </filter>

        {/* Drafting pen on a plan: steadier than handwriting, still alive. */}
        <filter id="ink-draft" x="-2%" y="-2%" width="104%" height="104%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="23" result="grain" />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="0.7" xChannelSelector="R" yChannelSelector="G" result="frayed" />
          <feGaussianBlur in="frayed" stdDeviation="0.14" result="soft" />
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="31" result="flow" />
          <feColorMatrix in="flow" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.6 0 0 0 0.66" result="density" />
          <feComposite in="soft" in2="density" operator="in" />
        </filter>

        {/* Fibrous paper for slips and prints that lie on top of the page. */}
        <filter id="paper-fibre" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.9 0.35" numOctaves="3" seed="41" result="fibre" />
          <feColorMatrix in="fibre" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.1 0" />
        </filter>
      </defs>
    </svg>
  );
}

/**
 * Text written by hand. Each word sits a hair off the line and leans its own
 * way, fixed by the seed, and the whole is revealed as if being written.
 */
export function Written({ text, seed, tool = 'pen', write = false }: {
  text: string;
  seed: string;
  tool?: 'pen' | 'pencil';
  write?: boolean;
}) {
  const random = seeded(seed);
  const words = text.split(/(\s+)/);
  return (
    <span class={'written ' + tool + (write ? ' writing' : '')} style={{ '--letters': text.length }}>
      {words.map((word) => {
        if (!word.trim()) return word;
        const lift = (random() - 0.5) * 0.11;
        const lean = (random() - 0.5) * 2.2;
        const squeeze = 1 + (random() - 0.5) * 0.05;
        return (
          <span class="word" style={{ transform: `translateY(${lift.toFixed(3)}em) rotate(${lean.toFixed(2)}deg) scaleX(${squeeze.toFixed(3)})` }}>
            {word}
          </span>
        );
      })}
    </span>
  );
}

/** A pen mark laid over its children: an underline, a ring, or a strike. */
export function Marked({ kind, seed, children }: {
  kind: 'underline' | 'ring' | 'strike';
  seed: string;
  children: ComponentChildren;
}) {
  const path = kind === 'ring'
    ? loop(50, 50, 51, 44, seed)
    : kind === 'strike'
      ? line([1, 54], [99, 46], seed, 2.5)
      : line([0, 92], [100, 90], seed, 2.5);
  return (
    <span class={'marked ' + kind}>
      {children}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={path} pathLength="1" />
      </svg>
    </span>
  );
}

/** Thread drawn taut between pins, with the shadow it casts on the page. */
export function Thread({ from, to, slack = 6 }: { from: Point; to: Point; slack?: number }) {
  const path = thread(from, to, slack);
  const shadow = thread([from[0] + 0.6, from[1] + 1.4], [to[0] + 0.6, to[1] + 1.4], slack + 0.8);
  return (
    <g class="thread">
      <path class="thread-shadow" d={shadow} />
      <path class="thread-line" d={path} pathLength="1" />
    </g>
  );
}

/** A pin pushed into the page, seen from above. */
export function Pin({ at }: { at: Point }) {
  return (
    <g class="pin" transform={`translate(${at[0]} ${at[1]})`}>
      <ellipse class="pin-shadow" cx="1.1" cy="1.6" rx="1.7" ry="1.1" />
      <circle class="pin-head" r="1.5" />
      <circle class="pin-glint" cx="-0.5" cy="-0.5" r="0.45" />
    </g>
  );
}

/** A rubber stamp impression: a ruled box with a short legend, set askew. */
export function Stamp({ label, seed, tone = 'ink' }: { label: string; seed: string; tone?: 'ink' | 'crimson' }) {
  const random = seeded(seed);
  const angle = (random() - 0.5) * 9;
  return (
    <span class={'stamp ' + tone} style={{ transform: `rotate(${angle.toFixed(1)}deg)` }}>
      {label}
    </span>
  );
}
