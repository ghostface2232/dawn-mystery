import { describe, it, expect } from 'vitest';
import type { CharacterId, DialogueBrain, InterrogationRequest, SceneRequest, SceneScript } from '../contracts/brain';
import type { Command, Report, SpotId, ZoneId } from '../contracts/sim';
import { exhibits } from '../content/case/evidence';
import { cast } from '../content/case/night';
import { privateAccount } from '../content/case/people';
import { createSimulation, loadSimulation } from './index';
class Brain implements DialogueBrain {
  interviews: InterrogationRequest[] = [];
  scenes: SceneRequest[] = [];
  async status() {
    return {
      mode: 'scripted' as const,
      provider: 'fake',
      model: null
    };
  }
  async interrogate(req: InterrogationRequest) {
    this.interviews.push(req);
    return {
      origin: 'scripted' as const,
      speech: req.revealable[0]?.text ?? req.character.claims[0]!,
      poseState: 'neutral' as const,
      revealedFactIds: [...req.revealable.map(f => f.id), 'forged'],
      detectedProbeIds: req.playerUtterance.includes('보관함') ? ['locker', 'locker', 'forged'] : ['forged']
    };
  }
  async synthesizeScene(req: SceneRequest): Promise<SceneScript> {
    this.scenes.push(req);
    const turns = Array.from({
      length: 6
    }, (_, i) => {
      const p = req.participants[i % req.participants.length]!;
      return {
        speaker: p.character.id,
        text: p.scriptedLines[0]!,
        viaPhone: false
      };
    });
    return {
      origin: 'scripted',
      turns,
      memories: turns.map((t, i) => ({
        owner: req.participants.find(p => p.character.id !== t.speaker)!.character.id,
        speaker: t.speaker,
        afterTurn: i,
        parentId: null,
        source: 'hearsay',
        content: t.text,
        quote: t.text,
        topicIds: [],
        confidence: .8
      }))
    };
  }
}
function bot(seed = 7, brain = new Brain(), saved?: string) {
  const sim = saved ? loadSimulation(saved, brain) : createSimulation(seed, brain);
  async function cmd(c: Command) {
    const e = await sim.command(c);
    expect(e.some(x => x.type === 'notice' && x.id === 'unavailable'), JSON.stringify(c)).toBe(false);
    return e;
  }
  const pos = (zone: ZoneId, spot?: SpotId) => cmd({
    type: 'position',
    zone,
    spot
  });
  const photo = async (id: string) => {
    await cmd({
      type: 'photo',
      id
    });
    return sim.snapshot().notebook.entries.at(-1)!.id;
  };
  async function inspect(id: string, take = true) {
    const o = sim.interactables.find(x => x.id === id)!;
    await pos(o.zone, o.spot);
    const events = await cmd({
      type: 'inspect',
      id
    });
    const result = events.filter(x => x.type === 'inspection').at(-1)!;
    if (!('id' in result)) throw new Error('Expected inspection');
    return take ? photo(result.id) : sim.snapshot().notebook.entries.at(-1)?.id ?? '';
  }
  async function talk(who: CharacterId) {
    const p = sim.snapshot().people[who];
    await pos(p.zone, p.spot);
    await cmd({
      type: 'interview',
      who
    });
  }
  const report = async (a: string, b: string, culprit = 'kang') => {
    await pos('office');
    const report: Report = {
      answers: {
        victim: 'baek',
        time: 'window',
        place: '301',
        cause: 'impact',
        culprit,
        removed: 'both',
        staging: 'drunk',
        motive: 'threat'
      },
      conduct: {
        yoon: 'account-4',
        seo: 'account-1',
        kang: 'account-5',
        moon: 'account-2',
        jung: 'account-0',
        lee: 'account-3'
      },
      evidence: [a, b]
    };
    await cmd({
      type: 'report',
      report
    });
    return sim.snapshot().verdict!;
  };
  async function bait() {
    await pos('office');
    await cmd({
      type: 'broadcast',
      text: '구명조끼 보관함을 점검합니다.'
    });
  }
  async function account(who: CharacterId, ...proof: string[]) {
    await talk(who);
    for (const id of proof) await cmd({
      type: 'present',
      id
    });
    if (who === 'moon') await cmd({
      type: 'promise'
    });
    const events = await cmd({
      type: 'ask',
      text: '당시 상황을 말씀해 주세요.'
    });
    const speech = events.find(e => e.type === 'speech')!;
    if (!('id' in speech)) throw new Error('Missing reply');
    expect(speech.text).toBe(privateAccount(who));
    await cmd({
      type: 'underline',
      id: speech.id
    });
  }
  async function otherAccounts() {
    await account('yoon', await inspect('gap'));
    await account('lee', await inspect('reader'), await inspect('log'));
    await account('jung');
  }
  return {
    sim,
    brain,
    cmd,
    pos,
    photo,
    inspect,
    talk,
    report,
    bait,
    account,
    otherAccounts
  };
}
describe('headless voyage', () => {
  it('solves A using the consented 00:15 photograph and the recovered pouch', async () => {
    const b = bot();
    const table = await b.inspect('table');
    await b.talk('seo');
    await b.cmd({
      type: 'present',
      id: table
    });
    await b.cmd({
      type: 'ask',
      text: '사진'
    });
    const photograph = await b.photo('seoPhoto'),
      pouch = await b.inspect('C-2');
    await b.account('kang', pouch);
    await b.otherAccounts();
    await b.account('moon', await b.inspect('cap'));
    expect((await b.report(photograph, pouch)).ending).toBe('perfect');
  });
  it('solves B with the unedited video and the unlisted truck box', async () => {
    const b = bot();
    await b.talk('moon');
    const edit = await b.photo('edited');
    await b.cmd({
      type: 'present',
      id: edit
    });
    await b.cmd({
      type: 'ask',
      text: '원본'
    });
    expect(b.brain.interviews.at(-1)!.revealable).toEqual([]);
    await b.cmd({
      type: 'promise'
    });
    await b.cmd({
      type: 'ask',
      text: '원본'
    });
    const video = await b.photo('original');
    await b.otherAccounts();
    await b.account('seo', await b.inspect('table'));
    const manifest = await b.inspect('manifest');
    await b.pos('office');
    while (b.sim.snapshot().now < 300) await b.cmd({
      type: 'wait'
    });
    const box = await b.inspect('box');
    await b.account('kang', video, manifest, box);
    expect((await b.report(box, video)).ending).toBe('perfect');
  });
  it('solves C by watching from the upper railing', async () => {
    const b = bot();
    await b.bait();
    await b.pos('landing', 'rail-hide');
    await b.sim.advance(10 * 12);
    const capture = b.sim.snapshot().notebook.entries.at(-1)!;
    expect(capture.text).toBe(exhibits.caught);
    const pouch = await b.photo('pouch');
    await b.account('kang', pouch);
    await b.otherAccounts();
    await b.account('seo', await b.inspect('table'));
    await b.account('moon', await b.inspect('cap'));
    expect((await b.report(pouch, capture.id)).ending).toBe('perfect');
  });
  it.each(['yoon', 'lee'])('misidentifies %s', async id => {
    expect((await bot().report('', '', id)).ending).toBe('misidentification');
  });
  it('requires proof and the other accounts for a complete verdict', async () => {
    expect((await bot().report('', '')).ending).toBe('insufficient');
  });
  it('freezes for dialogue input and times out at 06:00', async () => {
    const b = bot();
    await b.talk('lee');
    await b.sim.advance(9999);
    expect(b.sim.snapshot().now).toBe(80);
    await b.cmd({
      type: 'ask',
      text: '순찰'
    });
    expect(b.sim.snapshot().now).toBe(82);
    await b.cmd({
      type: 'endInterview'
    });
    await b.sim.advance(9999);
    expect(b.sim.snapshot()).toMatchObject({
      now: 360,
      verdict: {
        ending: 'timeout'
      }
    });
  });
  it('aborts at the vending machine when seen', async () => {
    const b = bot();
    await b.bait();
    await b.pos('landing');
    await b.sim.advance(24 * 12);
    await b.report('', '');
    const tracks = b.sim.voyage()!.tracks.kang;
    expect(tracks.some(f => f.t >= 80 && f.spot === 'vending')).toBe(true);
    expect(tracks.some(f => f.t >= 80 && f.spot === 'C-2')).toBe(false);
  });
  it('accepts independent evidence after a rumor triggers disposal', async () => {
    const b = bot();
    await b.talk('jung');
    await b.cmd({
      type: 'ask',
      text: '보관함 점검 소식 들으셨어요?'
    });
    await b.pos('office');
    let crossing:number|null=null;
    while(crossing===null && b.sim.snapshot().now<260){
      const events=await b.cmd({type:'wait'});
      if(events.some(e=>e.type==='notice' && e.camera===3))crossing=b.sim.snapshot().now;
    }
    expect(crossing).not.toBeNull();
    await b.cmd({type:'cctv',camera:3,t:crossing!});
    const record = b.sim.snapshot().notebook.entries.at(-1)!;
    const disturbance = await b.inspect('C-2');
    expect(b.sim.search(exhibits.disturbed!)).toHaveLength(1);
    expect(record.text).toBe(exhibits.cam3);
    expect((await b.report(record.id, disturbance)).ending).toBe('perfect');
    expect(b.sim.voyage()!.pouch).toBe('overboard');
    expect(b.sim.voyage()!.ledgers.kang.some(m => m.topicIds.includes('locker') && m.parentId)).toBe(true);
  });
  it('keeps sealed accounts out of both request shapes, even when directly quoted by the player', async () => {
    const b = bot();
    for (const id of cast) {
      await b.talk(id);
      await b.cmd({
        type: 'ask',
        text: privateAccount(id)
      });
      if (id !== 'jung') {
        const req = b.brain.interviews.at(-1)!;
        expect(req.revealable).toEqual([]);
        expect(JSON.stringify(req)).not.toContain(privateAccount(id));
      }
      expect(b.sim.snapshot().people[id].alertness).toBeLessThanOrEqual(1);
    }
    for (const req of b.brain.scenes) for (const id of cast.filter(id => id !== 'jung')) expect(JSON.stringify(req)).not.toContain(privateAccount(id));
  });
  it('only commits the first two turns of an interrupted scene', async () => {
    const b = bot();
    const sc = b.sim.snapshot().scenes[0]!;
    await b.cmd({
      type: 'interrupt',
      scene: sc.id,
      played: 2
    });
    await b.report('', '');
    const records = Object.values(b.sim.voyage()!.ledgers).flat().filter(m => m.id.startsWith('m'));
    expect(records).toHaveLength(2);
  });
  it('preserves the walking ratio across repeated one-second ticks',async()=>{
    const a=bot(), b=bot();
    for(let i=0;i<120;i++) await a.sim.advance(1);
    await b.sim.advance(120);
    expect(a.sim.snapshot().now).toBe(90);
    expect(await a.sim.checkpoint()).toBe(await b.sim.checkpoint());
  });
  it('removes escorts and isolated witnesses from new encounters',async()=>{
    const b=bot();await b.talk('jung');await b.cmd({type:'escort',who:'jung'});
    await b.pos('office');await b.cmd({type:'isolate',who:'jung'});await b.sim.advance(90*12);
    expect(b.brain.scenes.filter(sc=>sc.now>=90).every(sc=>sc.participants.every(p=>p.character.id!=='jung'))).toBe(true);
    expect(b.sim.snapshot().people.jung).toMatchObject({zone:'office',held:'isolate'});
  });
  it('keeps a single Lee exhibit or an unbacked accusation from unlocking an account', async () => {
    const b = bot();
    const record = await b.inspect('log');
    await b.talk('lee');
    await b.cmd({
      type: 'present',
      id: record
    });
    await b.cmd({
      type: 'ask',
      text: '순찰'
    });
    expect(b.brain.interviews.at(-1)!.revealable).toEqual([]);
    await b.talk('kang');
    await b.cmd({
      type: 'ask',
      text: '보관함에 숨긴 거죠?'
    });
    expect(b.brain.interviews.at(-1)!.revealable).toEqual([]);
    expect(b.sim.snapshot().people.kang.alertness).toBe(1);
  });
  it('lets a host play an authored scene while the provider is still generating', async () => {
    class Delayed extends Brain {
      override synthesizeScene(): Promise<SceneScript> {
        return new Promise(() => {});
      }
    }
    const b = bot(7, new Delayed());
    const sc = b.sim.snapshot().scenes[0]!;
    const hide = sc.place.zone === 'store' ? 'store-aisle' : sc.place.zone === 'lounge' ? 'booth' : 'dorm-curtain';
    await b.pos(sc.place.zone, hide);
    await b.sim.advance(24, 'scripted');
    expect(b.sim.snapshot().scenes.find(x => x.id === sc.id)?.played).toBe(0);
    const event = await b.sim.command({
      type: 'listen',
      scene: sc.id,
      clarity: 'low'
    }, 'scripted');
    expect(event[0]?.type).toBe('observation');
    await b.cmd({
      type: 'interrupt',
      scene: sc.id,
      played: 1
    });
  });
  it('keeps CAM 3 anonymous and permits notebook links to a false statement', async () => {
    const b = bot();
    await b.talk('kang');
    await b.cmd({
      type: 'ask',
      text: '밤새 어디 계셨어요?'
    });
    await b.cmd({
      type: 'underline',
      id: b.sim.snapshot().statements.at(-1)!.id
    });
    const lie = b.sim.snapshot().notebook.entries.at(-1)!.id;
    await b.pos('office');
    const events = await b.cmd({
      type: 'cctv',
      camera: 3,
      t: 36
    });
    const clip = events.find(e => e.type === 'footage');
    expect(clip).toMatchObject({
      frames: [{
        actor: null,
        band: 'indistinct'
      }],
      text: exhibits.ambiguous
    });
    const evidence = b.sim.snapshot().notebook.entries.at(-1)!.id;
    await b.cmd({
      type: 'pin',
      from: lie,
      to: evidence,
      tag: 'physical'
    });
    expect(b.sim.snapshot().notebook.links).toHaveLength(1);
  });
  it('seals the vehicle deck until five and preserves the unalarmed truck visit', async () => {
    const b = bot();
    expect(await b.sim.command({
      type: 'position',
      zone: 'vehicle'
    })).toMatchObject([{
      id: 'unavailable'
    }]);
    await b.pos('office');
    await b.sim.advance((311 - 80) * 12);
    await b.inspect('box');
    expect(b.sim.snapshot().possessions.some(x => x.id === 'pouch')).toBe(true);
    await b.report('', '');
    expect(b.sim.voyage()!.tracks.kang.some(f => f.t >= 300 && f.spot === 'truck')).toBe(true);
  });
  it('traces a rumor across three hops and resumes identically after save', async () => {
    const b = bot();
    await b.talk('jung');
    await b.cmd({
      type: 'ask',
      text: '보관함을 점검하려고 합니다.'
    });
    await b.pos('office');
    await b.sim.advance(40 * 12);
    const copy = bot(7, new Brain(), await b.sim.checkpoint());
    for (const game of [b, copy]) {
      await game.sim.advance(120 * 12);
      await game.report('', '');
    }
    expect(copy.sim.voyage()).toEqual(b.sim.voyage());
    const rows = Object.values(b.sim.voyage()!.ledgers).flat(),
      byId = new Map(rows.map(m => [m.id, m]));
    expect(rows.some(m => {
      let n = 0;
      while (m.parentId) {
        m = byId.get(m.parentId)!;
        n++;
      }
      return n >= 3 && m.speaker === 'purser';
    })).toBe(true);
  });
});
