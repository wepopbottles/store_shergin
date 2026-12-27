export function parseProductSpecifications(text: string): Record<string, string> {
  const specifications: Record<string, string> = {};

  for (const line of text.split("\n")) {
    const separatorIndex = line.indexOf(":");
    if (separatorIndex === -1) continue;

    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim();
    if (!key || !value) continue;

    specifications[key] = value;
  }

  return specifications;
}
