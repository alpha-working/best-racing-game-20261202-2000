import { PALETTE, RACE, SKINS, VIEW, clamp, lerp, shade } from './palette.js';
import { exponentialFog, percentRemaining, segmentAt } from './course.js';
import { playerPosition, standings } from './race.js';

// Chunky rounded stacks for a deliberately playful sticker-letter look.
// System fallbacks keep the entry self-contained and deterministic; the
// per-letter bounce and thick outlines below carry the playful identity even
// when a named rounded face is unavailable on the rendering machine.
const DISPLAY_FONT = '"Baloo 2","Fredoka","Arial Rounded MT Bold","Comic Sans MS","Nunito","Quicksand","Trebuchet MS","Noto Sans",sans-serif';
const BODY_FONT = '"Baloo 2","Nunito","Quicksand","Arial Rounded MT Bold","Trebuchet MS","Noto Sans",sans-serif';
const mapCache = new WeakMap();

function roundedPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function quad(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function displayText(ctx, text, x, y, options = {}) {
  const size = options.size || 24;
  ctx.save();
  ctx.translate(x, y);
  if (options.rotate) ctx.rotate(options.rotate);
  if (options.skew) ctx.transform(1, 0, options.skew, 1, 0, 0);
  ctx.font = `${options.weight || 900} ${size}px ${options.body ? BODY_FONT : DISPLAY_FONT}`;
  // Consistent letter tracking: wide for labels/titles, tight for numbers.
  const tracking = options.tracking !== undefined ? options.tracking : (options.body ? size * 0.04 : size * 0.02);
  try { ctx.letterSpacing = `${tracking.toFixed(2)}px`; } catch { /* older canvas: tracking unsupported */ }
  ctx.textAlign = options.align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  if (options.shadow !== false) {
    ctx.shadowColor = 'rgba(2,4,14,0.62)';
    ctx.shadowBlur = Math.max(2, size * 0.1);
    ctx.shadowOffsetY = Math.max(2, size * 0.06);
  }
  const makeFill = () => {
    if (options.stops) {
      const gradient = ctx.createLinearGradient(0, -size * 0.62, 0, size * 0.62);
      for (const [offset, color] of options.stops) gradient.addColorStop(offset, color);
      return gradient;
    }
    return options.fill || '#ffffff';
  };
  const outerWidth = options.lineWidth || Math.max(4, size * (options.body ? 0.15 : 0.2));
  if (options.bubble !== false && String(text).length > 1) {
    // Bubble-letter rendering: each glyph gets a tiny deterministic bounce,
    // tilt, and sticker outline so titles and HUD labels read playful at a
    // glance instead of looking like plain bold system text.
    const glyphs = [...String(text)];
    const widths = glyphs.map((glyph) => ctx.measureText(glyph).width);
    const totalWidth = widths.reduce((sum, width) => sum + width, 0) + tracking * Math.max(0, glyphs.length - 1);
    let cursor = ctx.textAlign === 'center' ? -totalWidth / 2 : ctx.textAlign === 'right' ? -totalWidth : 0;
    glyphs.forEach((glyph, index) => {
      const width = widths[index];
      ctx.save();
      ctx.translate(cursor + width / 2, ((index % 3) - 1) * size * (options.body ? 0.014 : 0.028));
      ctx.rotate(((index % 5) - 2) * (options.body ? 0.008 : 0.016));
      ctx.scale(1, 1 + (index % 2) * (options.body ? 0.02 : 0.045));
      ctx.textAlign = 'center';
      ctx.lineWidth = outerWidth;
      ctx.strokeStyle = options.stroke || PALETTE.ink;
      ctx.strokeText(glyph, 0, 0);
      if (!options.body) {
        ctx.lineWidth = Math.max(2, outerWidth * 0.58);
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeText(glyph, 0, 0);
      }
      ctx.fillStyle = makeFill();
      ctx.fillText(glyph, 0, 0);
      ctx.restore();
      cursor += width + tracking;
    });
  } else {
    ctx.lineWidth = outerWidth;
    ctx.strokeStyle = options.stroke || PALETTE.ink;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = makeFill();
    ctx.fillText(text, 0, 0);
  }
  ctx.restore();
}

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = VIEW.cameraDepth / Math.max(1, p.camera.z);
  p.screen.x = Math.round(VIEW.width / 2 + (p.screen.scale * p.camera.x * VIEW.width) / 2);
  p.screen.y = Math.round(VIEW.height / 2 - (p.screen.scale * p.camera.y * VIEW.height) / 2);
  p.screen.w = Math.round((p.screen.scale * VIEW.roadWidth * VIEW.width) / 2);
}

function drawSky(ctx, state, skyOffset) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 84);
  gradient.addColorStop(0, PALETTE.skyTop);
  gradient.addColorStop(0.48, PALETTE.skyMid);
  gradient.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 46; i += 1) {
    const x = ((i * 97 - skyOffset * 0.12) % 1320 + 1320) % 1320 - 20;
    const y = 18 + ((i * 29) % 120);
    ctx.fillRect(x, y, i % 5 === 0 ? 3 : 2, i % 5 === 0 ? 3 : 2);
  }

  const sunX = 1006 - skyOffset * 0.18;
  ctx.fillStyle = 'rgba(255,214,110,0.24)';
  ctx.beginPath();
  ctx.arc(sunX, 150, 94, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, 150, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(sunX - 18, 132, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 10; i += 1) {
    const x = ((i * 167 - skyOffset * 0.32) % 1420 + 1420) % 1420 - 80;
    const y = 52 + (i % 3) * 34;
    ctx.beginPath();
    ctx.ellipse(x, y, 76, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 44, y + 5, 54, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 42, y + 7, 48, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#241b4d';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.horizon);
  for (let x = 0; x <= VIEW.width; x += 80) {
    const peak = 232 + Math.sin((x + skyOffset) * 0.012) * 27 + (x % 160 === 0 ? -20 : 0);
    ctx.lineTo(x, peak);
  }
  ctx.lineTo(VIEW.width, VIEW.horizon);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#171233';
  for (let i = 0; i < 28; i += 1) {
    const bw = 32 + (i % 4) * 12;
    const bh = 52 + ((i * 37) % 90);
    const x = ((i * 61 - skyOffset * 0.55) % 1380 + 1380) % 1380 - 40;
    ctx.fillRect(x, VIEW.horizon - bh, bw, bh);
    ctx.fillStyle = 'rgba(255,220,120,0.88)';
    for (let wy = VIEW.horizon - bh + 10; wy < VIEW.horizon - 8; wy += 16) {
      if ((i + wy) % 3 !== 0) ctx.fillRect(x + 7 + ((i * 11) % 12), wy, 5, 7);
    }
    ctx.fillStyle = '#171233';
  }

  ctx.fillStyle = PALETTE.sea;
  ctx.fillRect(0, VIEW.horizon, VIEW.width, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  for (let x = 0; x < VIEW.width; x += 44) ctx.fillRect(x + (skyOffset % 18), VIEW.horizon + 8 + (x % 3) * 4, 22, 2);
  ctx.fillStyle = PALETTE.sand;
  ctx.fillRect(0, VIEW.horizon + 24, VIEW.width, 8);
  ctx.fillStyle = PALETTE.grassB;
  ctx.fillRect(0, VIEW.horizon + 32, VIEW.width, VIEW.height - VIEW.horizon - 32);
}

function drawSegment(ctx, segment, x1, y1, w1, x2, y2, w2, fog) {
  const r1 = w1 / 6;
  const r2 = w2 / 6;
  const l1 = w1 / 34;
  const l2 = w2 / 34;
  const grass = segment.color ? PALETTE.grassA : PALETTE.grassB;
  const road = segment.color ? PALETTE.roadA : PALETTE.roadB;
  const rumble = segment.color ? PALETTE.rumbleA : PALETTE.rumbleB;

  ctx.fillStyle = grass;
  ctx.fillRect(0, y2, VIEW.width, y1 - y2);
  ctx.fillStyle = 'rgba(255,255,255,0.055)';
  if (segment.index % 4 === 0) ctx.fillRect(0, y2, VIEW.width, Math.max(1, (y1 - y2) / 3));
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  if (segment.index % 6 === 0) ctx.fillRect(0, y2 + (y1 - y2) * 0.55, VIEW.width, Math.max(1, (y1 - y2) / 5));

  quad(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, rumble);
  quad(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, rumble);
  quad(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, road);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  const speckles = Math.min(7, Math.max(1, Math.floor((y1 - y2) / 3)));
  for (let i = 0; i < speckles; i += 1) {
    const t = (i + 0.5) / speckles;
    const sx = lerp(x1, x2, t) + Math.sin(segment.index * 12.9898 + i * 78.233) * lerp(w1, w2, t) * 0.55;
    const sy = lerp(y1, y2, t);
    ctx.fillRect(sx, sy, Math.max(1, lerp(w1, w2, t) * 0.012), Math.max(1, (y1 - y2) * 0.08));
  }

  if (segment.color) {
    quad(ctx, x1 - l1 / 2, y1, x1 + l1 / 2, y1, x2 + l2 / 2, y2, x2 - l2 / 2, y2, PALETTE.lane);
    quad(ctx, x1 - w1 / 2 - l1 / 2, y1, x1 - w1 / 2 + l1 / 2, y1, x2 - w2 / 2 + l2 / 2, y2, x2 - w2 / 2 - l2 / 2, y2, 'rgba(255,243,196,0.55)');
    quad(ctx, x1 + w1 / 2 - l1 / 2, y1, x1 + w1 / 2 + l1 / 2, y1, x2 + w2 / 2 + l2 / 2, y2, x2 + w2 / 2 - l2 / 2, y2, 'rgba(255,243,196,0.55)');
  }

  if (segment.index < 3) {
    const cells = 10;
    for (let i = 0; i < cells; i += 1) {
      const ax1 = x1 - w1 + (2 * w1 * i) / cells;
      const ax2 = x1 - w1 + (2 * w1 * (i + 1)) / cells;
      const bx1 = x2 - w2 + (2 * w2 * i) / cells;
      const bx2 = x2 - w2 + (2 * w2 * (i + 1)) / cells;
      quad(ctx, ax1, y1, ax2, y1, bx2, y2, bx1, y2, (i + segment.index) % 2 ? '#111827' : '#f8fafc');
    }
  }

  if (fog > 0.02) {
    ctx.fillStyle = `rgba(255,154,92,${(fog * 0.52).toFixed(3)})`;
    ctx.fillRect(0, y2, VIEW.width, y1 - y2);
  }
}

function drawBillboard(ctx, x, y, w, label) {
  const h = w * 0.42;
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(x - w * 0.04, y - h * 0.35, w * 0.08, h * 0.35);
  ctx.fillStyle = '#f1faee';
  roundedPath(ctx, x - w / 2, y - h, w, h * 0.68, Math.max(2, w * 0.03));
  ctx.fill();
  ctx.strokeStyle = '#e63946';
  ctx.lineWidth = Math.max(2, w * 0.025);
  ctx.stroke();
  displayText(ctx, label || 'AURORA', x, y - h * 0.66, {
    size: Math.max(9, w * 0.15), align: 'center', fill: '#1d3557', stroke: 'rgba(255,255,255,0.75)', lineWidth: Math.max(1, w * 0.012), shadow: false,
  });
}

function drawSprite(ctx, sprite, segment) {
  const destX = segment.p1.screen.x + sprite.offset * segment.p1.screen.w;
  const destY = segment.p1.screen.y;
  const clipY = segment.clip || VIEW.height;
  if (destY >= clipY + 90) return;
  const unit = clamp(segment.p1.screen.w * 0.52 * (sprite.scale || 1), 3, 176);

  if (sprite.kind === 'palm') {
    ctx.strokeStyle = '#7f4f24';
    ctx.lineWidth = Math.max(2, unit * 0.08);
    ctx.beginPath();
    ctx.moveTo(destX, destY);
    ctx.quadraticCurveTo(destX + unit * 0.12, destY - unit * 0.55, destX + unit * 0.28, destY - unit * 0.95);
    ctx.stroke();
    ctx.fillStyle = '#5b3a1e';
    ctx.beginPath();
    ctx.arc(destX + unit * 0.24, destY - unit * 0.9, Math.max(2, unit * 0.055), 0, Math.PI * 2);
    ctx.arc(destX + unit * 0.34, destY - unit * 0.88, Math.max(2, unit * 0.05), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1b9e57';
    ctx.lineWidth = Math.max(2, unit * 0.06);
    for (let i = 0; i < 7; i += 1) {
      const a = -0.25 - i * 0.4;
      ctx.beginPath();
      ctx.moveTo(destX + unit * 0.28, destY - unit * 0.95);
      ctx.quadraticCurveTo(destX + unit * 0.28 + Math.cos(a) * unit * 0.46, destY - unit * 1.06 + Math.sin(a) * unit * 0.2, destX + unit * 0.28 + Math.cos(a) * unit * 0.74, destY - unit * 0.78 + Math.sin(a) * unit * 0.28);
      ctx.stroke();
    }
  } else if (sprite.kind === 'lamp') {
    const arm = sprite.offset < 0 ? unit * 0.3 : -unit * 0.3;
    ctx.strokeStyle = '#22223b';
    ctx.lineWidth = Math.max(2, unit * 0.05);
    ctx.beginPath();
    ctx.moveTo(destX, destY);
    ctx.lineTo(destX, destY - unit * 1.06);
    ctx.lineTo(destX + arm, destY - unit * 1.06);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,230,109,0.28)';
    ctx.beginPath();
    ctx.arc(destX + arm, destY - unit * 1.03, Math.max(4, unit * 0.14), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(destX + arm, destY - unit * 1.03, Math.max(2, unit * 0.07), 0, Math.PI * 2);
    ctx.fill();
  } else if (sprite.kind === 'billboard') {
    drawBillboard(ctx, destX, destY, unit * 1.58, sprite.label);
  } else if (sprite.kind === 'container') {
    ctx.fillStyle = sprite.label || '#118ab2';
    ctx.fillRect(destX - unit * 0.75, destY - unit * 0.62, unit * 1.5, unit * 0.62);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(destX - unit * 0.75, destY - unit * 0.62, unit * 1.5, unit * 0.1);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = Math.max(1, unit * 0.025);
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(destX - unit * 0.75 + i * unit * 0.3, destY - unit * 0.62);
      ctx.lineTo(destX - unit * 0.75 + i * unit * 0.3, destY);
      ctx.stroke();
    }
  } else if (sprite.kind === 'tireStack') {
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i % 2 ? '#f8f9fa' : '#212529';
      ctx.beginPath();
      ctx.ellipse(destX, destY - i * unit * 0.16, unit * 0.28, unit * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sprite.kind === 'grandstand') {
    const w = unit * 1.78;
    const h = unit * 0.9;
    ctx.fillStyle = '#2b2d42';
    ctx.fillRect(destX - w / 2, destY - h, w, h);
    ctx.fillStyle = '#edf2f4';
    ctx.fillRect(destX - w / 2, destY - h - unit * 0.12, w, unit * 0.12);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(destX - w / 2, destY - h - unit * 0.2, w, unit * 0.08);
    for (let row = 0; row < 5; row += 1) {
      for (let i = 0; i < 22; i += 1) {
        ctx.fillStyle = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f8f9fa'][(i + row) % 5];
        ctx.fillRect(destX - w / 2 + 6 + (i * (w - 12)) / 22, destY - h + 8 + row * unit * 0.18, Math.max(2, unit * 0.06), Math.max(2, unit * 0.09));
      }
    }
  } else if (sprite.kind === 'lighthouse') {
    const h = unit * 2.12;
    ctx.fillStyle = 'rgba(255,230,109,0.18)';
    ctx.beginPath();
    ctx.moveTo(destX, destY - h - unit * 0.08);
    ctx.lineTo(destX + unit * 1.5, destY - h + unit * 0.25);
    ctx.lineTo(destX + unit * 1.5, destY - h + unit * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath();
    ctx.moveTo(destX - unit * 0.28, destY);
    ctx.lineTo(destX - unit * 0.18, destY - h);
    ctx.lineTo(destX + unit * 0.18, destY - h);
    ctx.lineTo(destX + unit * 0.28, destY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.fillRect(destX - unit * 0.23, destY - h * 0.72, unit * 0.46, unit * 0.22);
    ctx.fillRect(destX - unit * 0.26, destY - h * 0.38, unit * 0.52, unit * 0.22);
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(destX, destY - h - unit * 0.08, unit * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (sprite.kind === 'crane') {
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = Math.max(2, unit * 0.07);
    ctx.beginPath();
    ctx.moveTo(destX, destY);
    ctx.lineTo(destX, destY - unit * 1.72);
    ctx.lineTo(destX + unit * 1.18, destY - unit * 1.72);
    ctx.lineTo(destX + unit * 1.18, destY - unit * 0.95);
    ctx.stroke();
    ctx.fillStyle = '#118ab2';
    ctx.fillRect(destX + unit * 0.94, destY - unit * 0.95, unit * 0.48, unit * 0.3);
  } else if (sprite.kind === 'crowd') {
    for (let i = 0; i < 20; i += 1) {
      ctx.fillStyle = ['#ffd166', '#ef476f', '#06d6a0', '#f8f9fa'][(i * 2) % 4];
      const x = destX - unit * 0.72 + i * unit * 0.076;
      ctx.beginPath();
      ctx.arc(x, destY - unit * 0.23 - (i % 3) * unit * 0.05, Math.max(1.5, unit * 0.045), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - unit * 0.03, destY - unit * 0.18 - (i % 3) * unit * 0.05, unit * 0.06, unit * 0.18);
    }
  } else if (sprite.kind === 'sign') {
    ctx.fillStyle = '#f8f9fa';
    roundedPath(ctx, destX - unit * 0.42, destY - unit * 0.78, unit * 0.84, unit * 0.42, 4);
    ctx.fill();
    displayText(ctx, sprite.label || 'GP', destX, destY - unit * 0.57, {
      size: Math.max(10, unit * 0.24), align: 'center', fill: '#d92b3a', stroke: 'rgba(255,255,255,0.7)', lineWidth: Math.max(1, unit * 0.015), shadow: false,
    });
    ctx.fillStyle = '#22223b';
    ctx.fillRect(destX - unit * 0.03, destY - unit * 0.36, unit * 0.06, unit * 0.36);
  } else if (sprite.kind === 'cone') {
    ctx.fillStyle = '#ff8500';
    ctx.beginPath();
    ctx.moveTo(destX, destY - unit * 0.42);
    ctx.lineTo(destX + unit * 0.18, destY);
    ctx.lineTo(destX - unit * 0.18, destY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(destX - unit * 0.09, destY - unit * 0.24, unit * 0.18, unit * 0.07);
  } else if (sprite.kind === 'rock') {
    ctx.fillStyle = '#6c757d';
    ctx.beginPath();
    ctx.moveTo(destX - unit * 0.42, destY);
    ctx.lineTo(destX - unit * 0.2, destY - unit * 0.34);
    ctx.lineTo(destX + unit * 0.12, destY - unit * 0.46);
    ctx.lineTo(destX + unit * 0.42, destY - unit * 0.12);
    ctx.lineTo(destX + unit * 0.34, destY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(destX - unit * 0.2, destY - unit * 0.34);
    ctx.lineTo(destX + unit * 0.12, destY - unit * 0.46);
    ctx.lineTo(destX + unit * 0.2, destY - unit * 0.2);
    ctx.closePath();
    ctx.fill();
  } else if (sprite.kind === 'flags') {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(1, unit * 0.025);
    ctx.beginPath();
    ctx.moveTo(destX - unit * 0.65, destY - unit * 0.72);
    ctx.quadraticCurveTo(destX, destY - unit * 0.5, destX + unit * 0.65, destY - unit * 0.72);
    ctx.stroke();
    for (let i = 0; i < 7; i += 1) {
      const x = destX - unit * 0.6 + i * unit * 0.2;
      const y = destY - unit * 0.68 + Math.sin(i * 1.2) * unit * 0.04;
      ctx.fillStyle = ['#ffd166', '#ef476f', '#06d6a0', '#35d3ff'][(i + segment.index) % 4];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + unit * 0.14, y + unit * 0.05);
      ctx.lineTo(x + unit * 0.04, y + unit * 0.2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (sprite.kind === 'arch') {
    const w = segment.p1.screen.w * 2.05;
    const h = Math.max(34, unit * 1.55);
    ctx.fillStyle = '#111827';
    ctx.fillRect(destX - w / 2, destY - h, Math.max(4, unit * 0.09), h);
    ctx.fillRect(destX + w / 2 - Math.max(4, unit * 0.09), destY - h, Math.max(4, unit * 0.09), h);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(destX - w / 2, destY - h, w, Math.max(12, h * 0.22));
    displayText(ctx, sprite.label || 'AURORA GP', destX, destY - h + Math.max(12, h * 0.22) / 2, {
      size: clamp(unit * 0.24, 10, 30), align: 'center', fill: '#ffffff', lineWidth: Math.max(2, unit * 0.03), shadow: false,
    });
  }
}

function drawWheel(ctx, x, y, w, h, phase, side) {
  ctx.save();
  ctx.translate(x, y);
  const tire = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  tire.addColorStop(0, '#05070d');
  tire.addColorStop(0.42, '#3d4b63');
  tire.addColorStop(0.58, '#111827');
  tire.addColorStop(1, '#05070d');
  ctx.fillStyle = tire;
  roundedPath(ctx, -w / 2, -h / 2, w, h, w * 0.3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = Math.max(1, w * 0.05);
  ctx.stroke();

  ctx.save();
  roundedPath(ctx, -w / 2, -h / 2, w, h, w * 0.3);
  ctx.clip();
  ctx.strokeStyle = 'rgba(226,232,240,0.36)';
  ctx.lineWidth = Math.max(1, w * 0.07);
  const treadGap = h / 5;
  const treadOffset = ((phase * 22) % treadGap + treadGap) % treadGap;
  for (let i = -1; i < 7; i += 1) {
    const ty = -h / 2 + i * treadGap + treadOffset;
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, ty);
    ctx.lineTo(w * 0.42, ty + h * 0.035);
    ctx.stroke();
  }
  ctx.restore();

  const rimX = side * w * 0.16;
  ctx.fillStyle = '#0b1220';
  ctx.beginPath();
  ctx.ellipse(rimX, 0, w * 0.3, h * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = Math.max(1, w * 0.06);
  ctx.stroke();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = Math.max(1, w * 0.055);
  for (let i = 0; i < 5; i += 1) {
    const a = phase + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(rimX, 0);
    ctx.lineTo(rimX + Math.cos(a) * w * 0.24, Math.sin(a) * h * 0.24);
    ctx.stroke();
  }
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(rimX, 0, Math.max(1.5, w * 0.07), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function styleMetrics(style) {
  if (style === 'wing') return { lipW: 0.78, lipLift: 0.045, cabin: 0.82, fin: 0.1, bubble: false };
  if (style === 'bubble') return { lipW: 0.7, lipLift: 0.032, cabin: 0.92, fin: 0, bubble: true };
  if (style === 'wedge') return { lipW: 0.74, lipLift: 0.04, cabin: 0.74, fin: 0.16, bubble: false };
  if (style === 'tourer') return { lipW: 0.68, lipLift: 0.03, cabin: 0.96, fin: 0, bubble: true };
  if (style === 'retro') return { lipW: 0.66, lipLift: 0.028, cabin: 0.8, fin: 0.22, bubble: false };
  return { lipW: 0.73, lipLift: 0.038, cabin: 0.86, fin: 0.06, bubble: false };
}

function drawCar(ctx, x, y, w, car, options = {}) {
  const h = w * 0.54;
  const steer = options.steer || 0;
  const brake = Boolean(options.brake);
  const boost = Boolean(options.boost);
  const phase = options.phase || 0;
  const drift = options.drift || 0;
  const detail = w > 92;
  const metrics = styleMetrics(car.style);
  const light = shade(car.color, 76);
  const mid = car.color;
  const dark = shade(car.color, -74);
  const darker = shade(car.color, -122);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer * 0.035 - drift * steer * 0.05);

  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.11, w * 0.59, h * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.055, w * 0.5, h * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  if (boost) {
    for (const side of [-1, 1]) {
      const flame = ctx.createLinearGradient(0, h * 0.02, 0, h * 0.64);
      flame.addColorStop(0, '#fff7ae');
      flame.addColorStop(0.38, '#ff9f1c');
      flame.addColorStop(0.72, '#ff4d6d');
      flame.addColorStop(1, 'rgba(255,77,109,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(side * w * 0.13 - w * 0.055, h * 0.02);
      ctx.quadraticCurveTo(side * w * 0.13, h * 0.15, side * w * 0.13, h * 0.3);
      ctx.quadraticCurveTo(side * w * 0.13, h * 0.15, side * w * 0.13 + w * 0.055, h * 0.02);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawWheel(ctx, -w * 0.43, -h * 0.13, w * 0.18, h * 0.39, phase, -1);
  drawWheel(ctx, w * 0.43, -h * 0.13, w * 0.18, h * 0.39, phase, 1);

  ctx.fillStyle = '#070b14';
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, -h * 0.08);
  ctx.lineTo(w * 0.34, -h * 0.08);
  ctx.lineTo(w * 0.28, h * 0.055);
  ctx.lineTo(-w * 0.28, h * 0.055);
  ctx.closePath();
  ctx.fill();
  if (detail) {
    ctx.strokeStyle = 'rgba(203,213,225,0.5)';
    ctx.lineWidth = Math.max(1, w * 0.008);
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * w * 0.09, -h * 0.07);
      ctx.lineTo(i * w * 0.075, h * 0.045);
      ctx.stroke();
    }
  }
  for (const side of [-1, 1]) {
    const pipe = ctx.createRadialGradient(side * w * 0.13 - w * 0.012, -h * 0.025, 1, side * w * 0.13, -h * 0.015, w * 0.045);
    pipe.addColorStop(0, '#f8fafc');
    pipe.addColorStop(0.45, '#94a3b8');
    pipe.addColorStop(1, '#111827');
    ctx.fillStyle = pipe;
    ctx.beginPath();
    ctx.arc(side * w * 0.13, -h * 0.015, w * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }

  const body = ctx.createLinearGradient(0, -h * 0.94, 0, h * 0.04);
  body.addColorStop(0, light);
  body.addColorStop(0.24, mid);
  body.addColorStop(0.68, dark);
  body.addColorStop(1, darker);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.47, -h * 0.03);
  ctx.quadraticCurveTo(-w * 0.52, -h * 0.3, -w * 0.4, -h * 0.48);
  ctx.quadraticCurveTo(-w * 0.3, -h * 0.58, -w * 0.2, -h * metrics.cabin);
  ctx.quadraticCurveTo(0, -h * (metrics.cabin + 0.1), w * 0.2, -h * metrics.cabin);
  ctx.quadraticCurveTo(w * 0.3, -h * 0.58, w * 0.4, -h * 0.48);
  ctx.quadraticCurveTo(w * 0.52, -h * 0.3, w * 0.47, -h * 0.03);
  ctx.quadraticCurveTo(0, h * 0.045, -w * 0.47, -h * 0.03);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(3,7,18,0.72)';
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.stroke();

  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? shade(car.color, -38) : shade(car.color, -90);
    ctx.beginPath();
    ctx.moveTo(side * w * 0.2, -h * 0.72);
    ctx.quadraticCurveTo(side * w * 0.34, -h * 0.56, side * w * 0.43, -h * 0.42);
    ctx.quadraticCurveTo(side * w * 0.49, -h * 0.22, side * w * 0.45, -h * 0.04);
    ctx.lineTo(side * w * 0.28, -h * 0.04);
    ctx.quadraticCurveTo(side * w * 0.25, -h * 0.36, side * w * 0.2, -h * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(1, w * 0.01);
    ctx.beginPath();
    ctx.arc(side * w * 0.43, -h * 0.16, w * 0.105, Math.PI * 1.02, Math.PI * 1.98);
    ctx.stroke();
  }

  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? shade(car.color, -18) : shade(car.color, -106);
    ctx.beginPath();
    ctx.moveTo(side * w * 0.34, -h * 0.5);
    ctx.quadraticCurveTo(side * w * 0.55, -h * 0.38, side * w * 0.53, -h * 0.12);
    ctx.quadraticCurveTo(side * w * 0.5, -h * 0.02, side * w * 0.38, -h * 0.03);
    ctx.quadraticCurveTo(side * w * 0.34, -h * 0.26, side * w * 0.34, -h * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(5,10,22,0.55)';
    ctx.beginPath();
    ctx.ellipse(side * w * 0.43, -h * 0.14, w * 0.115, h * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(car.color, side < 0 ? 18 : -62);
    ctx.beginPath();
    ctx.moveTo(side * w * 0.25, -h * 0.44);
    ctx.lineTo(side * w * 0.38, -h * 0.38);
    ctx.lineTo(side * w * 0.36, -h * 0.24);
    ctx.lineTo(side * w * 0.25, -h * 0.28);
    ctx.closePath();
    ctx.fill();
    if (metrics.fin > 0) {
      ctx.fillStyle = shade(car.color, side < 0 ? 8 : -70);
      ctx.beginPath();
      ctx.moveTo(side * w * 0.36, -h * 0.48);
      ctx.lineTo(side * w * (0.36 + metrics.fin), -h * 0.58);
      ctx.lineTo(side * w * 0.42, -h * 0.34);
      ctx.closePath();
      ctx.fill();
    }
  }

  const deck = ctx.createLinearGradient(-w * 0.28, -h * 0.62, w * 0.28, -h * 0.28);
  deck.addColorStop(0, shade(car.color, 88));
  deck.addColorStop(0.45, shade(car.color, 34));
  deck.addColorStop(1, shade(car.color, -54));
  ctx.fillStyle = deck;
  ctx.beginPath();
  ctx.moveTo(-w * 0.24, -h * 0.58);
  ctx.quadraticCurveTo(0, -h * 0.68, w * 0.24, -h * 0.58);
  ctx.lineTo(w * 0.29, -h * 0.34);
  ctx.quadraticCurveTo(0, -h * 0.27, -w * 0.29, -h * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = Math.max(1, w * 0.009);
  ctx.beginPath();
  ctx.moveTo(-w * 0.2, -h * 0.56);
  ctx.quadraticCurveTo(0, -h * 0.63, w * 0.2, -h * 0.56);
  ctx.stroke();

  const glass = ctx.createLinearGradient(-w * 0.2, -h * 0.86, w * 0.2, -h * 0.5);
  glass.addColorStop(0, '#dff7ff');
  glass.addColorStop(0.32, '#67c7e8');
  glass.addColorStop(0.58, '#17365d');
  glass.addColorStop(1, '#071426');
  ctx.fillStyle = glass;
  ctx.beginPath();
  if (metrics.bubble) {
    ctx.moveTo(-w * 0.2, -h * 0.54);
    ctx.quadraticCurveTo(-w * 0.16, -h * 0.86, 0, -h * 0.9);
    ctx.quadraticCurveTo(w * 0.16, -h * 0.86, w * 0.2, -h * 0.54);
    ctx.quadraticCurveTo(0, -h * 0.47, -w * 0.2, -h * 0.54);
  } else {
    ctx.moveTo(-w * 0.19, -h * 0.54);
    ctx.lineTo(-w * 0.13, -h * 0.8);
    ctx.quadraticCurveTo(0, -h * 0.87, w * 0.13, -h * 0.8);
    ctx.lineTo(w * 0.19, -h * 0.54);
    ctx.quadraticCurveTo(0, -h * 0.48, -w * 0.19, -h * 0.54);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(3,7,18,0.75)';
  ctx.lineWidth = Math.max(1, w * 0.01);
  ctx.stroke();
  if (detail) {
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(1, w * 0.018);
    for (let i = -1; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * w * 0.11 - w * 0.08, -h * 0.5);
      ctx.lineTo(i * w * 0.11 + w * 0.04, -h * 0.85);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Driver silhouette stays dark so the rear glass reads clean, with no accent color over it.
  ctx.fillStyle = '#16233d';
  ctx.beginPath();
  ctx.arc(0, -h * 0.66, w * 0.052, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  roundedPath(ctx, -w * 0.045, -h * 0.685, w * 0.09, h * 0.045, w * 0.012);
  ctx.fill();
  if (detail) {
    ctx.strokeStyle = 'rgba(3,7,18,0.78)';
    ctx.lineWidth = Math.max(1, w * 0.012);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * w * 0.17, -h * 0.68);
      ctx.lineTo(side * w * 0.25, -h * 0.64);
      ctx.stroke();
      ctx.fillStyle = shade(car.color, side < 0 ? 24 : -46);
      roundedPath(ctx, side < 0 ? -w * 0.29 : w * 0.23, -h * 0.69, w * 0.06, h * 0.07, w * 0.012);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(5,10,22,0.72)';
    roundedPath(ctx, -w * 0.07, -h * 0.9, w * 0.14, h * 0.055, w * 0.014);
    ctx.fill();
  }

  // Center body stripe stops below the rear glass; the glass itself stays clean and dark.
  ctx.fillStyle = car.accent;
  ctx.beginPath();
  ctx.moveTo(-w * 0.04, -h * 0.455);
  ctx.lineTo(-w * 0.025, -h * 0.08);
  ctx.lineTo(w * 0.025, -h * 0.08);
  ctx.lineTo(w * 0.04, -h * 0.455);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fillRect(-w * 0.012, -h * 0.44, w * 0.018, h * 0.34);

  // Integrated ducktail lip: body-colored, low, and tucked into the rear deck.
  const lipHalfW = w * metrics.lipW * 0.5;
  const lipTopY = -h * (0.385 + metrics.lipLift);
  const lipBaseY = -h * 0.315;
  const lip = ctx.createLinearGradient(0, lipTopY, 0, lipBaseY);
  lip.addColorStop(0, shade(car.color, 58));
  lip.addColorStop(0.42, shade(car.color, 6));
  lip.addColorStop(1, shade(car.color, -88));
  ctx.fillStyle = lip;
  ctx.beginPath();
  ctx.moveTo(-lipHalfW, -h * 0.355);
  ctx.quadraticCurveTo(-lipHalfW * 0.58, lipTopY, 0, lipTopY);
  ctx.quadraticCurveTo(lipHalfW * 0.58, lipTopY, lipHalfW, -h * 0.355);
  ctx.lineTo(lipHalfW * 0.9, lipBaseY);
  ctx.quadraticCurveTo(0, -h * 0.292, -lipHalfW * 0.9, lipBaseY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(3,7,18,0.62)';
  ctx.lineWidth = Math.max(1, w * 0.009);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = Math.max(1, w * 0.01);
  ctx.beginPath();
  ctx.moveTo(-lipHalfW * 0.82, -h * 0.362);
  ctx.quadraticCurveTo(0, lipTopY + h * 0.012, lipHalfW * 0.82, -h * 0.362);
  ctx.stroke();
  ctx.fillStyle = 'rgba(3,7,18,0.34)';
  ctx.beginPath();
  ctx.moveTo(-lipHalfW * 0.88, lipBaseY);
  ctx.quadraticCurveTo(0, -h * 0.292, lipHalfW * 0.88, lipBaseY);
  ctx.lineTo(lipHalfW * 0.8, -h * 0.3);
  ctx.quadraticCurveTo(0, -h * 0.278, -lipHalfW * 0.8, -h * 0.3);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(5,10,22,0.88)';
  roundedPath(ctx, -w * 0.36, -h * 0.31, w * 0.72, h * 0.18, w * 0.025);
  ctx.fill();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const lx = side < 0 ? -w * 0.335 + i * w * 0.085 : w * 0.095 + i * w * 0.085;
      const lightGradient = ctx.createLinearGradient(lx, -h * 0.29, lx, -h * 0.19);
      lightGradient.addColorStop(0, brake ? '#ffb3c1' : '#ff8fa3');
      lightGradient.addColorStop(0.45, brake ? '#ff1744' : '#ff4d6d');
      lightGradient.addColorStop(1, '#8f1028');
      ctx.fillStyle = lightGradient;
      roundedPath(ctx, lx, -h * 0.285, w * 0.068, h * 0.085, w * 0.014);
      ctx.fill();
    }
  }
  if (brake) {
    ctx.fillStyle = 'rgba(255,23,68,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.235, w * 0.48, h * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.205, w * 0.145, h * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(3,7,18,0.65)';
  ctx.lineWidth = Math.max(1, w * 0.008);
  ctx.stroke();
  displayText(ctx, car.name, 0, -h * 0.2, {
    size: Math.max(7, w * 0.062), align: 'center', fill: '#111827', stroke: 'rgba(255,255,255,0.65)', lineWidth: Math.max(1, w * 0.008), shadow: false,
  });

  if (detail) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = Math.max(1, w * 0.011);
    ctx.beginPath();
    ctx.moveTo(-w * 0.34, -h * 0.5);
    ctx.quadraticCurveTo(-w * 0.12, -h * 0.62, w * 0.18, -h * 0.56);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w * 0.38, -h * 0.36);
    ctx.quadraticCurveTo(0, -h * 0.44, w * 0.38, -h * 0.36);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    for (const rx of [-0.42, -0.3, 0.3, 0.42]) {
      ctx.beginPath();
      ctx.arc(rx * w, -h * 0.42, Math.max(1, w * 0.008), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawGantry(ctx, segment, state) {
  const x = segment.p1.screen.x;
  const y = segment.p1.screen.y;
  const w = segment.p1.screen.w;
  const scale = segment.p1.screen.scale;
  const postH = Math.max(44, scale * VIEW.height * 780);
  ctx.fillStyle = '#111827';
  ctx.fillRect(x - w - 8, y - postH, Math.max(4, w * 0.035), postH);
  ctx.fillRect(x + w - Math.max(4, w * 0.035) + 8, y - postH, Math.max(4, w * 0.035), postH);
  const bannerY = y - postH;
  const bannerH = Math.max(16, postH * 0.28);
  for (let i = 0; i < 16; i += 1) {
    ctx.fillStyle = i % 2 ? '#111827' : '#f8fafc';
    ctx.fillRect(x - w + (2 * w * i) / 16, bannerY, (2 * w) / 16, bannerH * 0.35);
  }
  ctx.fillStyle = '#e63946';
  ctx.fillRect(x - w, bannerY + bannerH * 0.35, w * 2, bannerH * 0.65);
  displayText(ctx, 'AURORA GP', x, bannerY + bannerH * 0.68, {
    size: clamp(w * 0.16, 11, 44), align: 'center', fill: '#ffffff', lineWidth: Math.max(2, w * 0.018), shadow: false,
  });
  if (state.phase === 'countdown') {
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = state.countdown > 2.2 - i ? '#ff1744' : '#00e676';
      ctx.beginPath();
      ctx.arc(x - w * 0.18 + i * w * 0.18, bannerY + bannerH + 18, clamp(w * 0.045, 4, 13), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawParticles(ctx, state, playerScreen) {
  const p = state.player;
  const particles = state.particles || [];
  for (const particle of particles) {
    const alpha = clamp(particle.life, 0, 1);
    ctx.fillStyle = particle.kind === 'spark' ? `rgba(255,210,63,${alpha})` : `rgba(226,232,240,${alpha * 0.55})`;
    ctx.beginPath();
    ctx.arc(playerScreen.x + particle.x, playerScreen.y + particle.y, particle.r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.drift > 0.12) {
    for (let i = 0; i < 20; i += 1) {
      const side = i % 2 ? -1 : 1;
      const x = playerScreen.x + side * (118 + (i * 13) % 92);
      const y = playerScreen.y + 8 + (i * 7) % 30;
      ctx.fillStyle = `rgba(226,232,240,${0.28 + p.drift * 0.34})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 22 + (i % 4) * 7, 10 + (i % 3) * 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,79,216,0.9)' : 'rgba(255,210,63,0.85)';
      ctx.fillRect(x + side * 18, y - 18 - (i % 5) * 4, 4, 4);
    }
  }
  if (p.scrape > 0.2) {
    ctx.fillStyle = 'rgba(255,210,63,0.9)';
    for (let i = 0; i < 16; i += 1) {
      ctx.fillRect(playerScreen.x - 150 + (i * 19) % 300, playerScreen.y - 42 - (i % 4) * 8, 5, 3);
    }
  }
  if (p.offRoad && p.speed > 3600) {
    ctx.fillStyle = 'rgba(232,176,106,0.32)';
    for (let i = 0; i < 12; i += 1) {
      ctx.beginPath();
      ctx.ellipse(playerScreen.x - 130 + (i * 23) % 260, playerScreen.y + 4 + (i % 3) * 7, 18 + (i % 4) * 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (p.speed > 9100) {
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i += 1) {
      const y = 90 + i * 42;
      const len = 70 + (i % 4) * 28;
      ctx.beginPath();
      ctx.moveTo(i % 2 ? 30 : VIEW.width - 30 - len, y);
      ctx.lineTo(i % 2 ? 30 + len : VIEW.width - 30, y + 12);
      ctx.stroke();
    }
  }
}

function formatTime(seconds) {
  const safe = Math.max(0, seconds || 0);
  const m = Math.floor(safe / 60);
  const s = safe - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function segmentedMeter(ctx, x, y, w, h, value, segments, activeStops) {
  const gap = 3;
  const segW = (w - gap * (segments - 1)) / segments;
  const active = Math.round(clamp(value, 0, 1) * segments);
  for (let i = 0; i < segments; i += 1) {
    const sx = x + i * (segW + gap);
    ctx.save();
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.translate(h * 0.18, 0);
    if (i < active) {
      const gradient = ctx.createLinearGradient(sx, y, sx + segW, y + h);
      for (const [offset, color] of activeStops) gradient.addColorStop(offset, color);
      ctx.fillStyle = gradient;
      roundedPath(ctx, sx, y, segW, h, 3);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = 2;
    roundedPath(ctx, sx, y, segW, h, 3);
    ctx.stroke();
    ctx.restore();
  }
}

function minimapPoints(track) {
  if (mapCache.has(track)) return mapCache.get(track);
  const raw = [{ x: 0, y: 0 }];
  let heading = -Math.PI / 2;
  let x = 0;
  let y = 0;
  for (const segment of track.segments) {
    heading += segment.curve * 0.016;
    x += Math.cos(heading);
    y += Math.sin(heading);
    raw.push({ x, y });
  }
  const xs = raw.map((p) => p.x);
  const ys = raw.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const points = raw.map((p) => ({ x: (p.x - minX) / spanX, y: (p.y - minY) / spanY }));
  mapCache.set(track, points);
  return points;
}

function drawMinimap(ctx, state) {
  const x = 452;
  const y = 24;
  const w = 376;
  const h = 104;
  const points = minimapPoints(state.track);
  displayText(ctx, 'AURORA COAST', x + w / 2, y + 8, {
    size: 17, align: 'center', fill: '#bff3ff', lineWidth: 5, skew: -0.08,
  });
  const mapY = y + 24;
  const mapH = h - 30;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(2,4,14,0.75)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  points.forEach((point, i) => {
    const px = x + 14 + point.x * (w - 28);
    const py = mapY + point.y * mapH;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  const rows = standings(state);
  for (const row of rows) {
    const lapProgress = (((row.car.z % state.track.trackLength) + state.track.trackLength) % state.track.trackLength) / state.track.trackLength;
    const index = clamp(Math.floor(lapProgress * (points.length - 1)), 0, points.length - 1);
    const point = points[index];
    const px = x + 14 + point.x * (w - 28);
    const py = mapY + point.y * mapH;
    ctx.fillStyle = row.car.id === 'player' ? PALETTE.accent : row.car.color;
    ctx.beginPath();
    ctx.arc(px, py, row.car.id === 'player' ? 8 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  const start = points[0];
  displayText(ctx, 'S/F', x + 14 + start.x * (w - 28), mapY + start.y * mapH - 13, {
    size: 13, align: 'center', fill: '#ffffff', lineWidth: 4,
  });
}

function drawSpeedometer(ctx, state) {
  const p = state.player;
  const cx = 1112;
  const cy = 604;
  const radius = 94;
  const speedKmh = Math.round((p.speed / RACE.boostSpeed) * 330);
  const ratio = clamp(speedKmh / 330, 0, 1);
  const start = Math.PI * 0.78;
  const sweep = Math.PI * 1.44;
  const gear = clamp(1 + Math.floor(clamp(p.speed / RACE.maxSpeed, 0, 0.999) * 6), 1, 6);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(2,4,14,0.7)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, start, start + sweep);
  ctx.stroke();
  ctx.strokeStyle = p.boost > 0 ? PALETTE.magenta : PALETTE.cyan;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, start, start + sweep * ratio);
  ctx.stroke();
  ctx.shadowBlur = 0;
  for (let i = 0; i <= 8; i += 1) {
    const a = start + (sweep * i) / 8;
    const inner = radius - 14;
    const outer = radius + 3;
    ctx.strokeStyle = i >= 7 ? '#ff5d73' : '#ffffff';
    ctx.lineWidth = i % 2 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
    if (i % 2 === 0 && i < 8) {
      displayText(ctx, String(i * 40), cx + Math.cos(a) * (radius - 29), cy + Math.sin(a) * (radius - 29), {
        size: 13, align: 'center', fill: '#e0f7ff', lineWidth: 4,
      });
    }
  }
  const needle = start + sweep * ratio;
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(needle) * 14, cy - Math.sin(needle) * 14);
  ctx.lineTo(cx + Math.cos(needle) * (radius - 18), cy + Math.sin(needle) * (radius - 18));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  displayText(ctx, String(speedKmh), cx, cy + 28, {
    size: 48, align: 'center', stops: [[0, '#ffffff'], [0.55, '#bff3ff'], [1, '#35d3ff']], skew: -0.06,
  });
  displayText(ctx, 'KM/H', cx, cy + 56, { size: 15, align: 'center', fill: PALETTE.accent, lineWidth: 5 });
  displayText(ctx, `GEAR ${gear}`, cx, cy + 78, { size: 20, align: 'center', fill: '#ffffff', lineWidth: 6, skew: -0.06 });
  if (p.boost > 0) displayText(ctx, 'BOOST!', cx, cy - 74, { size: 24, align: 'center', fill: PALETTE.magenta, lineWidth: 7, rotate: -0.04 });
}

function drawHud(ctx, state) {
  const p = state.player;
  const rows = standings(state);
  const playerIndex = rows.findIndex((row) => row.car.id === 'player');
  const pos = playerIndex + 1;
  const ahead = rows[playerIndex - 1];
  const behind = rows[playerIndex + 1];
  const currentLapTime = state.phase === 'racing' ? Math.max(0, state.time - (p.lapStartTime || 0)) : 0;
  const raceProgress = clamp(p.z / (state.track.trackLength * RACE.laps), 0, 1);

  displayText(ctx, 'POSITION', 30, 34, { size: 17, fill: '#bff3ff', lineWidth: 5, skew: -0.08, tracking: 3 });
  displayText(ctx, `P${pos}`, 28, 82, {
    size: 76, stops: [[0, '#fff7ae'], [0.5, PALETTE.accent], [1, '#ff8500']], skew: -0.08, tracking: 0,
  });
  displayText(ctx, '/ 8', 132, 88, { size: 30, fill: '#ffffff', lineWidth: 7, tracking: 1 });
  displayText(ctx, `LAP ${p.lap}/${RACE.laps}`, 30, 132, { size: 34, fill: '#ffffff', lineWidth: 8, skew: -0.06, tracking: 1.5 });
  if (ahead) {
    const gap = (ahead.distance - rows[playerIndex].distance) / Math.max(p.speed, 4200);
    displayText(ctx, `AHEAD ${ahead.car.name} +${gap.toFixed(2)}s`, 30, 164, { size: 19, fill: '#ffd6e0', lineWidth: 6 });
  }
  if (behind) {
    const gap = (rows[playerIndex].distance - behind.distance) / Math.max(behind.car.speed, 4200);
    displayText(ctx, `BEHIND ${behind.car.name} -${gap.toFixed(2)}s`, 30, 190, { size: 19, fill: '#c8ffe2', lineWidth: 6 });
  }

  drawMinimap(ctx, state);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(520, 142);
  ctx.lineTo(760, 142);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.moveTo(520, 142);
  ctx.lineTo(520 + raceProgress * 240, 142);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(520 + raceProgress * 240, 142, 6, 0, Math.PI * 2);
  ctx.fill();
  displayText(ctx, `RACE ${Math.round(raceProgress * 100)}%`, 640, 162, { size: 16, align: 'center', fill: '#e0f7ff', lineWidth: 5 });

  displayText(ctx, 'TIME', 1250, 34, { size: 17, align: 'right', fill: '#bff3ff', lineWidth: 5, skew: -0.08, tracking: 3 });
  displayText(ctx, formatTime(state.time), 1250, 72, { size: 43, align: 'right', fill: '#ffffff', lineWidth: 9, skew: -0.05, tracking: 0 });
  displayText(ctx, `LAP ${formatTime(currentLapTime)}`, 1250, 108, { size: 23, align: 'right', fill: '#e0f7ff', lineWidth: 6 });
  displayText(ctx, p.bestLapTime ? `BEST ${formatTime(p.bestLapTime)}` : 'BEST --', 1250, 136, {
    size: 21, align: 'right', fill: p.bestLapTime ? PALETTE.accent : '#ffffff', lineWidth: 6,
  });
  if (p.lastLapTime) displayText(ctx, `LAST ${formatTime(p.lastLapTime)}`, 1250, 162, { size: 19, align: 'right', fill: '#cbd5e1', lineWidth: 5 });

  const nitro = clamp(Math.max(p.driftCharge, p.boost / 1.7), 0, 1);
  displayText(ctx, p.boost > 0 ? 'NITRO BOOST' : 'NITRO', 30, 548, {
    size: 25, fill: p.boost > 0 ? PALETTE.magenta : '#ffffff', lineWidth: 7, skew: -0.07,
  });
  segmentedMeter(ctx, 30, 574, 302, 20, nitro, 12, [[0, '#35d3ff'], [0.62, '#7c4dff'], [1, '#ff4fd8']]);
  if (p.drift > 0.15) {
    displayText(ctx, `DRIFT +${Math.round(p.driftScore || 0)}`, 30, 626, {
      size: 30, stops: [[0, '#fff7ae'], [0.55, '#ff9f1c'], [1, '#ff4fd8']], lineWidth: 8, rotate: -0.03,
    });
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i += 1) {
      const cx = 252 + i * 28;
      ctx.beginPath();
      ctx.moveTo(cx, 614);
      ctx.lineTo(cx + 16, 626);
      ctx.lineTo(cx, 638);
      ctx.stroke();
    }
  } else if (p.driftCharge > 0.7) {
    displayText(ctx, 'DRIFT READY', 30, 626, { size: 26, fill: PALETTE.cyan, lineWidth: 7, rotate: -0.02 });
  } else {
    displayText(ctx, `TOP ${Math.round(((p.topSpeed || p.speed) / RACE.boostSpeed) * 330)} KM/H`, 30, 626, {
      size: 20, fill: '#e0f7ff', lineWidth: 6,
    });
  }

  drawSpeedometer(ctx, state);

  if (p.offRoad && state.phase === 'racing') {
    displayText(ctx, 'OFF ROAD!', VIEW.width / 2, 492, {
      size: 34, align: 'center', fill: '#ffb703', lineWidth: 9, rotate: -0.03,
    });
  }

  if (state.phase === 'countdown') {
    const label = state.countdown > 2.2 ? '3' : state.countdown > 1.2 ? '2' : state.countdown > 0.2 ? '1' : 'GO!';
    const frac = clamp(state.countdown % 1, 0, 1);
    const scale = label === 'GO!' ? 1.08 : 1 + (1 - frac) * 0.18;
    ctx.save();
    ctx.translate(VIEW.width / 2, 238);
    ctx.scale(scale, scale);
    ctx.strokeStyle = label === 'GO!' ? '#00e676' : '#ffffff';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();
    ctx.restore();
    displayText(ctx, label, VIEW.width / 2, 238, {
      size: label === 'GO!' ? 92 : 118, align: 'center', fill: label === 'GO!' ? '#00e676' : '#ffffff', lineWidth: 15, rotate: -0.03,
    });
  }
  displayText(ctx, 'ESC PAUSE', VIEW.width / 2, 708, {
    size: 17, align: 'center', fill: 'rgba(255,255,255,0.85)', lineWidth: 5,
  });
  if (state.phase === 'countdown') {
    // countdown banner is drawn by the branch above
  } else if (state.message && state.messageTimer > 0) {
    displayText(ctx, state.message, VIEW.width / 2, 150, {
      size: state.message.length > 7 ? 64 : 84,
      align: 'center',
      stops: state.message === 'GO!' ? [[0, '#d9ffe8'], [1, '#00e676']] : [[0, '#ffffff'], [0.55, '#ffe45e'], [1, '#ff8500']],
      lineWidth: 13,
      rotate: -0.025,
      skew: -0.05,
    });
  }
}

function drawCheckeredLine(ctx, x, y, w, cell) {
  for (let i = 0; i < Math.floor(w / cell); i += 1) {
    for (let r = 0; r < 2; r += 1) {
      ctx.fillStyle = (i + r) % 2 ? '#111827' : '#f8fafc';
      ctx.fillRect(x + i * cell, y + r * cell, cell, cell);
    }
  }
}

function drawTitle(ctx, state) {
  drawGame(ctx, state, { title: true });
  displayText(ctx, 'AURORA GP', VIEW.width / 2, 164, {
    size: 104, align: 'center', stops: [[0, '#ffffff'], [0.48, '#ffe45e'], [1, '#ff8500']], lineWidth: 15, rotate: -0.025, skew: -0.06, tracking: 2,
  });
  displayText(ctx, 'SUNSET COAST GRAND PRIX', VIEW.width / 2, 236, {
    size: 35, align: 'center', fill: PALETTE.cyan, lineWidth: 8, skew: -0.06, tracking: 4,
  });
  drawCheckeredLine(ctx, VIEW.width / 2 - 210, 268, 420, 14);
  displayText(ctx, '3 LAPS · 8 CARS · DRIFT FOR BOOST', VIEW.width / 2, 324, {
    size: 29, align: 'center', fill: '#ffffff', lineWidth: 7, body: true, weight: 800, tracking: 1.5,
  });
  displayText(ctx, 'WASD / ARROWS DRIVE · SPACE DRIFT', VIEW.width / 2, 364, {
    size: 24, align: 'center', fill: '#e0f7ff', lineWidth: 6, body: true, weight: 700, tracking: 1,
  });
  displayText(ctx, 'START RACE', VIEW.width / 2, 438, {
    size: 42, align: 'center', stops: [[0, '#fff7ae'], [1, '#ff8500']], lineWidth: 10, rotate: -0.02,
  });
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2 - 132, 466);
  ctx.lineTo(VIEW.width / 2 + 132, 466);
  ctx.stroke();
}

function drawGarageBackdrop(ctx, skin) {
  // Full-screen showroom: this intentionally replaces the race scene rather
  // than overlaying a menu on top of gameplay.
  const wall = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  wall.addColorStop(0, '#1b0f4d');
  wall.addColorStop(0.52, '#2a1464');
  wall.addColorStop(1, '#0a1028');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 2;
  for (let x = 80; x < VIEW.width; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 500);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  roundedPath(ctx, 226, 58, 828, 452, 44);
  ctx.fill();
  ctx.strokeStyle = skin.color;
  ctx.lineWidth = 6;
  roundedPath(ctx, 226, 58, 828, 452, 44);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(53,211,255,0.75)';
  ctx.lineWidth = 3;
  roundedPath(ctx, 246, 78, 788, 412, 36);
  ctx.stroke();

  for (const x of [310, 640, 970]) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 72);
    ctx.stroke();
    const lamp = ctx.createRadialGradient(x, 92, 4, x, 92, 92);
    lamp.addColorStop(0, 'rgba(255,244,180,0.95)');
    lamp.addColorStop(0.35, 'rgba(255,210,63,0.34)');
    lamp.addColorStop(1, 'rgba(255,210,63,0)');
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(x, 92, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.ellipse(x, 84, 34, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const [x, color] of [[92, PALETTE.magenta], [1128, PALETTE.cyan]]) {
    ctx.fillStyle = 'rgba(8,10,30,0.72)';
    roundedPath(ctx, x, 150, 60, 300, 22);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    roundedPath(ctx, x, 150, 60, 300, 22);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 30, 205, 15, 0, Math.PI * 2);
    ctx.arc(x + 30, 395, 15, 0, Math.PI * 2);
    ctx.fill();
  }

  const floor = ctx.createLinearGradient(0, 486, 0, VIEW.height);
  floor.addColorStop(0, '#20144f');
  floor.addColorStop(1, '#070b1d');
  ctx.fillStyle = floor;
  ctx.beginPath();
  ctx.moveTo(0, 500);
  ctx.lineTo(VIEW.width, 500);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.lineTo(0, VIEW.height);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(53,211,255,0.22)';
  ctx.lineWidth = 2;
  for (let i = -8; i <= 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(VIEW.width / 2 + i * 54, 500);
    ctx.lineTo(VIEW.width / 2 + i * 150, VIEW.height);
    ctx.stroke();
  }
  for (const y of [528, 566, 614, 674]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW.width, y);
    ctx.stroke();
  }
  ctx.fillStyle = skin.color;
  ctx.globalAlpha = 0.24;
  ctx.beginPath();
  ctx.ellipse(VIEW.width / 2, 558, 366, 54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(VIEW.width / 2, 558, 366, 54, 0, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 42; i += 1) {
    ctx.fillStyle = ['#ffd23f', '#35d3ff', '#ff4fd8', '#80ed99'][i % 4];
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(54 + ((i * 113) % 1172), 44 + ((i * 67) % 420), 3 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGarage(ctx, state) {
  const skin = SKINS[state.skinIndex || 0];
  drawGarageBackdrop(ctx, skin);
  displayText(ctx, 'GARAGE', VIEW.width / 2, 92, {
    size: 72, align: 'center', stops: [[0, '#ffffff'], [0.48, '#ffe45e'], [1, '#ff8500']], lineWidth: 12, rotate: -0.02, skew: -0.05, tracking: 3,
  });
  displayText(ctx, 'CHOOSE YOUR SKIN', VIEW.width / 2, 140, {
    size: 28, align: 'center', fill: PALETTE.cyan, lineWidth: 7, skew: -0.05, tracking: 3.5,
  });
  drawCheckeredLine(ctx, VIEW.width / 2 - 190, 158, 380, 12);
  displayText(ctx, '◀ ▶ CHOOSE SKIN · ENTER START RACE', VIEW.width / 2, 200, {
    size: 24, align: 'center', fill: '#ffffff', lineWidth: 6, body: true, weight: 800, tracking: 1,
  });
  ctx.fillStyle = 'rgba(5,8,20,0.42)';
  ctx.beginPath();
  ctx.ellipse(VIEW.width / 2, 548, 330, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  drawCar(ctx, VIEW.width / 2, 556, 600, state.player, { steer: 0, brake: false, phase: 0 });
  ctx.fillStyle = 'rgba(5,8,24,0.68)';
  roundedPath(ctx, 178, 588, 924, 126, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 3;
  roundedPath(ctx, 178, 588, 924, 126, 26);
  ctx.stroke();
  displayText(ctx, skin.name, VIEW.width / 2, 612, {
    size: 40, align: 'center', stops: [[0, '#ffffff'], [1, skin.color]], lineWidth: 9, rotate: -0.015, tracking: 1.5,
  });
  displayText(ctx, state.player.team.toUpperCase(), VIEW.width / 2, 646, {
    size: 20, align: 'center', fill: '#e0f7ff', lineWidth: 5, body: true, weight: 800, tracking: 2.5,
  });
  const swatchW = 92;
  const gap = 18;
  const totalW = SKINS.length * swatchW + (SKINS.length - 1) * gap;
  const startX = VIEW.width / 2 - totalW / 2;
  SKINS.forEach((item, i) => {
    const x = startX + i * (swatchW + gap);
    const selected = i === (state.skinIndex || 0);
    const y = selected ? 668 : 676;
    ctx.fillStyle = item.color;
    roundedPath(ctx, x, y, swatchW, 30, 9);
    ctx.fill();
    ctx.fillStyle = item.accent;
    ctx.fillRect(x + 10, y + 20, swatchW - 20, 5);
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = selected ? 4 : 2;
    roundedPath(ctx, x, y, swatchW, 30, 9);
    ctx.stroke();
    if (selected) {
      displayText(ctx, '▼', x + swatchW / 2, y - 6, { size: 20, align: 'center', fill: '#ffffff', lineWidth: 5 });
    }
  });
  displayText(ctx, '◀', startX - 44, 694, { size: 34, align: 'center', fill: '#ffffff', lineWidth: 7 });
  displayText(ctx, '▶', startX + totalW + 44, 694, { size: 34, align: 'center', fill: '#ffffff', lineWidth: 7 });
}

function drawPause(ctx, state) {
  ctx.fillStyle = 'rgba(5,8,20,0.58)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(8,10,32,0.9)';
  roundedPath(ctx, 318, 188, 644, 356, 34);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 5;
  roundedPath(ctx, 318, 188, 644, 356, 34);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,79,216,0.85)';
  ctx.lineWidth = 3;
  roundedPath(ctx, 334, 204, 612, 324, 28);
  ctx.stroke();
  displayText(ctx, 'PAUSED', VIEW.width / 2, 300, {
    size: 92, align: 'center', stops: [[0, '#ffffff'], [0.5, '#ffe45e'], [1, '#ff8500']], lineWidth: 15, rotate: -0.02, skew: -0.05,
  });
  drawCheckeredLine(ctx, VIEW.width / 2 - 210, 326, 420, 12);
  displayText(ctx, 'ESC / P — RESUME', VIEW.width / 2, 392, {
    size: 32, align: 'center', fill: '#ffffff', lineWidth: 7, body: true, weight: 800, tracking: 1.5,
  });
  displayText(ctx, 'ENTER — RESTART TO GARAGE', VIEW.width / 2, 442, {
    size: 32, align: 'center', fill: PALETTE.cyan, lineWidth: 7, body: true, weight: 800, tracking: 1.5,
  });
  displayText(ctx, 'WASD / ARROWS DRIVE · SPACE DRIFT', VIEW.width / 2, 492, {
    size: 24, align: 'center', fill: '#e0f7ff', lineWidth: 6, body: true, weight: 700, tracking: 1,
  });
}

function drawResults(ctx, state) {
  const rows = standings(state);
  const pos = playerPosition(state);
  const p = state.player;
  for (let i = 0; i < 78; i += 1) {
    const seed = Math.sin((i + 1) * 999.7) * 10000;
    const x = (seed - Math.floor(seed)) * VIEW.width;
    const y = 30 + ((i * 47) % 190);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((i % 7) * 0.37);
    ctx.fillStyle = ['#ffd23f', '#35d3ff', '#ff4fd8', '#00e676', '#ffffff'][i % 5];
    ctx.fillRect(-7, -2, 14, 4);
    ctx.restore();
  }
  displayText(ctx, `P${pos} FINISH!`, VIEW.width / 2, 108, {
    size: 76, align: 'center', stops: [[0, '#ffffff'], [0.5, '#ffe45e'], [1, '#ff8500']], lineWidth: 14, rotate: -0.025, skew: -0.05,
  });
  drawCheckeredLine(ctx, VIEW.width / 2 - 250, 146, 500, 12);
  ctx.fillStyle = 'rgba(5,8,20,0.55)';
  roundedPath(ctx, VIEW.width / 2 - 332, 162, 664, 292, 18);
  ctx.fill();
  rows.forEach((row, i) => {
    const y = 188 + i * 33;
    const isPlayer = row.car.id === 'player';
    displayText(ctx, `${i + 1}`, VIEW.width / 2 - 292, y, {
      size: 30, align: 'center', fill: isPlayer ? PALETTE.accent : '#ffffff', lineWidth: 7,
    });
    displayText(ctx, row.car.name, VIEW.width / 2 - 252, y, {
      size: 28, fill: isPlayer ? PALETTE.accent : '#ffffff', lineWidth: 6, body: true, weight: 800, tracking: 0.5,
    });
    displayText(ctx, row.car.team, VIEW.width / 2 - 112, y, {
      size: 21, fill: '#e0f7ff', lineWidth: 5, body: true, weight: 700, tracking: 1,
    });
    displayText(ctx, row.car.finishTime === null ? `${Math.round(row.progress * 100)}%` : formatTime(row.car.finishTime), VIEW.width / 2 + 292, y, {
      size: 24, align: 'right', fill: '#ffffff', lineWidth: 6, tracking: 0,
    });
    ctx.strokeStyle = isPlayer ? 'rgba(255,210,63,0.85)' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = isPlayer ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(VIEW.width / 2 - 310, y + 15);
    ctx.lineTo(VIEW.width / 2 + 310, y + 15);
    ctx.stroke();
  });
  displayText(ctx, `BEST ${p.bestLapTime ? formatTime(p.bestLapTime) : '--'} · TOP ${Math.round(((p.topSpeed || 0) / RACE.boostSpeed) * 330)} KM/H · DRIFT ${Math.round(p.driftScore || 0)}`, VIEW.width / 2, 486, {
    size: 25, align: 'center', fill: '#e0f7ff', lineWidth: 8,
  });
  displayText(ctx, 'ENTER — RACE AGAIN', VIEW.width / 2, 694, {
    size: 25, align: 'center', fill: PALETTE.cyan, lineWidth: 8, rotate: -0.015,
  });
}

export function drawGame(ctx, state, options = {}) {
  const track = state.track;
  const position = state.player.z % track.trackLength;
  const playerZ = VIEW.cameraHeight * VIEW.cameraDepth;
  const baseSegment = segmentAt(track, position);
  const basePercent = percentRemaining(position);
  const playerSegment = segmentAt(track, position + playerZ);
  const playerPercent = percentRemaining(position + playerZ);
  const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
  let maxy = VIEW.height;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const visible = [];

  drawSky(ctx, state, position * 0.02 + state.player.x * 90);

  for (let n = 0; n < VIEW.drawDistance; n += 1) {
    const segment = track.segments[(baseSegment.index + n) % track.segmentCount];
    segment.looped = segment.index < baseSegment.index;
    segment.fog = 1 - exponentialFog(n / VIEW.drawDistance);
    segment.clip = maxy;
    const cameraZ = position - (segment.looped ? track.trackLength : 0);
    project(segment.p1, state.player.x * VIEW.roadWidth - x, VIEW.cameraHeight + playerY, cameraZ);
    project(segment.p2, state.player.x * VIEW.roadWidth - x - dx, VIEW.cameraHeight + playerY, cameraZ);
    x += dx;
    dx += segment.curve;
    if (segment.p1.camera.z <= VIEW.cameraDepth || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxy) continue;
    visible.push(segment);
    drawSegment(ctx, segment, segment.p1.screen.x, segment.p1.screen.y, segment.p1.screen.w, segment.p2.screen.x, segment.p2.screen.y, segment.p2.screen.w, segment.fog);
    maxy = segment.p1.screen.y;
  }

  for (let n = visible.length - 1; n >= 0; n -= 1) {
    const segment = visible[n];
    for (const sprite of segment.sprites) drawSprite(ctx, sprite, segment);
    if (segment.index === 6 && state.phase !== 'finished' && !options.title) drawGantry(ctx, segment, state);
    for (const rival of state.rivals) {
      const dz = rival.z - state.player.z;
      if (dz < -150 || dz > VIEW.drawDistance * VIEW.segmentLength) continue;
      const rivalSegment = segmentAt(track, rival.z % track.trackLength);
      if (rivalSegment.index !== segment.index) continue;
      const destX = segment.p1.screen.x + rival.x * segment.p1.screen.w;
      const destY = segment.p1.screen.y;
      const destW = clamp(segment.p1.screen.w * 0.36, 18, 320);
      if (destY < (segment.clip || VIEW.height) + 40) {
        drawCar(ctx, destX, destY, destW, rival, {
          brake: rival.speed < 5000,
          phase: rival.z * 0.018,
        });
      }
    }
  }

  const playerScreen = {
    x: VIEW.width / 2 + state.player.x * 42 + (options.steer || 0) * 18,
    y: VIEW.height - 64,
  };
  drawParticles(ctx, state, playerScreen);
  drawCar(ctx, playerScreen.x, playerScreen.y, 402, state.player, {
    steer: options.steer || 0,
    brake: Boolean(options.brake),
    boost: state.player.boost > 0,
    phase: state.player.z * 0.018,
    drift: state.player.drift,
  });

  if (!options.title && state.phase !== 'finished') drawHud(ctx, state);
  if (state.phase === 'finished' && !options.title) drawResults(ctx, state);
}

export function drawFrame(ctx, state, options = {}) {
  if (state.phase === 'garage') {
    drawGarage(ctx, state);
    return;
  }
  if (options.title) drawTitle(ctx, state);
  else drawGame(ctx, state, options);
  if (state.paused && state.phase !== 'finished') drawPause(ctx, state);
}
