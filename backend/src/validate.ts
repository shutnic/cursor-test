const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseTitle(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const title = value.trim();
  return title.length > 0 ? title : null;
}

export function parseCompleted(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
