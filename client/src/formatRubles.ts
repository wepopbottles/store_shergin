export function formatRubles(value: number | string): string {
  return `${Number(value).toLocaleString("ru-RU")} ₽`;
}
