const envelope = /^\{"checksum":\{"algorithm":"sha256","value":"([a-f0-9]{64})"\},"data":\n([^\r\n]+)\n\}\n?$/;
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/;
const lists = ["tabs","matches","scheduled","players","standings","positions","sources","coverage","reviews","issues"];

export async function decodeSnapshot(raw) {
  const match = envelope.exec(raw);
  if (!match) throw new Error("Неверный формат снимка");
  const actual = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(match[2]));
  const checksum = Array.from(new Uint8Array(actual), byte => byte.toString(16).padStart(2, "0")).join("");
  if (checksum !== match[1]) throw new Error("SHA-256 снимка не совпадает");
  const data = JSON.parse(match[2]);
  const time = Date.parse(data?.updated_at);
  if (data?.schema_version !== "1.0.0" || !timestamp.test(data.updated_at) || !Number.isFinite(time)
      || !["synthetic","confirmed"].includes(data.kind) || typeof data.snapshot_id !== "string"
      || !data.team_years || !data.colors || !lists.every(key => Array.isArray(data[key]))) {
    throw new Error("Не поддерживается схема снимка");
  }
  const ids = new Set();
  for (const match of [...data.matches, ...data.scheduled]) {
    if (typeof match?.id !== "string" || ids.has(match.id) || !Array.isArray(match.score)
        || match.score.length !== 2 || !Array.isArray(match.periods) || !Array.isArray(match.sides)
        || typeof match.date !== "string") throw new Error("Некорректная запись матча");
    ids.add(match.id);
  }
  return {data, checksum, time};
}

export function acceptSnapshot(current, incoming) {
  if (!current) return incoming;
  if (current.data.kind !== incoming.data.kind) throw new Error("Тип снимка изменился");
  if (incoming.checksum === current.checksum) return current;
  if (incoming.time <= current.time) throw new Error("Устаревший снимок или конфликт времени");
  return incoming;
}
