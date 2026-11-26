import type { CharacterId, PoseState } from '../../../contracts/brain';

export interface CaseFact {
  anchors: string[][];
  id: string;
  text: string;
  topic: string;
  onlyWhenAsked?: boolean;
}

/** Alternatives are ORed; all evidence within one alternative must be present. */
type UnlockRule = { evidence: string[] } | { relevantQuestions: number } | { pressure: true };

export interface InterviewStage {
  unlock?: UnlockRule[];
  onlyWhenAsked?: boolean;
  retracts?: string[];
  name: string;
  mood: string;
  pose: PoseState;
  alertPose: PoseState;
  tense: string;
  claims: string[];
  deflections: Record<string, string>;
  facts: CaseFact[];
  answers: Record<string, string>;
}

export interface Person {
  id: CharacterId;
  name: string;
  age: number;
  role: string;
  voice: { register: string; length: string; habit: string; samples: string[] };
  aboard: string;
  goal: string;
  openingConcern: string;
  fear: string;
  relationships: Partial<Record<CharacterId | 'baek', string>>;
  answers: Record<string, string>;
  stages: InterviewStage[];
}
