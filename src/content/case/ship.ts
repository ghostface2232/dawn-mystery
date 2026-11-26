import type { Camera, LockerId, SpotId, Zone, ZoneId } from '../../contracts/sim';
const rooms: Record<ZoneId, { deck: number; label: string }> = {
  '301': { deck: 3, label: '301호' },
  '302': { deck: 3, label: '302호' },
  '303': { deck: 3, label: '303호' },
  '304': { deck: 3, label: '304호' },
  corridor: { deck: 3, label: '특등실 복도' },
  lounge: { deck: 3, label: '전망 라운지' },
  port: { deck: 3, label: '좌현 산책 갑판' },
  starboard: { deck: 3, label: '우현 산책 갑판' },
  stern: { deck: 3, label: '선미 전망대' },
  stairs: { deck: 3, label: '우현 비상계단' },
  landing: { deck: 2, label: '중앙 계단참' },
  store: { deck: 2, label: '무인 편의점' },
  karaoke: { deck: 2, label: '코인 노래방' },
  dorm: { deck: 2, label: '다인실' },
  'passage-port': { deck: 2, label: '좌현 외부 통로' },
  'passage-starboard': { deck: 2, label: '우현 외부 통로' },
  'crew-cabins': { deck: 1, label: '승무원 침실' },
  'crew-lounge': { deck: 1, label: '승무원 휴게실' },
  'crew-hall': { deck: 1, label: '승무원 복도' },
  'back-stair': { deck: 1, label: '선원 뒷계단' },
  office: { deck: 1, label: '사무장실' },
  server: { deck: 1, label: '순찰 서버실' },
  vehicle: { deck: 0, label: '차량 갑판' }
};
export const lockers = Array.from('ABCD').flatMap(row => [1, 2, 3, 4].map(n => `${row}-${n}` as LockerId));
const extras: Partial<Record<ZoneId, { id: SpotId; label: string }[]>> = {
  lounge: [{ id: 'booth', label: '라운지 칸막이 뒤' }, { id: 'central-entrance', label: '중앙 계단 입구' }],
  '301': [{ id: 'table', label: '서류 테이블' }, { id: 'bedside', label: '협탁' }, { id: 'lavatory', label: '화장실' }],
  corridor: [{ id: '301-gap', label: '301호 문 앞' }, { id: 'reader', label: '순찰 단말기' }],
  stern: [{ id: 'crew-end', label: '선미 작업 구역' }],
  landing: [{ id: 'rail-hide', label: '위층 난간 뒤' }, { id: 'pillar', label: '기둥 뒤' }, ...lockers.map(id => ({ id, label: id + ' 구명조끼함' }))],
  dorm: [{ id: '204', label: '204번 사물함' }, { id: 'dorm-curtain', label: '침상 커튼 뒤' }],
  vehicle: [{ id: 'truck', label: '자재 운반 트럭' }],
  store: [{ id: 'vending', label: '자판기' }, { id: 'store-aisle', label: '진열대 뒤' }],
  'crew-hall': [{ id: 'door', label: '유압 방수문' }],
  'passage-starboard': [{ id: 'rail', label: '우현 난간' }]
};
const cameras: Partial<Record<SpotId, Camera>> = {
  lounge: 1,
  'central-entrance': 1,
  landing: 2,
  store: 2,
  vending: 2,
  'passage-starboard': 3,
  'crew-hall': 4,
  door: 4
};
export const ship: Zone[] = Object.entries(rooms).map(([key, { deck, label }]) => {
  const id = key as ZoneId;
  return {
    id,
    label,
    deck,
    restricted: deck <= 1,
    exits: {},
    spots: ([{ id, label }, ...(extras[id] ?? [])] as { id: SpotId; label: string }[]).map(({ id: spot, label: name }) => ({
      id: spot,
      label: name,
      camera: cameras[spot],
      restricted: deck <= 1 || spot === 'crew-end',
      concealedFrom: spot === 'rail-hide' || spot === 'pillar' ? ['C-2', 'landing'] : spot === 'booth' ? ['lounge'] : spot === 'store-aisle' ? ['store'] : spot === 'dorm-curtain' ? ['dorm'] : []
    }))
  };
});
export function room(id: ZoneId) {
  return ship.find(z => z.id === id)!;
}
function connect(a: ZoneId, neighbors: ZoneId[], minutes = 1) {
  for (const b of neighbors) {
    room(a).exits[b] = minutes;
    room(b).exits[a] = minutes;
  }
}
connect('corridor', ['301', '302', '303', '304', 'lounge', 'starboard', 'port']);
connect('stern', ['starboard', 'port']);
connect('starboard', ['stairs']);
connect('stairs', ['passage-starboard']);
connect('lounge', ['landing'], 2);
connect('landing', ['dorm', 'store', 'karaoke', 'passage-port', 'passage-starboard', 'back-stair']);
connect('landing', ['crew-hall'], 2);
connect('back-stair', ['crew-lounge']);
connect('crew-hall', ['crew-cabins', 'crew-lounge', 'office', 'server', 'vehicle']);
