import katex from "katex";

/**
 * Render one trusted LaTeX string from the local equation library.
 * Server-rendered so the ~280 KB KaTeX bundle never reaches the client.
 * `throwOnError: false` degrades to visible red text instead of crashing a page.
 */
export function KatexEquation({ latex, displayMode = true }: { latex: string; displayMode?: boolean }) {
  const html = katex.renderToString(latex, {
    throwOnError: false,
    displayMode,
    output: "html",
    strict: "ignore",
  });
  return <div className="overflow-x-auto text-sm text-gray-900" dangerouslySetInnerHTML={{ __html: html }} />;
}
