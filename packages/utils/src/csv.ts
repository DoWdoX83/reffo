/**
 * CSV serialization protected against formula injection (CWE-1236): cells starting with
 * = + - @ TAB or CR are prefixed with a single quote so spreadsheets treat them as text.
 */
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString() : String(value);
  if (typeof value === "string" && FORMULA_PREFIX.test(text)) {
    text = `'${text}`;
  }
  if (/[";\n\r,]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/** Uses ";" by default (Excel FR) and prepends a UTF-8 BOM so accents render correctly. */
export function toCsv(
  header: readonly string[],
  rows: readonly (readonly unknown[])[],
  separator = ";",
): string {
  const lines = [header, ...rows].map((row) => row.map(escapeCsvCell).join(separator));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
