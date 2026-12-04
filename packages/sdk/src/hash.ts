import { createHash } from "crypto";

/**
 * Produce a deterministic SHA-256 hash of any JSON-serialisable object.
 *
 * Keys are sorted before serialisation so field insertion order never
 * affects the hash. This matches the Python implementation in the
 * Poltergeist backend (json.dumps with sort_keys=True).
 *
 * Returns a lowercase 64-character hex string.
 */
export function hashReport(report: unknown): string {
  const canonical = JSON.stringify(report, sortedReplacer());
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}

/**
 * Returns a JSON.stringify replacer that sorts object keys recursively.
 */
function sortedReplacer() {
  return (_key: string, value: unknown): unknown => {
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      return Object.fromEntries(
        Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
          a.localeCompare(b)
        )
      );
    }
    return value;
  };
}
