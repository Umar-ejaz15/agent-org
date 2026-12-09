"use client";

import React from "react";
import { plain } from "@/lib/utils";

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={idx} className="rounded bg-raised px-1.5 py-0.5 font-mono text-[0.85em] break-words">
          {part.slice(1, -1)}
        </code>
      );
    }
    // Single asterisks are read as plain emphasis without italics.
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <span key={idx} className="font-medium text-ink">
          {part.slice(1, -1)}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

type Block =
  | { kind: "h"; level: number; text: string }
  | { kind: "li"; marker: string | null; text: string; depth: number; checked: boolean | null }
  | { kind: "quote"; text: string }
  | { kind: "code"; text: string }
  | { kind: "rule" }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "p"; text: string };

function parse(content: string): Block[] {
  const blocks: Block[] = [];
  let code: string[] | null = null;

  for (const raw of plain(content).split("\n")) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      if (code) {
        blocks.push({ kind: "code", text: code.join("\n") });
        code = null;
      } else code = [];
      continue;
    }
    if (code) {
      code.push(raw);
      continue;
    }
    if (!line) continue;

    // Pipe tables: a header row, a divider row, then body rows.
    if (line.startsWith("|")) {
      const cells = line.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const last = blocks[blocks.length - 1];
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
      if (last?.kind === "table") last.rows.push(cells);
      else blocks.push({ kind: "table", head: cells, rows: [] });
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const ordered = line.match(/^(\d+)\.\s+(.*)$/);
    const depth = raw.length - raw.trimStart().length >= 2 ? 1 : 0;

    if (heading) blocks.push({ kind: "h", level: heading[1].length, text: heading[2] });
    else if (/^(-{3,}|\*{3,})$/.test(line)) blocks.push({ kind: "rule" });
    else if (/^[-*]\s+/.test(line)) {
      const body = line.replace(/^[-*]\s+/, "");
      const box = body.match(/^\[( |x|X)\]\s+(.*)$/);
      blocks.push({
        kind: "li",
        marker: null,
        text: box ? box[2] : body,
        depth,
        checked: box ? box[1] !== " " : null,
      });
    } else if (ordered) blocks.push({ kind: "li", marker: ordered[1], text: ordered[2], depth, checked: null });
    else if (line.startsWith(">")) blocks.push({ kind: "quote", text: line.replace(/^>\s?/, "") });
    else blocks.push({ kind: "p", text: line });
  }
  if (code) blocks.push({ kind: "code", text: code.join("\n") });
  return blocks;
}

/** Agent writing, set for reading: 68 character measure, generous leading, quiet headings. */
export function FormattedMarkdown({
  content,
  size = "md",
  reveal = false,
}: {
  content: string;
  size?: "sm" | "md" | "lg";
  reveal?: boolean;
}) {
  const base = size === "lg" ? "text-[16px] leading-[1.7]" : size === "sm" ? "text-[14px] leading-[1.6]" : "text-[15px] leading-[1.65]";

  return (
    <div className={`${base} max-w-[68ch] text-ink-2 break-words ${reveal ? "stagger" : ""}`}>
      {parse(content).map((b, i) => {
        const style = { "--i": i } as React.CSSProperties;
        switch (b.kind) {
          case "h":
            return (
              <h3
                key={i}
                style={style}
                className={`font-semibold text-ink first:mt-0 ${b.level <= 3 ? "mt-6 mb-2 text-[1.08em]" : "mt-4 mb-1 text-[1em]"}`}
              >
                {renderInline(b.text)}
              </h3>
            );
          case "li":
            return (
              <div key={i} style={style} className={`mt-1.5 flex gap-3 ${b.depth ? "pl-6" : ""}`}>
                {b.marker ? (
                  <span className="t-figure w-5 shrink-0 text-[0.85em] leading-[2] text-ink-3">{b.marker}</span>
                ) : b.checked !== null ? (
                  <span
                    aria-hidden
                    className={`mt-[0.38em] h-[14px] w-[14px] shrink-0 rounded-[4px] border ${
                      b.checked ? "border-co-ink bg-co-ink" : "border-line-strong"
                    }`}
                  />
                ) : (
                  <span aria-hidden className="mt-[0.72em] ml-1 mr-0.5 h-[5px] w-[5px] shrink-0 rounded-full bg-ink-3" />
                )}
                <span className="min-w-0 flex-1">{renderInline(b.text)}</span>
              </div>
            );
          case "quote":
            return (
              <blockquote key={i} style={style} className="mt-3 rounded-lg border border-line bg-page px-4 py-3 text-ink">
                {renderInline(b.text)}
              </blockquote>
            );
          case "code":
            return (
              <pre key={i} style={style} className="mt-3 overflow-x-auto rounded-lg border border-line bg-page p-4 font-mono text-[13px] leading-relaxed text-ink">
                {b.text}
              </pre>
            );
          case "table":
            return (
              <div key={i} style={style} className="mt-4 overflow-x-auto rounded-lg border border-line">
                <table className="w-full text-left text-[0.92em]">
                  <thead className="bg-page text-ink">
                    <tr>
                      {b.head.map((h, j) => (
                        <th key={j} className="border-b border-line px-3 py-2 font-medium">
                          {renderInline(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j} className="border-b border-line last:border-0 align-top">
                        {r.map((c, k) => (
                          <td key={k} className="px-3 py-2">
                            {renderInline(c)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "rule":
            return <hr key={i} style={style} className="my-5 border-line" />;
          default:
            return (
              <p key={i} style={style} className="mt-3 first:mt-0">
                {renderInline(b.text)}
              </p>
            );
        }
      })}
    </div>
  );
}
