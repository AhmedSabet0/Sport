/** The small part of protobuf the watch messages use: varints and length-delimited fields. */

export type ProtoValue = number | Uint8Array;
export type ProtoFields = Map<number, ProtoValue[]>;

export function varint(value: number): number[] {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('varint must be a non-negative integer');
  const out: number[] = [];
  let rest = value;
  do {
    const byte = rest % 128;
    rest = Math.floor(rest / 128);
    out.push(rest > 0 ? byte + 128 : byte);
  } while (rest > 0);
  return out;
}

export function numberField(field: number, value: number): number[] {
  return [...varint(field * 8), ...varint(value)];
}

export function bytesField(field: number, value: number[]): number[] {
  return [...varint(field * 8 + 2), ...varint(value.length), ...value];
}

/** Decodes one message. Throws on anything malformed, so a wrong guess about the format is noticed. */
export function decodeProto(data: Uint8Array): ProtoFields {
  const fields: ProtoFields = new Map();
  let pos = 0;
  const readVarint = (): number => {
    let result = 0;
    let scale = 1;
    for (let i = 0; i < 10; i++) {
      if (pos >= data.length) throw new Error('truncated varint');
      const byte = data[pos++];
      result += (byte & 0x7f) * scale;
      if (byte < 128) return result;
      scale *= 128;
    }
    throw new Error('varint too long');
  };
  while (pos < data.length) {
    const tag = readVarint();
    const field = Math.floor(tag / 8);
    const wire = tag % 8;
    if (field === 0) throw new Error('field 0');
    let value: ProtoValue;
    if (wire === 0) value = readVarint();
    else if (wire === 1 || wire === 2 || wire === 5) {
      const length = wire === 2 ? readVarint() : wire === 1 ? 8 : 4;
      if (pos + length > data.length) throw new Error('truncated field');
      value = data.slice(pos, pos + length);
      pos += length;
    } else throw new Error(`wire type ${wire}`);
    fields.set(field, [...(fields.get(field) ?? []), value]);
  }
  return fields;
}

export function getNumber(fields: ProtoFields | null, field: number): number | null {
  const value = fields?.get(field)?.[0];
  return typeof value === 'number' ? value : null;
}

export function getMessage(fields: ProtoFields | null, field: number): ProtoFields | null {
  const value = fields?.get(field)?.[0];
  if (!(value instanceof Uint8Array)) return null;
  try {
    return decodeProto(value);
  } catch {
    return null;
  }
}
