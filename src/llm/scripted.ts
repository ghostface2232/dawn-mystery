import type {
  BrainStatus, DialogueBrain, InterrogationRequest, InterrogationResponse, SceneMemory, SceneRequest, SceneScript,
  TopicHint,
} from '../contracts/brain';
import { capText, MAX_INTERROGATION_CHARS, MAX_SCENE_LINE_CHARS, sceneTurnCount } from './protocol';

function normalize(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

/** The authored topic the purser's words fall under: the first one, in order, with a keyword in the utterance. */
export function matchTopic({ playerUtterance, topics }: InterrogationRequest): TopicHint | undefined {
  const utterance = normalize(playerUtterance);
  return topics.find(({ keywords }) =>
    keywords.some((keyword) => {
      const normalized = normalize(keyword);
      return normalized.length > 0 && utterance.includes(normalized);
    }));
}

export const scriptedStatus: BrainStatus = { mode: 'scripted', provider: 'scripted', model: null };

export class ScriptedBrain implements DialogueBrain {
  async status(): Promise<BrainStatus> {
    return { ...scriptedStatus };
  }

  async interrogate(request: InterrogationRequest): Promise<InterrogationResponse> {
    const hint = matchTopic(request) ?? request.topics.find(({ keywords }) => keywords.length === 0);
    const revealable = new Set(request.revealable.map(({ id }) => id));
    return {
      speech: capText(hint?.scriptedLine ?? request.character.publicStory, MAX_INTERROGATION_CHARS),
      poseState: hint?.poseState ?? 'neutral',
      revealedFactIds: [...new Set(hint?.revealsFactIds.filter((id) => revealable.has(id)))],
      detectedProbeIds: [],
      origin: 'scripted',
    };
  }

  async synthesizeScene(request: SceneRequest): Promise<SceneScript> {
    const turns: SceneScript['turns'] = [];
    const memories: SceneMemory[] = [];
    const firstTurn = new Map<string, number>();
    const limit = sceneTurnCount(request.turnCount);

    for (let line = 0; turns.length < limit; line++) {
      const previous = turns.length;
      for (const { character, scriptedLines } of request.participants) {
        const text = scriptedLines[line];
        if (!text?.trim()) continue;
        if (!firstTurn.has(character.id)) firstTurn.set(character.id, turns.length);
        turns.push({ speaker: character.id, text: capText(text, MAX_SCENE_LINE_CHARS), viaPhone: false });
        if (turns.length === limit) break;
      }
      if (turns.length === previous && request.participants.every(({ scriptedLines }) => line >= scriptedLines.length)) {
        break;
      }
    }

    for (const participant of request.participants) {
      const speaker = participant.character.id;
      const afterTurn = firstTurn.get(speaker);
      if (afterTurn === undefined) continue;
      const shareable = new Set(participant.inclinedToShare);
      for (const memory of participant.memories) {
        if (!shareable.has(memory.id)) continue;
        for (const { character: owner } of request.participants) {
          if (owner.id === speaker) continue;
          memories.push({
            owner: owner.id,
            afterTurn,
            source: 'hearsay',
            speaker,
            content: memory.content,
            quote: null,
            confidence: memory.confidence * 0.75,
            parentId: memory.id,
            topicIds: [...memory.topicIds],
          });
        }
      }
    }

    return { turns, memories, origin: 'scripted' };
  }
}
