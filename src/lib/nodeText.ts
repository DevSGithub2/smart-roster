// [SHARED HELPER]
// What: Reads the plain text out of something React will draw (a string, a number, a <Link>, a
//       <Badge> with text inside…), e.g. for a table cell: "Pod Alpha".
// Why:  The search box above each Manage table searches what the manager SEES in a row (names,
//       labels), not the ids stored behind it. The cells are already written for display, so their
//       text is taken from them instead of describing every table twice.

import { isValidElement, type ReactNode } from "react";

/** The visible text of a React node, words separated by spaces. Components' own output is not run. */
export function nodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number" || typeof node === "bigint")
    return String(node);
  if (Array.isArray(node)) return node.map(nodeText).filter(Boolean).join(" ");
  // An element such as <Link>name</Link>: its text is in its children.
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children);
  return "";
}
