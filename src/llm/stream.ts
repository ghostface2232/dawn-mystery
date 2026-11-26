import { MAX_COMPLETION_CHARS, MAX_INTERROGATION_CHARS } from './protocol';

async function* lines(response: Response): AsyncGenerator<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Missing response body');
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const chunk = await reader.read();
      buffer += decoder.decode(chunk.value, { stream: !chunk.done });
      let newline = buffer.indexOf('\n');
      while (newline !== -1) {
        yield buffer.slice(0, newline).replace(/\r$/, '');
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf('\n');
      }
      if (buffer.length > MAX_COMPLETION_CHARS * 8) throw new Error('Response frame too large');
      if (chunk.done) break;
    }
    if (buffer) yield buffer;
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function* readFrames<T>(response: Response): AsyncGenerator<T> {
  if (!response.ok) throw new Error('Completion HTTP error ' + response.status);
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    yield await response.json() as T;
    return;
  }
  if (!contentType.includes('text/event-stream')) {
    for await (const line of lines(response)) {
      if (line.trim()) yield JSON.parse(line) as T;
    }
    return;
  }
  let event = '';
  for await (const line of lines(response)) {
    if (line.startsWith('data:')) {
      event += line.slice(5).replace(/^ /, '') + '\n';
      if (event.length > MAX_COMPLETION_CHARS * 8) throw new Error('Event too large');
    } else if (!line && event) {
      if (event.trim() === '[DONE]') return;
      yield JSON.parse(event) as T;
      event = '';
    }
  }
  if (event && event.trim() !== '[DONE]') yield JSON.parse(event) as T;
}

// Only a root-object speech property counts, even when other strings contain the word.
export function speechParser(emit: (text: string) => void): (chunk: string) => void {
  let depth = 0;
  let expectKey = false;
  let matchSpeech = false;
  let mode: 'key' | 'speech' | 'other' | null = null;
  let key = '';
  let escape = '';
  let highSurrogate = '';
  let count = 0;
  let finished = false;

  return (chunk) => {
    let delta = '';
    function append(text: string) {
      if (mode === 'key') {
        key = (key + text).slice(0, 7);
      } else if (mode === 'speech' && count < MAX_INTERROGATION_CHARS) {
        if (/^[\uD800-\uDBFF]$/.test(text)) {
          if (highSurrogate) {
            delta += highSurrogate;
            count++;
          }
          highSurrogate = text;
          return;
        }
        if (highSurrogate && !/^[\uDC00-\uDFFF]$/.test(text)) {
          delta += highSurrogate;
          count++;
          highSurrogate = '';
        }
        if (count < MAX_INTERROGATION_CHARS) {
          delta += highSurrogate + text;
          count++;
        }
        highSurrogate = '';
      }
    }

    for (const char of chunk) {
      if (finished) break;
      if (mode) {
        if (escape) {
          escape += char;
          if (escape[1] === 'u' && escape.length < 6) continue;
          try {
            append(JSON.parse('"' + escape + '"') as string);
          } catch {
            finished = true;
          }
          escape = '';
        } else if (char === '\\') {
          escape = char;
        } else if (char === '"') {
          if (mode === 'key') matchSpeech = key === 'speech';
          if (mode === 'speech') {
            if (count < MAX_INTERROGATION_CHARS) delta += highSurrogate;
            finished = true;
          }
          mode = null;
        } else {
          append(char);
        }
        continue;
      }
      if (char === '"') {
        mode = depth === 1 && expectKey ? 'key' : depth === 1 && matchSpeech ? 'speech' : 'other';
        expectKey = false;
        key = '';
      } else if (char === '{' || char === '[') {
        depth++;
        expectKey = depth === 1 && char === '{';
        matchSpeech = false;
      } else if (char === '}' || char === ']') {
        depth--;
        if (depth === 0) finished = true;
      } else if (depth === 1 && char === ',') {
        expectKey = true;
        matchSpeech = false;
      } else if (depth === 1 && char !== ':' && !/\s/.test(char)) {
        matchSpeech = false;
      }
    }
    if (delta) emit(delta);
  };
}
