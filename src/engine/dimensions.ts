// Artwork uses a stable 1220-unit grid so saved offsets and text sizes survive.
export const panel = (m: number) => m === 1 || m === 3;
export const physical = (m: number) =>
  panel(m) ? { w: 1219.2, h: 457.2 } : { w: 1200, h: 150 };
export const logicalHeight = (m: number) => (panel(m) ? 457.5 : 152.5);
export const artView = (m: number, w: number, h: number) =>
  m === 7 ? "0 0 " + w + " " + h : "0 0 1220 " + logicalHeight(m);
export const pixelsPerMM = (m: number) => (panel(m) ? 100 / 25.4 : 3);

// Set the standard PNG pHYs field, replacing the canvas encoder's default 96 dpi.
export function pngDimensions(data: Uint8Array, width: number, height: number) {
  const input = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const chunk = new Uint8Array(21),
    v = new DataView(chunk.buffer);
  v.setUint32(0, 9);
  v.setUint32(4, 0x70485973);
  v.setUint32(8, Math.round((input.getUint32(16) * 1000) / width));
  v.setUint32(12, Math.round((input.getUint32(20) * 1000) / height));
  chunk[16] = 1;
  let crc = 0xffffffff;
  for (let i = 4; i < 17; i++) {
    crc ^= chunk[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  v.setUint32(17, ~crc);
  for (
    let off = 33;
    off + 12 <= data.length;
    off += 12 + input.getUint32(off)
  ) {
    const type = input.getUint32(off + 4);
    if (type === 0x70485973) {
      data.set(chunk, off);
      return data;
    }
    if (type === 0x49444154) break;
  }
  const out = new Uint8Array(data.length + 21);
  out.set(data.subarray(0, 33));
  out.set(chunk, 33);
  out.set(data.subarray(33), 54);
  return out;
}
