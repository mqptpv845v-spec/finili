import React from "react";

/**
 * Finali writes every separating dash as "--" (see docs/DESIGN_SYSTEM.md).
 * Browsers allow a line break right after a hyphen, so a raw pair can split
 * with one hyphen at the end of a line and the other at the start of the next.
 * These two helpers keep the pair on one line.
 */

/** Inline "--" that can never split across two lines. */
export function Dash() {
  return <span className="whitespace-nowrap">--</span>;
}

/**
 * Renders copy with every "--" kept together, for strings that arrive as data
 * (publisher messages, parse warnings, delivery notes, generated labels).
 */
export function withDashes(text: string): React.ReactNode {
  if (!text.includes("--")) return text;

  const parts = text.split("--");
  const out: React.ReactNode[] = [];

  parts.forEach((part, index) => {
    if (index > 0) {
      out.push(<Dash key={`dash-${index}`} />);
    }
    if (part) {
      out.push(part);
    }
  });

  return <>{out}</>;
}
