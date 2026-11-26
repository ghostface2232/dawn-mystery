import type { CharacterId, PoseState } from '../contracts/sim';

const poseIndex: Record<PoseState, number> = {
  neutral: 0, relieved: 0, defensive: 1, evasive: 2, nervous: 3, angry: 4, broken: 5,
};

export function Portrait({ who, pose = 'neutral' }: { who: CharacterId; pose?: PoseState }) {
  const index = poseIndex[pose];
  return <div aria-hidden="true" class="portrait" data-pose={pose} style={{
    backgroundImage: 'url(/assets/ui/' + who + '.webp)',
    backgroundPosition: (index % 3) * 50 + '% ' + Math.floor(index / 3) * 100 + '%',
  }} />;
}
