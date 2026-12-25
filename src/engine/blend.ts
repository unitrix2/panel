import { Background } from "../model";
const decoded = new Map<string, Promise<HTMLImageElement>>();
function decode(src: string) {
  if (!decoded.has(src)) {
    const img = new Image();
    img.src = src;
    if (decoded.size > 8) decoded.delete(decoded.keys().next().value!);
    decoded.set(
      src,
      img.decode().then(() => img),
    );
  }
  return decoded.get(src)!;
}
function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d")!;
}
// Neighbouring slices overlap. The incoming photo fades from transparent
// to opaque over an already covered interval, avoiding a white seam.
export async function blend(bg: Background, height: number, reverse = false) {
  if (reverse) bg = { ...bg, images: [...bg.images].reverse() };
  const W = 2440,
    H = height * 2,
    out = canvas(W, H);
  const photos = await Promise.all(bg.images.map((p) => decode(p.src)));
  const total = bg.images.reduce((v, p) => v + p.weight, 0);
  const widths = bg.images.map((p) => (W * p.weight) / total);
  const overlap = (i: number) =>
    (Math.min(widths[i] || 0, widths[i + 1] || 0) * bg.blend) / 100;
  let left = 0;
  photos.forEach((image, i) => {
    const p = bg.images[i],
      feather = overlap(i - 1),
      x = Math.floor(left - feather / 2);
    left += widths[i];
    const w = Math.ceil(left + overlap(i) / 2) - x;
    const layer = canvas(w, H),
      scale = Math.max(w / image.width, H / image.height) * p.zoom;
    const iw = image.width * scale,
      ih = image.height * scale;
    layer.fillStyle = "white";
    layer.fillRect(0, 0, w, H);
    layer.globalAlpha = p.opacity / 100;
    layer.filter =
      "brightness(" +
      (p.brightness * bg.brightness) / 100 +
      "%) contrast(" +
      (p.contrast * bg.contrast) / 100 +
      "%) saturate(" +
      (p.saturation * bg.saturation) / 100 +
      "%)";
    layer.drawImage(
      image,
      ((w - iw) * p.x) / 100,
      ((H - ih) * p.y) / 100,
      iw,
      ih,
    );
    if (feather) {
      layer.globalAlpha = 1;
      layer.filter = "none";
      layer.globalCompositeOperation = "destination-in";
      const ramp = layer.createLinearGradient(0, 0, feather, 0);
      ramp.addColorStop(0, "transparent");
      ramp.addColorStop(0.25, "rgba(0,0,0,.15)");
      ramp.addColorStop(0.75, "rgba(0,0,0,.85)");
      ramp.addColorStop(1, "black");
      layer.fillStyle = ramp;
      layer.fillRect(0, 0, w, H);
    }
    out.drawImage(layer.canvas, x, 0);
    layer.canvas.width = 0;
  });
  return out.canvas.toDataURL("image/jpeg", 0.94);
}
