// Fotos werden vor dem Speichern verkleinert: ein großes Bild für die Detailansicht
// und ein kleines, quadratisches Vorschaubild für die Listen.

const FULL_MAX = 1280;
const THUMB_SIZE = 240;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Das Bild konnte nicht gelesen werden.'));
    };
    img.src = url;
  });
}

function toJpeg(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        // Speicher auf iOS sofort wieder freigeben
        canvas.width = 0;
        canvas.height = 0;
        blob ? resolve(blob) : reject(new Error('Das Bild konnte nicht umgewandelt werden.'));
      },
      'image/jpeg',
      quality,
    );
  });
}

function draw(img, sx, sy, sw, sh, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return canvas;
}

// Liefert { full: ArrayBuffer, thumb: ArrayBuffer } (JPEG)
export async function processImage(file) {
  const img = await loadImage(file);
  const w = img.naturalWidth;
  const h = img.naturalHeight;

  const scale = Math.min(1, FULL_MAX / Math.max(w, h));
  const full = await toJpeg(draw(img, 0, 0, w, h, Math.round(w * scale), Math.round(h * scale)), 0.82);

  const side = Math.min(w, h);
  const thumbSide = Math.min(THUMB_SIZE, side);
  const thumb = await toJpeg(draw(img, (w - side) / 2, (h - side) / 2, side, side, thumbSide, thumbSide), 0.78);

  return { full: await full.arrayBuffer(), thumb: await thumb.arrayBuffer() };
}

// Bilder liegen als ArrayBuffer in der Datenbank (robuster als Blobs in älteren Safari-Versionen).
// Für die Anzeige werden daraus Object-URLs erzeugt und zwischengespeichert.
const cache = new Map();

export function imageUrl(key, buffer) {
  if (!buffer) return null;
  const hit = cache.get(key);
  if (hit && hit.buffer === buffer) return hit.url;
  if (hit) URL.revokeObjectURL(hit.url);
  const url = URL.createObjectURL(new Blob([buffer], { type: 'image/jpeg' }));
  cache.set(key, { buffer, url });
  return url;
}

export function forgetImage(key) {
  const hit = cache.get(key);
  if (hit) {
    URL.revokeObjectURL(hit.url);
    cache.delete(key);
  }
}
