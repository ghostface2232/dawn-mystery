import type { BrainStatus, CharacterId, GameMinute, MemoryEntry, PoseState, SpeakerId } from './brain';

export type { BrainStatus, CharacterId, GameMinute, MemoryEntry, PoseState, SpeakerId } from './brain';

/** A navigable ship compartment. Numeric names identify passenger cabins. */
export type ZoneId = '301' | '302' | '303' | '304' | 'corridor' | 'lounge' | 'port' | 'starboard' | 'stern' | 'stairs' | 'landing' | 'store' | 'karaoke' | 'dorm' | 'passage-port' | 'passage-starboard' | 'crew-cabins' | 'crew-lounge' | 'crew-hall' | 'back-stair' | 'office' | 'server' | 'vehicle';

/** A life-jacket locker on the deck-two landing. */
export type LockerId = `${'A' | 'B' | 'C' | 'D'}-${1 | 2 | 3 | 4}`;

/** A named position within a zone. The zone ID itself denotes its general floor area. */
export type SpotId = ZoneId | LockerId | 'rail-hide' | 'reader' | 'table' | 'bedside' | '301-gap' | 'crew-end' | '204' | 'pillar' | 'truck' | 'vending' | 'door' | 'rail' | 'lavatory' | 'booth' | 'store-aisle' | 'dorm-curtain' | 'central-entrance';

/** Monitor channel: lounge, lobby, side-deck entrance, or crew corridor, respectively. */
export type Camera = 1 | 2 | 3 | 4;

/** Ship position. */
export interface Place {
  /** Containing compartment. */
  zone: ZoneId;
  /** Anchor within that compartment. */
  spot: SpotId;
}

/** Authored spatial anchor. */
export interface Spot {
  /** Stable world mapping key. */
  id: SpotId;
  /** Korean location name. */
  label: string;
  /** Channel that sees this anchor; absent in blind spots. */
  camera?: Camera;
  /** Whether marked for crew use. */
  restricted: boolean;
  /** Anchors whose occupants cannot normally see this spot. */
  concealedFrom: SpotId[];
}

/** Static ship navigation and coverage. */
export interface Zone {
  /** World mapping key. */
  id: ZoneId;
  /** Korean compartment name. */
  label: string;
  /** Deck level, with zero for the vehicle deck. */
  deck: number;
  /** Whether access is normally restricted to crew. */
  restricted: boolean;
  /** Adjacent zones and walking cost in game minutes. */
  exits: Partial<Record<ZoneId, number>>;
  /** Position anchors within the zone. */
  spots: Spot[];
}

/** Track owner, including the victim and the player. */
export type Actor = CharacterId | 'baek' | 'purser';

/** Reflective markings on an outfit. */
export type Band = 'horizontal' | 'x' | 'none';

/** A trajectory sample that applies until the next sample for that actor. */
export interface Frame extends Place {
  /** Start of this pose and location. */
  t: GameMinute;
  /** Korean description of the action. */
  activity: string;
  /** Visible clothing description. */
  outfit: string;
  /** Physical pattern on the outfit. */
  band: Band;
}

/** Provenance of a monitor record. */
export interface CameraTime {
  /** Monitor channel. */
  id: Camera;
  /** Recorded time, distinct from lookup time. */
  t: GameMinute;
}

/** Player-selected notebook evidence. All statements use the same shape regardless of accuracy. */
export interface Entry {
  /** Notebook attachment ID. */
  id: string;
  /** Statement time for quotations, otherwise time of collection. */
  t: GameMinute;
  /** Method of collection. */
  kind: 'statement' | 'photo' | 'record' | 'overheard';
  /** Verbatim statement or observed Korean description. */
  text: string;
  /** Source of an audible or written statement. */
  speaker?: SpeakerId;
  /** Transcript row from which this entry was underlined. */
  statementId?: string;
  /** Recording that supplied this entry, when applicable. */
  camera?: CameraTime;
  /** Purser location when taking a photo or copying a record. */
  at?: Place;
}

/** Player-assigned link meaning: eyewitness, physical evidence, or hearsay. */
export type LinkTag = 'witness' | 'physical' | 'hearsay';

/** A player-made association. */
export interface NotebookLink {
  /** First notebook entry ID. */
  from: string;
  /** Second, distinct entry ID. */
  to: string;
  /** Interpretation chosen by the player. */
  tag: LinkTag;
}

/** Collected evidence and associations. */
export interface Notebook {
  /** Entries in collection order. */
  entries: Entry[];
  /** Pins drawn by the purser. */
  links: NotebookLink[];
}

/** Answers submitted at the office desk. */
export interface Report {
  /** Part-one slot IDs mapped to selected option IDs. */
  answers: Record<string, string>;
  /** Two notebook IDs attached as corroboration. */
  evidence: [string, string];
  /** Part-two conduct option selected for each character. */
  conduct: Partial<Record<CharacterId, string>>;
}

/** Final disposition of the case. */
export type Ending = 'perfect' | 'insufficient' | 'misidentification' | 'timeout';

/** Immutable result after submission or arrival. */
export interface Verdict {
  /** Ending branch. */
  ending: Ending;
  /** Whether the incident and its evidence were fully established. */
  part1: boolean;
  /** Whether all six conduct matches were correct. */
  part2: boolean;
}

/** One node in a chain of transmissions. */
export interface RumorTree {
  /** Memory ledger entry ID. */
  id: string;
  /** Character whose ledger contains this entry. */
  owner: CharacterId;
  /** Later entries derived from this one. */
  children: RumorTree[];
}

/** A localised selectable value. */
export interface Option {
  /** Stable selection ID. */
  id: string;
  /** Korean display text. */
  label: string;
}

/** Evidence family disclosed after the ending. */
export interface EvidenceGroup extends Option {
  /** Tags associated with this family. */
  objectTags: string[];
  /** Collected entries in this family. */
  notebookIds: string[];
}

/** Ending-only reconstruction. */
export interface VoyageLog {
  /** Full trajectories before and during play. */
  tracks: Record<Actor, Frame[]>;
  /** Complete chronological memory of each witness. */
  ledgers: Record<CharacterId, MemoryEntry[]>;
  /** Roots of the provenance forest. */
  rumors: RumorTree[];
  /** Reconciled evidence families. */
  evidence: EvidenceGroup[];
  /** Final disposition of the leather pouch. */
  pouch: 'C-2' | 'carried' | 'recovered' | 'overboard';
}

/** One transcript turn. */
export interface Statement {
  /** ID accepted by underline. */
  id: string;
  /** Who spoke. */
  speaker: SpeakerId;
  /** Words actually spoken or typed. */
  text: string;
  /** Time at the start of the question. */
  t: GameMinute;
}

/** Current position and social state. */
export interface CharacterPosition extends Frame {
  /** Number of validated probes detected. */
  alertness: number;
  /** Whether the purser has removed the character from encounters. */
  held: 'escort' | 'isolate' | null;
}

/** Public status of a scheduled conversation. */
export interface Encounter {
  /** Scene handle accepted by listen and interrupt. */
  id: string;
  /** Location of the group. */
  place: Place;
  /** Two or three speakers. */
  participants: CharacterId[];
  /** Turns already committed, counted from zero. */
  played: number;
  /** Whether generated lines are ready. */
  ready: boolean;
}

/** Detached current host view. */
export interface Snapshot {
  /** Current game clock. */
  now: GameMinute;
  /** Player position. */
  purser: Place;
  /** Current live actor state. */
  people: Record<CharacterId, CharacterPosition>;
  /** Current interviewee, or null during exploration. */
  interview: CharacterId | null;
  /** Only this interview session, including both speakers; empty outside dialogue. */
  history: Statement[];
  /** Evidence collected during this run. */
  notebook: Notebook;
  /** Complete interview transcript across sessions. */
  statements: Statement[];
  /** Exposed items at the current place. */
  exhibits: Option[];
  /** Evidence carried by the purser. */
  possessions: Option[];
  /** Conversations still in progress. */
  scenes: Encounter[];
  /** Final judgement when the run has ended. */
  verdict: Verdict | null;
  /** True from 05:00 onwards. */
  vehicleOpen: boolean;
}

/** Walk to an adjacent zone, charging its travel time. */
export interface MoveCommand {
  /** Selects this operation. */
  type: 'move';
  /** Destination, subject to the vehicle seal. */
  zone: ZoneId;
  /** Destination anchor; defaults to the general floor. */
  spot?: SpotId;
}

/** Apply an authoritative host position without charging travel time. */
export interface PositionCommand {
  /** Selects this operation. */
  type: 'position';
  /** Destination, subject to the vehicle seal. */
  zone: ZoneId;
  /** Destination anchor; defaults to the general floor. */
  spot?: SpotId;
}

/** Update host perception overrides before the next simulation step. */
export interface PerceptionCommand {
  /** Selects this operation. */
  type: 'perception';
  /** Which characters can see the purser. */
  visible?: Partial<Record<CharacterId, boolean>>;
  /** Noise level from zero to one. */
  noise?: number;
  /** Actor being visibly followed, or null to stop. */
  tailing?: CharacterId | null;
  /** Whether the purser is observing the current vantage. */
  watching?: boolean;
}

/** Start a session with a character in the same zone. */
export interface InterviewCommand {
  /** Selects this operation. */
  type: 'interview';
  /** Affected character. */
  who: CharacterId;
}

/** Have a co-located character accompany the purser. */
export interface EscortCommand {
  /** Selects this operation. */
  type: 'escort';
  /** Affected character. */
  who: CharacterId;
}

/** Remove a co-located character from the schedule in a private interview room. */
export interface IsolateCommand {
  /** Selects this operation. */
  type: 'isolate';
  /** Affected character. */
  who: CharacterId;
}

/** Return a held character to the schedule. */
export interface ReleaseCommand {
  /** Selects this operation. */
  type: 'release';
  /** Affected character. */
  who: CharacterId;
}

/** Close the current interview and resume walking time. */
export interface EndInterviewCommand {
  /** Selects this operation. */
  type: 'endInterview';
}

/** Promise Moon discretion during her interview. */
export interface PromiseCommand {
  /** Selects this operation. */
  type: 'promise';
}

/** Wait in the office for up to thirty minutes or a movement notice. */
export interface WaitCommand {
  /** Selects this operation. */
  type: 'wait';
  until?: GameMinute;
}

/** Send one question during an interview for two game minutes. */
export interface AskCommand {
  /** Selects this operation. */
  type: 'ask';
  /** Exact player-authored words. */
  text: string;
}

/** Transmit from the office to every ledger for five game minutes. */
export interface BroadcastCommand {
  /** Selects this operation. */
  type: 'broadcast';
  /** Exact player-authored words. */
  text: string;
}

/** Show a notebook entry to the current interviewee. */
export interface PresentCommand {
  /** Selects this operation. */
  type: 'present';
  /** Notebook entry ID. */
  id: string;
}

/** Copy any transcript row into the notebook. */
export interface UnderlineCommand {
  /** Selects this operation. */
  type: 'underline';
  /** Transcript row ID. */
  id: string;
}

/** Photograph a visible object, displayed exhibit or possession. */
export interface PhotoCommand {
  /** Selects this operation. */
  type: 'photo';
  /** Object tag ID. */
  id: string;
}

/** Investigate a local interactable and pay its listed time cost. */
export interface InspectCommand {
  /** Selects this operation. */
  type: 'inspect';
  /** Interactable ID. */
  id: string;
}

/** Look up a recorded frame in the office. */
export interface CctvCommand {
  /** Selects this operation. */
  type: 'cctv';
  /** Monitor channel. */
  camera: Camera;
  /** Recorded time from departure preparations through the present. */
  t: GameMinute;
}

/** Play the next turn of a scene in the current zone. */
export interface ListenCommand {
  /** Selects this operation. */
  type: 'listen';
  /** Active scene ID. */
  scene: string;
  /** Low clarity returns a keyword; high clarity returns the line. */
  clarity: 'low' | 'high';
}

/** End a scene and commit only turns actually played. */
export interface InterruptCommand {
  /** Selects this operation. */
  type: 'interrupt';
  /** Active scene ID. */
  scene: string;
  /** Total completed turns, including those already committed. */
  played: number;
}

/** Connect two different notebook entries. */
export interface PinCommand {
  /** Selects this operation. */
  type: 'pin';
  /** First entry ID. */
  from: string;
  /** Second entry ID. */
  to: string;
  /** Player-selected relationship. */
  tag: LinkTag;
}

/** Submit a final report from the office before arrival. */
export interface ReportCommand {
  /** Selects this operation. */
  type: 'report';
  /** Completed form and supporting entries. */
  report: Report;
}

/** Accepted host input variants. */
export type Command = MoveCommand
  | PositionCommand
  | PerceptionCommand
  | InterviewCommand
  | EscortCommand
  | IsolateCommand
  | ReleaseCommand
  | EndInterviewCommand
  | PromiseCommand
  | WaitCommand
  | AskCommand
  | BroadcastCommand
  | PresentCommand
  | UnderlineCommand
  | PhotoCommand
  | InspectCommand
  | CctvCommand
  | ListenCommand
  | InterruptCommand
  | PinCommand
  | ReportCommand;

/** Feedback with a stable local reference and Korean text. */
interface TextEvent {
  /** Notice code, exposed object tag, scene ID, or transcript row ID, respectively. */
  id: string;
  /** Localised feedback or words actually heard. */
  text: string;
}

/** Emitted for operational feedback, a rejected action, or notable movement during a wait. */
export interface NoticeEvent extends TextEvent {
  /** Identifies an operational notice. */
  type: 'notice';
  /** Camera responsible for a movement alert. */
  camera?: Camera;
}

/** Emitted when an inspection or negotiated handover exposes something the purser can photograph. */
export interface InspectionEvent extends TextEvent {
  /** Identifies an exposed exhibit. */
  type: 'inspection';
}

/** Emitted for a played eavesdropping turn, with text limited by reported clarity. */
export interface ObservationEvent extends TextEvent {
  /** Identifies the purser's observation. */
  type: 'observation';
  viaPhone: boolean;
}

/** Emitted for a spoken interview reply or an immediate reaction to presented evidence. */
export interface SpeechEvent extends TextEvent {
  /** Identifies an underlineable reply. */
  type: 'speech';
  /** Expression for the character actor and audio host. */
  pose: PoseState;
}

/** Text-bearing results from the purser's inputs. */
export type MessageEvent = NoticeEvent | InspectionEvent | ObservationEvent | SpeechEvent;

/** What the CCTV channel resolves at the sampled moment. */
export interface FootageFrame extends Place {
  /** Recorded time. */
  t: GameMinute;
  /** Visible movement description. */
  activity: string;
  /** Readable clothing description. */
  outfit: string;
  /** Observable pattern after camera degradation. */
  band: Band | 'indistinct';
  /** Identity if the camera resolves it. */
  actor: Actor | null;
}

/** Returned by a completed CCTV lookup. */
export interface FootageEvent {
  /** Identifies a monitor result. */
  type: 'footage';
  /** Selected channel. */
  camera: Camera;
  /** Recorded time. */
  t: GameMinute;
  /** Visible actors only. */
  frames: FootageFrame[];
  /** Korean description of the recording. */
  text: string;
}

/** Emitted once on submission or arrival. */
export interface EndingEvent {
  /** Identifies final judgement. */
  type: 'ending';
  /** Determined outcome. */
  verdict: Verdict;
}

/** Results in simulation order. */
export type Event = MessageEvent | FootageEvent | EndingEvent;

/** Published interaction and cost before committing. */
export interface Inspectable extends Option, Place {
  /** Precision search cost in game minutes. */
  minutes: number;
}

/** Localised report form definition. */
export interface ReportField extends Option {
  /** Selects a part-one answer, notebook evidence attachment, or part-two conduct match. */
  target: 'answer' | 'evidence' | 'conduct';
  /** Person being matched on a conduct row. */
  character?: CharacterId;
  /** Korean instruction for this field. */
  description: string;
  /** Static choices; evidence fields instead accept notebook IDs. */
  options: Option[];
}

/** Choose generated dialogue or immediate authored playback. */
export type ScenePlayback = 'generated' | 'scripted';

/** Headless host facade. Snapshot values may be retained without observing later mutations. */
export interface Simulation {
  /** Static deck and navigation catalogue. */
  readonly ship: Zone[];
  /** Investigation targets with their costs. */
  readonly interactables: Inspectable[];
  /** Answer option groups keyed by form slot. */
  readonly reportSlots: Record<string, Option[]>;
  /** Ordered Korean form labels, instructions and options. */
  readonly reportFields: ReportField[];
  /** Query the configured dialogue provider and current fallback mode. */
  brainStatus(): Promise<BrainStatus>;
  /** Read the current detached host view. */
  snapshot(): Snapshot;
  /** Apply input in order and return resulting feedback. */
  command(command: Command, scenePlayback?: ScenePlayback): Promise<Event[]>;
  /** Advance walking time; dialogue pauses the clock. */
  advance(realSeconds: number, scenePlayback?: ScenePlayback): Promise<Event[]>;
  /** Find notebook text containing the query. */
  search(query: string): Entry[];
  /** Return the ending reconstruction only after judgement. */
  voyage(): VoyageLog | null;
  /** Serialize the last completed input. */
  save(): string;
  /** Capture the last completed command and materialize outstanding scenes. */
  checkpoint(): Promise<string>;
}
