// Incremental parser for the text/event-stream body returned by POST /api/cases.
// Network reads can split a record anywhere (even inside "\r\n"), so we buffer
// until we see a blank line, then hand back the joined `data:` payload.

export type SseParser = {
  push(chunk: string): string[];
  flush(): string[];
};

export function createSseParser(): SseParser {
  let buffer = "";

  function drain(final: boolean): string[] {
    const out: string[] = [];
    // A lone "\r" at the end may be the first half of "\r\n"; keep it for the next chunk.
    let text = buffer.replace(/\r\n/g, "\n");
    const pendingCr = !final && text.endsWith("\r");
    if (pendingCr) text = text.slice(0, -1);
    text = text.replace(/\r/g, "\n");

    let cut: number;
    while ((cut = text.indexOf("\n\n")) !== -1) {
      const data = payload(text.slice(0, cut));
      if (data) out.push(data);
      text = text.slice(cut + 2);
    }
    if (final) {
      const data = payload(text);
      if (data) out.push(data);
      text = "";
    }
    buffer = text + (pendingCr ? "\r" : "");
    return out;
  }

  return {
    push(chunk) {
      buffer += chunk;
      return drain(false);
    },
    flush() {
      return drain(true);
    },
  };
}

function payload(block: string): string {
  return block
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).replace(/^ /, ""))
    .join("\n");
}
