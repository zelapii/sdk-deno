import { ZelAIError } from "./errors.ts";
import type { ChatCompletionChunk } from "./types.ts";

/**
 * Parses a Server-Sent Events (SSE) response into typed JSON events.
 *
 * @typeParam T - Parsed event type, defaults to ChatCompletionChunk.
 * @param response - Fetch Response with an SSE body.
 * @returns Async generator yielding parsed SSE events until `[DONE]`.
 */
export async function* parseSSE<T = ChatCompletionChunk>(response: Response): AsyncGenerator<T> {
  if (!response.body) return;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

      let sep = buffer.indexOf("\n\n");
      while (sep !== -1) {
        const block = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        const event = parseSSEBlock(block);
        if (event === null) {
          sep = buffer.indexOf("\n\n");
          continue;
        }
        if (event === "[DONE]") return;
        yield parseSSEData<T>(event);
        sep = buffer.indexOf("\n\n");
      }
    }

    buffer += decoder.decode();
    const tail = parseSSEBlock(buffer.trim());
    if (tail && tail !== "[DONE]") yield parseSSEData<T>(tail);
  } catch (err) {
    if (err instanceof ZelAIError) throw err;
    throw new ZelAIError(err instanceof Error ? err.message : "Failed to read SSE stream", { cause: err });
  } finally {
    reader.releaseLock();
  }
}

function parseSSEBlock(block: string): string | null {
  if (!block) return null;
  const lines = block.split("\n");
  const data: string[] = [];
  for (const line of lines) {
    if (!line || line.startsWith(":")) continue;
    if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
  }
  if (data.length === 0) return null;
  return data.join("\n");
}

function parseSSEData<T>(event: string): T {
  try {
    return JSON.parse(event) as T;
  } catch (err) {
    throw new ZelAIError("Failed to parse SSE event", { cause: err, body: event });
  }
}
