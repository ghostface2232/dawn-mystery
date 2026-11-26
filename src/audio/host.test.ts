import { describe, expect, it, vi } from 'vitest';
import { AudioHost } from './host';

class TestParameter {
  value = 0;
  cancelAndHoldAtTime = vi.fn();
  linearRampToValueAtTime = vi.fn();
}

class TestNode {
  readonly outputs: TestNode[] = [];
  readonly gain = new TestParameter();
  readonly frequency = new TestParameter();
  readonly Q = new TestParameter();
  start = vi.fn();
  connect(target: TestNode) { this.outputs.push(target); }
}

function wire() {
  const limiter = Object.assign(new TestNode(), {
    threshold: new TestParameter(), knee: new TestParameter(), ratio: new TestParameter(),
    attack: new TestParameter(), release: new TestParameter(),
  });
  const context = {
    currentTime: 2,
    destination: new TestNode(),
    createOscillator: () => new TestNode(),
    createGain: () => new TestNode(),
    createBiquadFilter: () => new TestNode(),
    createDynamicsCompressor: () => limiter,
  };
  const host = new AudioHost(context as unknown as BaseAudioContext);
  const channel = (bus: keyof typeof host.channels) => host.channels[bus] as unknown as TestNode;
  return { host, limiter, context, channel };
}

describe('AudioHost routing', () => {
  it('ducks world buses together and leaves the notebook audible', () => {
    const { host, channel } = wire();
    const world = channel('ambience').outputs[0]!;
    for (const bus of ['music', 'voices', 'foley'] as const) {
      expect(channel(bus).outputs[0]).toBe(world);
    }
    expect(channel('ui').outputs[0]).toBe(world.outputs[0]);
    host.duck(0.24);
    expect(world.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.24, 2.06);
    host.restore();
    expect(world.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(1, 2.06);
  });

  it('ramps user volume independently and sends the master through the limiter', () => {
    const { host, context, channel, limiter } = wire();
    host.setVolume('foley', -1);
    expect(channel('foley').gain.linearRampToValueAtTime).toHaveBeenCalledWith(0, 2.06);
    expect(channel('ambience').gain.linearRampToValueAtTime).not.toHaveBeenCalled();
    const master = channel('ui').outputs[0]!;
    host.setVolume('master', 2);
    expect(master.gain.linearRampToValueAtTime).toHaveBeenCalledWith(1, 2.06);
    expect(master.outputs[0]!.outputs[0]!.outputs[0]).toBe(limiter);
    expect(limiter.outputs).toEqual([context.destination]);
    expect(limiter.threshold.value).toBeLessThan(0);
  });
});
