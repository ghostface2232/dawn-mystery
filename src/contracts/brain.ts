/**
 * Seam between the simulation (src/sim) and the language layer (src/llm).
 *
 * The simulation owns truth and gating: it decides what a character may claim
 * or reveal at this moment and passes only that. The language layer owns
 * wording: it turns a request into speech and never learns a fact the request
 * does not carry. Neither side imports the other; both import this file.
 */

/** Minutes since 00:00 of the arrival day. Pre-midnight is negative (22:50 = -70). Play runs 80 (01:20) to 360 (06:00). */
export type GameMinute = number;

export type CharacterId = 'yoon' | 'seo' | 'kang' | 'moon' | 'jung' | 'lee';
/** 'baek' is the victim: he speaks only in memories of the hours before 01:20. */
export type SpeakerId = CharacterId | 'purser' | 'baek';

/** How the owner came to hold a memory. Shown to the player as [목격] / [전언] / [추측] / [방송] / [메시지]. */
export type SourceTag = 'witnessed' | 'hearsay' | 'inferred' | 'broadcast' | 'message';

export type PoseState = 'neutral' | 'defensive' | 'evasive' | 'nervous' | 'angry' | 'relieved' | 'broken';

/** One append-only ledger entry. Never summarized or rewritten; the ending's voyage log is built from these. */
export interface MemoryEntry {
  id: string;
  t: GameMinute;
  source: SourceTag;
  /** Who said it to the owner; null for something the owner saw or concluded alone. */
  speaker: SpeakerId | null;
  /** The owner's own understanding, possibly distorted. */
  content: string;
  /** Verbatim words heard or read, when there were any. */
  quote: string | null;
  /** 0..1 */
  confidence: number;
  /** The entry (in the speaker's ledger) this one was passed on from; lets a rumor be traced hop by hop. */
  parentId: string | null;
  topicIds: string[];
}

/** A character as they may be played right now. Already state-gated by the simulation. */
export interface CharacterSheet {
  id: CharacterId;
  name: string;
  age: number;
  role: string;
  /** Speech habits: register, dialect, verbal tics, sentence length. */
  voice: string;
  /** What they openly say about themselves and tonight. */
  publicStory: string;
  /** Statements they assert at the current stage, true or not. */
  claims: string[];
  /** Sensitive subjects and how to deflect each. Never contains the hidden fact itself. */
  deflections: string[];
  /** Current emotional state in a short phrase. */
  mood: string;
}

/** A fact the character is allowed to disclose at the current stage. */
export interface RevealableFact {
  /** All anchor groups must match, with alternatives within each group. */
  anchors?: string[][];
  id: string;
  text: string;
}

/** Something the simulation wants detected in the purser's words, e.g. a hint about the lockers. */
export interface Probe {
  id: string;
  description: string;
}

/** Authored fallback for play without a model: matched on keywords, in order. */
export interface TopicHint {
  id: string;
  keywords: string[];
  scriptedLine: string;
  poseState: PoseState;
  revealsFactIds: string[];
}

export interface PresentedEvidence {
  id: string;
  label: string;
  description: string;
}

export interface DialogueTurn {
  speaker: SpeakerId;
  text: string;
}

export interface InterrogationRequest {
  character: CharacterSheet;
  now: GameMinute;
  /** Where the talk happens, in words. */
  place: string;
  memories: MemoryEntry[];
  history: DialogueTurn[];
  playerUtterance: string;
  presented: PresentedEvidence[];
  revealable: RevealableFact[];
  probes: Probe[];
  topics: TopicHint[];
  /** Rules shared by every character, e.g. "say you did not notice rather than invent a detail". */
  commonRules: string[];
}

export interface InterrogationResponse {
  speech: string;
  poseState: PoseState;
  /** Subset of request.revealable ids. The language layer drops anything else. */
  revealedFactIds: string[];
  /** Subset of request.probes ids. */
  detectedProbeIds: string[];
  /** 'scripted' when no model answered. */
  origin: 'llm' | 'scripted';
}

export interface SceneParticipant {
  character: CharacterSheet;
  memories: MemoryEntry[];
  /** Ids of this participant's memories they are inclined to pass on in this scene. */
  inclinedToShare: string[];
  /** Authored lines for play without a model. */
  scriptedLines: string[];
}

export interface SceneRequest {
  now: GameMinute;
  place: string;
  /** Two or three characters who met with the purser out of sight. */
  participants: SceneParticipant[];
  /** Number of turns to write; six by default. */
  turnCount: number;
  commonRules: string[];
}

export interface SceneTurn {
  speaker: CharacterId;
  text: string;
  /** True when the line is typed on a phone (KakaoTalk / DM) rather than spoken. */
  viaPhone: boolean;
}

/** A memory a participant gains from the scene. Committed only if the scene played past `afterTurn`. */
export interface SceneMemory {
  owner: CharacterId;
  /** Index of the turn after which the owner holds this memory. */
  afterTurn: number;
  source: SourceTag;
  speaker: CharacterId;
  content: string;
  quote: string | null;
  confidence: number;
  /** Must be one of the speaker's memory ids from the request, or null. */
  parentId: string | null;
  topicIds: string[];
}

export interface SceneScript {
  turns: SceneTurn[];
  memories: SceneMemory[];
  origin: 'llm' | 'scripted';
}

export interface BrainCallOptions {
  signal?: AbortSignal;
  /** Called with speech text as it streams, when the provider streams. */
  /** Clear provisional speech from a discarded attempt. */
  onSpeechReset?: () => void;
  onSpeechDelta?: (delta: string) => void;
}

export interface BrainStatus {
  mode: 'llm' | 'scripted';
  provider: string;
  model: string | null;
}

/** Implemented by src/llm. Both calls always resolve: on any model failure they fall back to scripted output. */
export interface DialogueBrain {
  status(): Promise<BrainStatus>;
  interrogate(request: InterrogationRequest, options?: BrainCallOptions): Promise<InterrogationResponse>;
  synthesizeScene(request: SceneRequest, options?: BrainCallOptions): Promise<SceneScript>;
}
