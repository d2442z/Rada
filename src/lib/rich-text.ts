/**
 * Tiny tokenizer for question content. Supported syntax:
 *   $...$        inline math (KaTeX)
 *   $$...$$      block math (KaTeX)
 *   ```lang ...  fenced code block
 * Everything else is plain text (rendered escaped by React).
 */
export type RichSegment =
  | { type: "text"; value: string }
  | { type: "inline"; value: string }
  | { type: "block"; value: string }
  | { type: "code"; value: string; lang: string };

const TOKEN = /```([a-zA-Z0-9+#]*)\n([\s\S]*?)```|\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;

export function parseRichText(src: string): RichSegment[] {
  const out: RichSegment[] = [];
  let last = 0;
  for (const m of src.matchAll(TOKEN)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ type: "text", value: src.slice(last, idx) });
    if (m[2] !== undefined) out.push({ type: "code", lang: m[1] ?? "", value: m[2].replace(/\n$/, "") });
    else if (m[3] !== undefined) out.push({ type: "block", value: m[3].trim() });
    else if (m[4] !== undefined) out.push({ type: "inline", value: m[4].trim() });
    last = idx + m[0].length;
  }
  if (last < src.length) out.push({ type: "text", value: src.slice(last) });
  return out;
}
