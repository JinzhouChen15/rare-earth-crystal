import { iconPath } from './exhibit-guide.js';

export const FACE_TEXTURE_SIZE = 1024;
const numeralFont = '"DIN Alternate", "Bahnschrift", "Arial Narrow", "Roboto Condensed", sans-serif';
const labelFont = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

function drawGlyph(ctx, icon, x, y, scale) {
  const glyph = new Path2D(iconPath(icon));
  ctx.save();
  ctx.translate(x - 12 * scale, y - 12 * scale);
  ctx.scale(scale, scale);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = '#051e34';
  ctx.lineWidth = 2.15;
  ctx.translate(0, -.095);
  ctx.stroke(glyph);
  ctx.translate(0, .095);
  const edge = ctx.createLinearGradient(1, 2, 23, 22);
  edge.addColorStop(0, '#a9e4fc');
  edge.addColorStop(.44, '#e3f8ff');
  edge.addColorStop(1, '#83c8e9');
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.15;
  ctx.shadowColor = '#8adfff99';
  ctx.shadowBlur = 10;
  ctx.stroke(glyph);
  ctx.restore();
}

function drawQuantity(ctx, { label, value, unit }, x, y, size) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const characters = Array.from(label);
  const split = Math.min(4, Math.ceil(characters.length / 2));
  const lines = characters.length <= 3
    ? [label]
    : [characters.slice(0, split).join(''), characters.slice(split, 8).join('')];
  if (characters.length > 8) lines[1] = characters.slice(split, 7).join('') + '…';
  const labelStyle = scale => `600 ${size * .039 * scale}px ${labelFont}`;
  const numberStyle = scale => `700 ${size * .124 * scale}px ${numeralFont}`;
  const unitStyle = scale => `650 ${size * .050 * scale}px ${labelFont}`;
  const gapLeft = size * .019;
  const gapRight = size * .012;

  ctx.font = labelStyle(1);
  const labelWidth = Math.max(...lines.map(line => ctx.measureText(line).width));
  ctx.font = numberStyle(1);
  const numberWidth = ctx.measureText(value).width;
  ctx.font = unitStyle(1);
  const total = labelWidth + numberWidth + ctx.measureText(unit).width + gapLeft + gapRight;
  const scale = Math.min(1, size * .294 / total);
  const left = x - total * scale / 2;
  const digitX = left + (labelWidth + gapLeft) * scale;

  ctx.font = numberStyle(scale);
  const metrics = ctx.measureText(value);
  const baseline = y + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
  const unitX = digitX + metrics.width + gapRight * scale;
  ctx.fillStyle = '#062039';
  ctx.fillText(value, digitX, baseline - 2);
  ctx.fillStyle = '#edfaff';
  ctx.shadowColor = '#6cb8eb55';
  ctx.shadowBlur = 6;
  ctx.fillText(value, digitX, baseline);

  ctx.fillStyle = '#ccecff';
  ctx.font = unitStyle(scale);
  ctx.fillText(unit, unitX, baseline);

  ctx.font = labelStyle(scale);
  ctx.textBaseline = 'middle';
  const labelLeading = size * .046 * scale;
  lines.forEach((line, index) => {
    ctx.fillText(line, left, y + (index - (lines.length - 1) / 2) * labelLeading);
  });
  ctx.shadowBlur = 0;
  ctx.restore();
}

// Draw each mark in its own tile and return the face's cyan tile bit mask.
export function drawFaceArt(canvas, marks, faceIndex) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const glass = ctx.createLinearGradient(0, 0, size * .75, size);
  glass.addColorStop(0, '#27516f');
  glass.addColorStop(.55, '#173e5a');
  glass.addColorStop(1, '#0a2841');
  ctx.fillStyle = glass;
  ctx.fillRect(0, 0, size, size);

  const sideColumn = faceIndex % 2 ? 0 : 2;
  const oppositeColumn = 2 - sideColumn;
  const columns = [size / 2, size * (sideColumn + .5) / 3];
  marks.forEach((mark, index) => {
    const scale = size * (index === 0 ? .0125 : .0094);
    drawGlyph(ctx, mark.icon, columns[index], size / 2, scale);
    if (mark.value) drawQuantity(ctx, mark, columns[index], size * 5 / 6, size);
  });
  const accent = 1 << oppositeColumn;
  const sparse = marks.filter(mark => mark.value).length < 2;
  const spareColumn = marks[1]?.value ? oppositeColumn : sideColumn;
  return sparse ? accent | (1 << (6 + spareColumn)) : accent;
}
