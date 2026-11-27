import katex from "katex";
import { parseRichText } from "@/lib/rich-text";

function render(tex: string, displayMode: boolean) {
  return katex.renderToString(tex, {
    displayMode,
    throwOnError: false,
    trust: false,
    strict: "ignore",
    maxExpand: 1000,
  });
}

/**
 * Renders question content: Persian text with KaTeX math ($..$, $$..$$) and code fences.
 * Plain text is rendered through React (escaped); KaTeX output is generated with trust disabled.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const segments = parseRichText(text);
  return (
    <div dir="auto" className={`whitespace-pre-wrap break-words ${className ?? ""}`}>
      {segments.map((s, i) => {
        switch (s.type) {
          case "text":
            return <span key={i}>{s.value}</span>;
          case "inline":
            return (
              <span key={i} dir="ltr" className="inline-block align-middle" dangerouslySetInnerHTML={{ __html: render(s.value, false) }} />
            );
          case "block":
            return <div key={i} dir="ltr" className="my-2" dangerouslySetInnerHTML={{ __html: render(s.value, true) }} />;
          case "code":
            return (
              <pre key={i} dir="ltr" className="my-2 overflow-x-auto rounded-lg bg-navy-950 p-3 text-left text-sm leading-6 text-slate-100 whitespace-pre">
                <code>{s.value}</code>
              </pre>
            );
        }
      })}
    </div>
  );
}
