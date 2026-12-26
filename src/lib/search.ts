// Helpers for reading URL search params (the router may hand back numbers for numeric text).
export function readStrings<K extends string>(
  s: Record<string, unknown>,
  keys: readonly K[],
): { [P in K]?: string } {
  const out: { [P in K]?: string } = {};
  for (const k of keys) {
    const v = s[k];
    if (typeof v === "string" && v !== "") out[k] = v;
    else if (typeof v === "number") out[k] = String(v);
  }
  return out;
}

export function readPage(s: Record<string, unknown>): number | undefined {
  const n = Number(s["page"]);
  return Number.isInteger(n) && n > 1 ? n : undefined;
}
