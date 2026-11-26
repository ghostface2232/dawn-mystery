import type { Place, GameMinute } from '../contracts/sim';
import { acoustics, buses, crossfade, random, signatures, transmission, unit, type Bus, type Voice } from './design';
import { isCue, strike, type Effect, type Sound } from './foley';
import { murmur, texture, type Texture } from './synthesis';

type Channel = Bus | 'master';
export interface Position {
  /** Distance in metres, left/right panorama and fraction of solid obstruction. */
  distance?: number;
  pan?: number;
  occlusion?: number;
}
function gain(context: BaseAudioContext, value: number, target?: AudioNode) {
  const node = context.createGain();
  node.gain.value = value;
  if (target) node.connect(target);
  return node;
}
function smooth(param: AudioParam, value: number, time: number, seconds = 0.06) {
  param.cancelAndHoldAtTime(time);
  param.linearRampToValueAtTime(value, time + seconds);
}
function filter(context: BaseAudioContext, cutoff: number, target: AudioNode) {
  const node = context.createBiquadFilter();
  node.frequency.value = cutoff;
  node.Q.value = 0.58;
  node.connect(target);
  return node;
}
function taper(param: AudioParam, time: number, entering: boolean, duration: number) {
  if (entering) param.setValueAtTime(0, time);
  else param.cancelAndHoldAtTime(time);
  for (let step = 1; step <= 16; step++) {
    const power = crossfade(step / 16);
    param.linearRampToValueAtTime(entering ? power.entering : power.leaving, time + duration * step / 16);
  }
}

export class AudioHost {
  readonly channels: Record<Bus, GainNode>;
  private readonly master: GainNode;
  private readonly visibility: GainNode;
  private readonly mask: GainNode;
  private readonly ducking: GainNode;
  private readonly dice;
  private readonly textures = new Map<Texture, AudioBuffer>();
  private readonly tails = new Map<number, AudioBuffer>();
  private readonly recordings = new Map<Effect, AudioBuffer[]>();
  private readonly voices = new Map<Voice, { source: AudioBufferSourceNode; level: GainNode; tone: BiquadFilterNode; scene?: string }>();
  private readonly scenes = new Map<string, number>();
  private place?: Place;
  private bed?: { sources: AudioScheduledSourceNode[]; level: GainNode; tone: BiquadFilterNode; start: number };
  private readonly score: GainNode;
  private readonly string: OscillatorNode;
  private readonly pedal: OscillatorNode;
  private readonly pulse: OscillatorNode;
  private tension = 0;
  private minute = 80;
  private onVisibility?: () => void;

  /** Inject OfflineAudioContext for deterministic renders. Live callers use unlock(). */
  constructor(readonly context: BaseAudioContext, seed = 301) {
    this.dice = random(seed);
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -5;
    limiter.knee.value = 1;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.18;
    const dc = filter(context, 18, limiter);
    dc.type = 'highpass';
    limiter.connect(context.destination);
    this.visibility = gain(context, 1, dc);
    this.master = gain(context, 0.8, this.visibility);
    this.ducking = gain(context, 1, this.master);
    this.channels = Object.fromEntries(buses.map(bus => [bus, gain(context, 1, bus === 'ui' ? this.master : this.ducking)])) as Record<Bus, GainNode>;
    this.mask = gain(context, 1, this.channels.ambience);
    this.score = gain(context, 0, this.channels.music);
    this.pedal = this.oscillator(73.416, this.score);
    this.string = this.oscillator(110.1, this.score);
    const tremolo = gain(context, 0.002);
    tremolo.connect(this.score.gain);
    this.pulse = this.oscillator(0.058, tremolo);
    this.setNight(80, 0);
  }

  static async unlock(seed = 301) {
    if (navigator.userActivation && !navigator.userActivation.isActive) throw Error('A user gesture is required.');
    const context = new AudioContext();
    try {
      await context.resume();
      const host = new AudioHost(context, seed);
      host.onVisibility = () => smooth(host.visibility.gain, document.hidden ? 0 : 1, context.currentTime, 0.025);
      host.onVisibility();
      await host.loadRecordings();
      document.addEventListener('visibilitychange', host.onVisibility);
      return host;
    } catch (error) {
      await context.close();
      throw error;
    }
  }

  async loadRecordings() {
    const { recordedEffects } = await import('./recordings');
    await Promise.all(Object.entries(recordedEffects).map(async ([name, files]) => {
      const decoded = await Promise.allSettled(files.map(async file => {
        const response = await fetch(import.meta.env.BASE_URL + 'assets/audio/' + file);
        if (!response.ok) throw Error('Missing audio file: ' + file);
        return this.context.decodeAudioData(await response.arrayBuffer());
      }));
      this.recordings.set(name as Effect, decoded.flatMap(take => take.status === 'fulfilled' ? [take.value] : []));
    }));
  }

  private oscillator(frequency: number, destination: AudioNode, time = this.context.currentTime) {
    const oscillator = this.context.createOscillator();
    oscillator.frequency.value = frequency;
    oscillator.connect(destination);
    oscillator.start(time);
    return oscillator;
  }

  private source(data: AudioBuffer, target: AudioNode, time: number, loop = false, speed = 1) {
    const source = this.context.createBufferSource();
    source.buffer = data;
    source.playbackRate.value = speed;
    source.loop = loop;
    source.connect(target);
    source.start(time);
    return source;
  }

  setListener(place: Place, time = this.context.currentTime) {
    if (this.place?.zone === place.zone && this.place.spot === place.spot) return;
    const previous = this.bed;
    const profile = acoustics(place);
    const cutoff = profile.sheltered ? 1250 : profile.exposed ? 9600 : 4900;
    this.place = { ...place };
    if (previous) {
      const age = Math.max(0, time - previous.start);
      const currentLevel = crossfade(age / 1.2).entering;
      previous.level.gain.cancelAndHoldAtTime(time);
      for (let step = 1; step <= 16; step++) {
        previous.level.gain.linearRampToValueAtTime(currentLevel * crossfade(step / 16).leaving, time + 1.2 * step / 16);
      }
      smooth(previous.tone.frequency, 420, time, 0.65);
      previous.sources.forEach(source => source.stop(time + 1.21));
    }
    const level = gain(this.context, 0, this.mask);
    const tone = filter(this.context, 480, level);
    this.reflections(tone, level, profile.echo);
    tone.frequency.setValueAtTime(480, time);
    tone.frequency.exponentialRampToValueAtTime(cutoff, time + 1.25);
    taper(level.gain, time, true, 1.2);
    const sources: AudioScheduledSourceNode[] = [];
    const add = (kind: Texture, volume: number, pan: number) => {
      let data = this.textures.get(kind);
      if (!data) {
        data = texture(this.context, kind, this.dice);
        this.textures.set(kind, data);
      }
      const stereo = this.context.createStereoPanner();
      stereo.pan.value = pan;
      stereo.connect(tone);
      const envelope = gain(this.context, volume, stereo);
      const modulation = gain(this.context, volume * 0.36);
      modulation.connect(envelope.gain);
      sources.push(this.oscillator(0.023 + this.dice() * 0.11, modulation, time));
      const source = this.source(data, envelope, time, true, 0.88 + this.dice() * 0.24);
      const drift = gain(this.context, 0.033);
      drift.connect(source.playbackRate);
      sources.push(source, this.oscillator(0.019 + 0.023 * this.dice(), drift, time));
    };
    const drive = gain(this.context, profile.engine, tone);
    sources.push(this.oscillator(37.3, drive, time), this.oscillator(74.92, gain(this.context, 0.24, drive), time));
    add('wash', profile.exposed ? 0.35 : profile.rain * 0.14 + 0.04, -0.48);
    add('rain', profile.rain * 0.32, 0.62);
    if (profile.exposed) add('wind', profile.room === 'stern' ? 0.34 : 0.23, -0.21);
    if (profile.room === 'dorm') add('breath', 0.087, 0.7);
    add('machinery', profile.fan * 0.28, -0.24);
    add('hull', profile.room === 'hold' ? 0.085 : 0.03, 0.38);
    if (profile.room === 'server' || profile.room === 'office' || profile.room === 'store') {
      const motor = gain(this.context, profile.room === 'server' ? 0.015 : 0.005, tone);
      sources.push(this.oscillator(profile.room === 'office' ? 120.4 : 179.2, motor, time));
      sources.push(this.oscillator(profile.room === 'server' ? 182.3 : 119.8, motor, time));
    }
    if (profile.crowd) {
      const crowd = filter(this.context, 730, tone);
      for (const voice of ['jung', 'seo', 'moon'] as const) {
        sources.push(this.source(murmur(this.context, voice, this.dice), gain(this.context, 0.09 * profile.crowd, crowd), time, true, 0.86 + this.dice() * 0.29));
      }
    }
    this.bed = { sources, level, tone, start: time };
  }

  setEavesdrop(scene: string, clarity: number, time = this.context.currentTime) {
    this.scenes.set(scene, unit(clarity));
    const path = transmission(clarity);
    smooth(this.mask.gain, path.masking, time);
    for (const voice of this.voices.values()) {
      if (voice.scene !== scene) continue;
      smooth(voice.tone.frequency, path.cutoff, time);
      smooth(voice.level.gain, 0.55 * path.gain, time);
    }
  }

  noticed(scene: string, time = this.context.currentTime) {
    for (const [id, voice] of this.voices) if (voice.scene === scene) this.stopMurmur(id, time);
    this.scenes.delete(scene);
    smooth(this.mask.gain, 1, time);
  }

  startMurmur(id: Voice, scene?: string, time = this.context.currentTime) {
    this.stopMurmur(id, time);
    const path = transmission(scene ? this.scenes.get(scene) ?? 1 : 1);
    const level = gain(this.context, 0, this.channels.voices);
    const tone = filter(this.context, path.cutoff, level);
    if (this.place) this.reflections(tone, level, acoustics(this.place).echo);
    const source = this.source(murmur(this.context, id, this.dice), tone, time, true);
    smooth(level.gain, 0.55 * path.gain, time, 0.025);
    this.voices.set(id, { source, tone, level, scene });
  }

  stopMurmur(id: Voice, time = this.context.currentTime) {
    const voice = this.voices.get(id);
    if (!voice) return;
    smooth(voice.level.gain, 0, time, 0.012);
    voice.source.stop(time + 0.013);
    this.voices.delete(id);
  }

  play(sound: Sound, position: Position | 'ui' = {}, time = this.context.currentTime) {
    const cue = isCue(sound);
    const takes = cue ? undefined : this.recordings.get(sound);
    const recorded = takes?.[Math.floor(this.dice() * takes.length)];
    const data = recorded ?? strike(this.context, sound, this.dice);
    const bus = this.channels[cue ? 'music' : position === 'ui' ? 'ui' : 'foley'];
    const spatial = position === 'ui' ? {} : position;
    const path = transmission(1, spatial.distance, spatial.occlusion);
    const stereo = this.context.createStereoPanner();
    stereo.pan.value = Math.max(-1, Math.min(1, spatial.pan ?? 0));
    stereo.connect(bus);
    const level = gain(this.context, 0, stereo);
    const scale = cue ? 0.13 : recorded ? 0.44 : 0.34;
    level.gain.setValueAtTime(0, time);
    level.gain.linearRampToValueAtTime(path.gain * scale, time + 0.004);
    level.gain.setTargetAtTime(0, time + Math.max(0.005, data.duration - 0.012), 0.003);
    const tone = filter(this.context, path.cutoff, level);
    if (this.place && position !== 'ui' && !cue) this.reflections(level, stereo, acoustics(this.place).echo);
    return this.source(data, tone, time);
  }

  footsteps(surface: 'carpet' | 'steel', movement: 'purser' | 'approaching' | 'leaving', steps = 5, time = this.context.currentTime) {
    const count = Math.min(32, Math.max(1, Math.floor(steps)));
    const side = this.dice() > 0.5 ? 1 : -1;
    let when = time;
    for (let step = 0; step < count; step++) {
      const progress = step / Math.max(1, count - 1);
      const distance = movement === 'purser' ? 0 : 1 + 9 * (movement === 'approaching' ? 1 - progress : progress);
      const pan = movement === 'purser' ? 0.12 * (step % 2 ? 1 : -1) : side * (0.16 + distance * 0.047);
      this.play(surface === 'carpet' ? 'step-carpet' : 'step-steel', { distance, pan, occlusion: distance / 26 }, when);
      when += 0.49 + this.dice() * 0.12;
    }
  }

  private reflections(send: AudioNode, target: AudioNode, wet: number) {
    // Early paths retain the distinct bulkhead returns. A decorrelated stereo
    // tail supplies the overlapping reflections of the larger steel spaces.
    for (const [index, delay] of [0.027, 0.057, 0.093].entries()) {
      const tap = this.context.createDelay();
      tap.delayTime.value = delay * (1 + wet * 9);
      send.connect(tap);
      tap.connect(filter(this.context, 3200 / (index + 1), gain(this.context, wet / (index + 1), target)));
    }
    if (wet < 0.05) return;
    let impulse = this.tails.get(wet);
    if (!impulse) {
      const rate = this.context.sampleRate;
      const decay = 0.09 + wet ** 1.6 * 9;
      impulse = this.context.createBuffer(2, Math.ceil(rate * decay), rate);
      const scatter = random(Math.round(10000 * wet));
      for (let ear = 0; ear < 2; ear++) {
        const data = impulse.getChannelData(ear);
        let diffuse = 0;
        for (let i = Math.floor(rate * 0.022); i < data.length; i++) {
          diffuse += 0.32 * (scatter() * 2 - 1 - diffuse);
          data[i] = diffuse * Math.exp(-6.9 * i / data.length);
        }
      }
      this.tails.set(wet, impulse);
    }
    const reverb = this.context.createConvolver();
    reverb.buffer = impulse;
    send.connect(reverb);
    reverb.connect(gain(this.context, wet * 0.68, target));
  }

  broadcast(time = this.context.currentTime) {
    this.play('microphone', {}, time);
    this.play('pa-chime', {}, time + 0.36);
    const speaker = filter(this.context, 2400, gain(this.context, 0.53, this.channels.voices));
    const telephone = filter(this.context, 480, speaker);
    telephone.type = 'highpass';
    const slap = this.context.createDelay();
    slap.delayTime.value = 0.137;
    speaker.connect(slap);
    slap.connect(gain(this.context, 0.21, this.channels.voices));
    this.source(murmur(this.context, 'purser', this.dice), telephone, time + 2);
  }

  setNight(minute: GameMinute, tension: number, time = this.context.currentTime) {
    this.minute = minute;
    this.tension = unit(tension);
    const urgency = unit((minute - 80) / 280) * 0.42 + this.tension * 0.58;
    smooth(this.score.gain, 0.003 + urgency * 0.007, time, 1.8);
    smooth(this.string.frequency, 110.1 + urgency * 6.38, time, 2);
    smooth(this.pulse.frequency, 0.058 + urgency * 0.38, time, 2);
  }

  setTension(value: number) { this.setNight(this.minute, value); }
  setTime(minute: GameMinute) { this.setNight(minute, this.tension); }
  setVolume(bus: Channel, value: number, time = this.context.currentTime) {
    smooth((bus === 'master' ? this.master : this.channels[bus]).gain, unit(value), time);
  }
  duck(amount = 0.35, time = this.context.currentTime) { smooth(this.ducking.gain, unit(amount), time); }
  restore(time = this.context.currentTime) { this.duck(1, time); }

  async dispose() {
    if (this.onVisibility) document.removeEventListener('visibilitychange', this.onVisibility);
    for (const id of Object.keys(signatures) as Voice[]) this.stopMurmur(id);
    this.bed?.sources.forEach(source => source.stop());
    for (const oscillator of [this.pedal, this.string, this.pulse]) oscillator.stop();
    if (this.context instanceof AudioContext && this.context.state !== 'closed') await this.context.close();
  }
}
