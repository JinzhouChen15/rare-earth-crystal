export const FACE_TEXTURE_SIZE = 1024;

// Size of the module icon on the front face: a little larger than the mockup, the 人才团队 icon spans about 55% of
// the face width. All three icons get the same visual area (square root of width × height),
// so a squarer icon is drawn a little narrower and a wider one a little wider.
const ICON_AREA = .5;

const scratch = document.createElement('canvas');
const scratchCtx = scratch.getContext('2d');

// The icon appears behind a sweep of light moving left to right: everything left of the sweep is
// shown, a soft band at the sweep glows white-cyan, and nothing right of it is drawn yet.
function drawIcon(ctx, image, cx, cy, size, progress) {
  const aspect = image.naturalWidth / image.naturalHeight;
  const w = Math.round(size * ICON_AREA * Math.sqrt(aspect));
  const h = Math.round(size * ICON_AREA / Math.sqrt(aspect));
  const x = Math.round(cx - w / 2), y = Math.round(cy - h / 2);
  const band = w * .22;
  const edge = -band + (w + 2 * band) * progress; // position of the sweep inside the icon

  scratch.width = w;
  scratch.height = h;
  scratchCtx.clearRect(0, 0, w, h);
  scratchCtx.globalCompositeOperation = 'source-over';
  scratchCtx.drawImage(image, 0, 0, w, h);
  if (progress < 1) {
    const reveal = scratchCtx.createLinearGradient(edge - band * .5, 0, edge + band * .5, 0);
    reveal.addColorStop(0, '#000');
    reveal.addColorStop(1, 'rgba(0,0,0,0)');
    scratchCtx.globalCompositeOperation = 'destination-in';
    scratchCtx.fillStyle = reveal;
    scratchCtx.fillRect(0, 0, w, h);
  }

  ctx.save();
  ctx.shadowColor = 'rgba(90, 215, 255, .85)';
  ctx.shadowBlur = 26 + 40 * Math.sin(Math.PI * progress);
  ctx.drawImage(scratch, x, y);
  ctx.restore();

  if (progress > 0 && progress < 1) {
    // the bright leading edge: the icon's own shape, lit only inside the sweep band
    scratchCtx.globalCompositeOperation = 'source-over';
    scratchCtx.clearRect(0, 0, w, h);
    scratchCtx.drawImage(image, 0, 0, w, h);
    const light = scratchCtx.createLinearGradient(edge - band, 0, edge + band * .4, 0);
    light.addColorStop(0, 'rgba(255,255,255,0)');
    light.addColorStop(.7, 'rgba(235,252,255,1)');
    light.addColorStop(1, 'rgba(255,255,255,0)');
    scratchCtx.globalCompositeOperation = 'source-in';
    scratchCtx.fillStyle = light;
    scratchCtx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = 'rgba(160, 240, 255, 1)';
    ctx.shadowBlur = 30;
    ctx.drawImage(scratch, x, y);
    ctx.restore();
  }
}

// One face of the cube: a glass gradient, with the module icon (an image) centred on the front face.
// Returns the face's cyan tile bit mask: top-left on the front, the back top corner on the right side.
const ACCENTS = [1 << 0, 1 << 2];
export function drawFaceArt(canvas, icon, faceIndex, progress = 1) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const glass = ctx.createLinearGradient(0, 0, size * .75, size);
  glass.addColorStop(0, '#27516f');
  glass.addColorStop(.55, '#173e5a');
  glass.addColorStop(1, '#0a2841');
  ctx.fillStyle = glass;
  ctx.fillRect(0, 0, size, size);
  if (icon?.naturalWidth && progress > 0) drawIcon(ctx, icon, size / 2, size / 2, size, progress);
  return ACCENTS[faceIndex] ?? 0;
}
