import type { PlanText } from '../../ui/paper/ShipPlan';

/** Lettering on the general arrangement drawn in the purser's notebook. */
export const planText: PlanText = {
  title: '새벽호 일반 배치도',
  decks: {
    3: '3층 · 특등 객실 · 전망',
    2: '2층 · 일반 여객',
    1: '1층 · 선원 · 관리',
    0: '차량 갑판',
  },
  bow: '선수',
  stern: '선미',
  cameraPrefix: 'CAM',
  lockers: '구명조끼함 A–D',
  crewOnly: '승무원 구역',
  watertightDoor: '방수문',
  scale: '약 20 m',
};
