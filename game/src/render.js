import { PALETTE, RACE, VIEW, clamp, lerp } from './config.js';
import { exponentialFog, percentRemaining, segmentAt } from './track.js';
import { playerPosition, standings } from './sim.js';

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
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
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 80);
  gradient.addColorStop(0, PALETTE.skyTop);
  gradient.addColorStop(0.48, PALETTE.skyMid);
  gradient.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1010 - skyOffset * 0.2, 150, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,214,110,0.25)';
  ctx.beginPath();
  ctx.arc(1010 - skyOffset * 0.2, 150, 92, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 9; i += 1) {
    const x = ((i * 173 - skyOffset * 0.35) % 1400 + 1400) % 1400 - 80;
    const y = 54 + (i % 3) * 34;
    ctx.beginPath();
    ctx.ellipse(x, y, 74, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 42, y + 4, 54, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#241b4d';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.horizon);
  for (let x = 0; x <= VIEW.width; x += 80) {
    const peak = 236 + Math.sin((x + skyOffset) * 0.012) * 26 + (x % 160 === 0 ? -18 : 0);
    ctx.lineTo(x, peak);
  }
  ctx.lineTo(VIEW.width, VIEW.horizon);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#171233';
  for (let i = 0; i < 26; i += 1) {
    const bw = 34 + (i % 4) * 12;
    const bh = 54 + ((i * 37) % 86);
    const x = ((i * 61 - skyOffset * 0.55) % 1360 + 1360) % 1360 - 40;
    ctx.fillRect(x, VIEW.horizon - bh, bw, bh);
    ctx.fillStyle = 'rgba(255,220,120,0.85)';
    for (let wy = VIEW.horizon - bh + 10; wy < VIEW.horizon - 8; wy += 16) {
      if ((i + wy) % 3 !== 0) ctx.fillRect(x + 7 + ((i * 11) % 12), wy, 5, 7);
    }
    ctx.fillStyle = '#171233';
  }

  ctx.fillStyle = PALETTE.grassB;
  ctx.fillRect(0, VIEW.horizon + 24, VIEW.width, VIEW.height - VIEW.horizon - 24);
  ctx.fillStyle = PALETTE.sea;
  ctx.fillRect(0, VIEW.horizon, VIEW.width, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  for (let x = 0; x < VIEW.width; x += 46) ctx.fillRect(x + (skyOffset % 20), VIEW.horizon + 8 + (x % 3) * 4, 22, 2);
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
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  if (segment.index % 4 === 0) ctx.fillRect(0, y2, VIEW.width, Math.max(1, (y1 - y2) / 3));

  polygon(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, rumble);
  polygon(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, rumble);
  polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, road);

  if (segment.color) {
    polygon(ctx, x1 - l1 / 2, y1, x1 + l1 / 2, y1, x2 + l2 / 2, y2, x2 - l2 / 2, y2, PALETTE.lane);
    polygon(ctx, x1 - w1 / 2 - l1 / 2, y1, x1 - w1 / 2 + l1 / 2, y1, x2 - w2 / 2 + l2 / 2, y2, x2 - w2 / 2 - l2 / 2, y2, 'rgba(247,243,208,0.55)');
    polygon(ctx, x1 + w1 / 2 - l1 / 2, y1, x1 + w1 / 2 + l1 / 2, y1, x2 + w2 / 2 + l2 / 2, y2, x2 + w2 / 2 - l2 / 2, y2, 'rgba(247,243,208,0.55)');
  }

  if (segment.index < 3) {
    const cells = 10;
    for (let i = 0; i < cells; i += 1) {
      const ax1 = x1 - w1 + (2 * w1 * i) / cells;
      const ax2 = x1 - w1 + (2 * w1 * (i + 1)) / cells;
      const bx1 = x2 - w2 + (2 * w2 * i) / cells;
      const bx2 = x2 - w2 + (2 * w2 * (i + 1)) / cells;
      polygon(ctx, ax1, y1, ax2, y1, bx2, y2, bx1, y2, (i + segment.index) % 2 ? '#111' : '#fff');
    }
  }

  if (fog > 0.02) {
    ctx.fillStyle = `rgba(255,154,92,${(fog * 0.55).toFixed(3)})`;
    ctx.fillRect(0, y2, VIEW.width, y1 - y2);
  }
}

function drawBillboard(ctx, x, y, w, label) {
  const h = w * 0.42;
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(x - w * 0.04, y - h * 0.35, w * 0.08, h * 0.35);
  ctx.fillStyle = '#f1faee';
  roundRect(ctx, x - w / 2, y - h, w, h * 0.68, Math.max(2, w * 0.03));
  ctx.fill();
  ctx.strokeStyle = '#e63946';
  ctx.lineWidth = Math.max(2, w * 0.025);
  ctx.stroke();
  ctx.fillStyle = '#1d3557';
  ctx.font = `900 ${Math.max(9, w * 0.16)}px Arial Black, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label || 'SOLARIS', x, y - h * 0.66);
}

function drawSprite(ctx, sprite, segment) {
  const destX = segment.p1.screen.x + sprite.offset * segment.p1.screen.w;
  const destY = segment.p1.screen.y;
  const clipY = segment.clip || VIEW.height;
  if (destY >= clipY + 80) return;
  const unit = clamp(segment.p1.screen.w * 0.52 * (sprite.scale || 1), 3, 170);

  if (sprite.kind === 'palm') {
    ctx.strokeStyle = '#7f4f24';
    ctx.lineWidth = Math.max(2, unit * 0.08);
    ctx.beginPath();
    ctx.moveTo(destX, destY);
    ctx.quadraticCurveTo(destX + unit * 0.12, destY - unit * 0.55, destX + unit * 0.28, destY - unit * 0.95);
    ctx.stroke();
    ctx.strokeStyle = '#1b9e57';
    ctx.lineWidth = Math.max(2, unit * 0.06);
    for (let i = 0; i < 6; i += 1) {
      const a = -0.3 - i * 0.42;
      ctx.beginPath();
      ctx.moveTo(destX + unit * 0.28, destY - unit * 0.95);
      ctx.quadraticCurveTo(destX + unit * 0.28 + Math.cos(a) * unit * 0.45, destY - unit * 1.05 + Math.sin(a) * unit * 0.2, destX + unit * 0.28 + Math.cos(a) * unit * 0.72, destY - unit * 0.78 + Math.sin(a) * unit * 0.28);
      ctx.stroke();
    }
  } else if (sprite.kind === 'lamp') {
    ctx.strokeStyle = '#22223b';
    ctx.lineWidth = Math.max(2, unit * 0.05);
    ctx.beginPath();
    ctx.moveTo(destX, destY);
    ctx.lineTo(destX, destY - unit * 1.05);
    ctx.lineTo(destX + (sprite.offset < 0 ? unit * 0.28 : -unit * 0.28), destY - unit * 1.05);
    ctx.stroke();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(destX + (sprite.offset < 0 ? unit * 0.3 : -unit * 0.3), destY - unit * 1.03, Math.max(2, unit * 0.07), 0, Math.PI * 2);
    ctx.fill();
  } else if (sprite.kind === 'billboard') {
    drawBillboard(ctx, destX, destY, unit * 1.55, sprite.label);
  } else if (sprite.kind === 'container') {
    ctx.fillStyle = sprite.label || '#118ab2';
    ctx.fillRect(destX - unit * 0.75, destY - unit * 0.62, unit * 1.5, unit * 0.62);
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
    const w = unit * 1.75;
    const h = unit * 0.88;
    ctx.fillStyle = '#2b2d42';
    ctx.fillRect(destX - w / 2, destY - h, w, h);
    ctx.fillStyle = '#edf2f4';
    ctx.fillRect(destX - w / 2, destY - h - unit * 0.12, w, unit * 0.12);
    for (let row = 0; row < 5; row += 1) {
      for (let i = 0; i < 22; i += 1) {
        ctx.fillStyle = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f8f9fa'][(i + row) % 5];
        ctx.fillRect(destX - w / 2 + 6 + i * (w - 12) / 22, destY - h + 8 + row * unit * 0.18, Math.max(2, unit * 0.06), Math.max(2, unit * 0.09));
      }
    }
  } else if (sprite.kind === 'lighthouse') {
    const h = unit * 2.1;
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
    ctx.lineTo(destX, destY - unit * 1.7);
    ctx.lineTo(destX + unit * 1.15, destY - unit * 1.7);
    ctx.lineTo(destX + unit * 1.15, destY - unit * 0.95);
    ctx.stroke();
    ctx.fillStyle = '#118ab2';
    ctx.fillRect(destX + unit * 0.92, destY - unit * 0.95, unit * 0.46, unit * 0.3);
  } else if (sprite.kind === 'crowd') {
    for (let i = 0; i < 18; i += 1) {
      ctx.fillStyle = ['#ffd166', '#ef476f', '#06d6a0', '#f8f9fa'][(i * 2) % 4];
      const x = destX - unit * 0.7 + i * unit * 0.08;
      ctx.beginPath();
      ctx.arc(x, destY - unit * 0.22 - (i % 3) * unit * 0.05, Math.max(1.5, unit * 0.045), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - unit * 0.03, destY - unit * 0.18 - (i % 3) * unit * 0.05, unit * 0.06, unit * 0.18);
    }
  } else if (sprite.kind === 'sign') {
    ctx.fillStyle = '#f8f9fa';
    roundRect(ctx, destX - unit * 0.42, destY - unit * 0.78, unit * 0.84, unit * 0.42, 4);
    ctx.fill();
    ctx.fillStyle = '#d92b3a';
    ctx.font = `900 ${Math.max(10, unit * 0.24)}px Arial Black, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sprite.label || 'GP', destX, destY - unit * 0.57);
    ctx.fillStyle = '#22223b';
    ctx.fillRect(destX - unit * 0.03, destY - unit * 0.36, unit * 0.06, unit * 0.36);
  }
}

function drawCarShape(ctx, x, y, w, car, options = {}) {
  const h = w * 0.46;
  const steer = options.steer || 0;
  const brake = Boolean(options.brake);
  const boost = Boolean(options.boost);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer * 0.035);

  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.08, w * 0.52, h * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  if (boost) {
    const flame = ctx.createLinearGradient(0, h * 0.05, 0, h * 0.55);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.45, '#ff8500');
    flame.addColorStop(1, 'rgba(255,77,109,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-w * 0.16, h * 0.02);
    ctx.lineTo(0, h * 0.58);
    ctx.lineTo(w * 0.16, h * 0.02);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#111827';
  roundRect(ctx, -w * 0.52, -h * 0.28, w * 0.16, h * 0.34, w * 0.035);
  ctx.fill();
  roundRect(ctx, w * 0.36, -h * 0.28, w * 0.16, h * 0.34, w * 0.035);
  ctx.fill();
  ctx.fillStyle = '#374151';
  roundRect(ctx, -w * 0.49, -h * 0.2, w * 0.1, h * 0.18, w * 0.02);
  ctx.fill();
  roundRect(ctx, w * 0.39, -h * 0.2, w * 0.1, h * 0.18, w * 0.02);
  ctx.fill();

  const body = ctx.createLinearGradient(0, -h * 0.75, 0, h * 0.05);
  body.addColorStop(0, car.accent);
  body.addColorStop(0.28, car.color);
  body.addColorStop(1, '#111827');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, -h * 0.05);
  ctx.quadraticCurveTo(-w * 0.48, -h * 0.42, -w * 0.3, -h * 0.52);
  ctx.lineTo(-w * 0.18, -h * 0.78);
  ctx.quadraticCurveTo(0, -h * 0.92, w * 0.18, -h * 0.78);
  ctx.lineTo(w * 0.3, -h * 0.52);
  ctx.quadraticCurveTo(w * 0.48, -h * 0.42, w * 0.46, -h * 0.05);
  ctx.quadraticCurveTo(0, h * 0.08, -w * 0.46, -h * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(1, w * 0.008);
  ctx.stroke();

  ctx.fillStyle = car.accent;
  ctx.beginPath();
  ctx.moveTo(-w * 0.07, -h * 0.55);
  ctx.lineTo(-w * 0.025, -h * 0.06);
  ctx.lineTo(w * 0.025, -h * 0.06);
  ctx.lineTo(w * 0.07, -h * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(15,23,42,0.9)';
  roundRect(ctx, -w * 0.34, -h * 0.08, w * 0.68, h * 0.1, w * 0.018);
  ctx.fill();
  ctx.fillStyle = '#e5e7eb';
  ctx.beginPath();
  ctx.arc(-w * 0.11, -h * 0.015, w * 0.025, 0, Math.PI * 2);
  ctx.arc(w * 0.11, -h * 0.015, w * 0.025, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  roundRect(ctx, -w * 0.2, -h * 0.74, w * 0.4, h * 0.3, w * 0.045);
  ctx.fill();
  ctx.fillStyle = 'rgba(125,211,252,0.75)';
  roundRect(ctx, -w * 0.16, -h * 0.7, w * 0.32, h * 0.12, w * 0.03);
  ctx.fill();
  ctx.fillStyle = car.accent;
  ctx.beginPath();
  ctx.arc(0, -h * 0.63, w * 0.055, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = car.accent;
  roundRect(ctx, -w * 0.48, -h * 0.88, w * 0.96, h * 0.11, w * 0.025);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.fillRect(-w * 0.34, -h * 0.78, w * 0.07, h * 0.22);
  ctx.fillRect(w * 0.27, -h * 0.78, w * 0.07, h * 0.22);

  ctx.fillStyle = brake ? '#ff1744' : '#ff5d73';
  roundRect(ctx, -w * 0.42, -h * 0.34, w * 0.24, h * 0.1, w * 0.02);
  ctx.fill();
  roundRect(ctx, w * 0.18, -h * 0.34, w * 0.24, h * 0.1, w * 0.02);
  ctx.fill();
  if (brake) {
    ctx.fillStyle = 'rgba(255,23,68,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.28, w * 0.5, h * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#f8fafc';
  roundRect(ctx, -w * 0.17, -h * 0.2, w * 0.34, h * 0.16, w * 0.018);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.font = `900 ${Math.max(8, w * 0.085)}px Arial Black, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.name, 0, -h * 0.12);

  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, -h * 0.5);
  ctx.quadraticCurveTo(0, -h * 0.62, w * 0.3, -h * 0.5);
  ctx.stroke();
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
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${clamp(w * 0.16, 11, 44)}px Arial Black, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SOLARIS GP', x, bannerY + bannerH * 0.68);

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
    for (let i = 0; i < 18; i += 1) {
      const side = i % 2 ? -1 : 1;
      const x = playerScreen.x + side * (90 + (i * 13) % 70);
      const y = playerScreen.y - 8 + (i * 7) % 34;
      ctx.fillStyle = `rgba(226,232,240,${0.16 + p.drift * 0.3})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 22 + (i % 4) * 7, 10 + (i % 3) * 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,210,63,0.85)';
      ctx.fillRect(x + side * 18, y - 18 - (i % 5) * 4, 4, 4);
    }
  }
  if (p.speed > 9000) {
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

function drawHud(ctx, state) {
  const p = state.player;
  const pos = playerPosition(state);
  const speedKmh = Math.round((p.speed / RACE.boostSpeed) * 318);
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2;

  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, 24, 22, 238, 104, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '900 54px Arial Black, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`P${pos}`, 42, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 25px Arial, sans-serif';
  ctx.fillText(`/ 8`, 132, 66);
  ctx.font = '900 27px Arial Black, Arial, sans-serif';
  ctx.fillText(`LAP ${p.lap}/${RACE.laps}`, 42, 104);

  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, VIEW.width - 286, 22, 262, 104, 16);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px Arial Black, Arial, sans-serif';
  ctx.fillText(String(speedKmh), VIEW.width - 112, 62);
  ctx.font = '900 24px Arial Black, Arial, sans-serif';
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillText('KM/H', VIEW.width - 42, 66);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, VIEW.width - 262, 96, 214, 12, 6);
  ctx.fill();
  ctx.fillStyle = p.boost > 0 ? PALETTE.magenta : PALETTE.accent;
  roundRect(ctx, VIEW.width - 262, 96, 214 * clamp(p.speed / RACE.boostSpeed, 0, 1), 12, 6);
  ctx.fill();

  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, 24, VIEW.height - 92, 300, 68, 14);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px Arial Black, Arial, sans-serif';
  ctx.fillText(p.drift > 0.15 ? 'DRIFT BOOST' : 'NITRO', 42, VIEW.height - 66);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 42, VIEW.height - 44, 250, 14, 7);
  ctx.fill();
  ctx.fillStyle = p.driftCharge > 0.7 ? PALETTE.magenta : PALETTE.cyan;
  roundRect(ctx, 42, VIEW.height - 44, 250 * clamp(Math.max(p.driftCharge, p.boost / 1.7), 0, 1), 14, 7);
  ctx.fill();

  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, VIEW.width - 324, VIEW.height - 92, 300, 68, 14);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px Arial Black, Arial, sans-serif';
  ctx.fillText(formatTime(state.time), VIEW.width - 42, VIEW.height - 58);
  ctx.font = '800 17px Arial, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('NEON COAST GP', VIEW.width - 42, VIEW.height - 32);

  const rows = standings(state);
  ctx.fillStyle = 'rgba(8,12,28,0.62)';
  roundRect(ctx, 330, 24, 620, 34, 17);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.moveTo(350, 41);
  ctx.lineTo(930, 41);
  ctx.stroke();
  for (const row of rows) {
    const x = 350 + row.progress * 580;
    ctx.fillStyle = row.car.id === 'player' ? PALETTE.accent : row.car.color;
    ctx.beginPath();
    ctx.arc(x, 41, row.car.id === 'player' ? 8 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.stroke();
  }

  if (state.message && state.messageTimer > 0) {
    ctx.textAlign = 'center';
    ctx.font = '900 76px Arial Black, Arial, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(8,12,28,0.85)';
    ctx.strokeText(state.message, VIEW.width / 2, 150);
    ctx.fillStyle = state.message === 'GO!' ? '#00e676' : '#ffffff';
    ctx.fillText(state.message, VIEW.width / 2, 150);
  }
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function drawTitle(ctx, state) {
  drawGame(ctx, state, { title: true });
  ctx.fillStyle = 'rgba(5,8,24,0.46)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 96px Arial Black, Arial, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(8,12,28,0.9)';
  ctx.strokeText('SOLARIS GP', VIEW.width / 2, 178);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SOLARIS GP', VIEW.width / 2, 178);
  ctx.font = '900 34px Arial Black, Arial, sans-serif';
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillText('NEON COAST GRAND PRIX', VIEW.width / 2, 242);
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, VIEW.width / 2 - 330, 292, 660, 150, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 27px Arial, sans-serif';
  ctx.fillText('3 laps · 8 cars · drift for boost', VIEW.width / 2, 334);
  ctx.font = '700 23px Arial, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('WASD / arrows drive · SPACE drift · click to start', VIEW.width / 2, 376);
  ctx.fillStyle = PALETTE.accent;
  roundRect(ctx, VIEW.width / 2 - 150, 466, 300, 64, 18);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.font = '900 32px Arial Black, Arial, sans-serif';
  ctx.fillText('START RACE', VIEW.width / 2, 499);
}

function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(5,8,24,0.58)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, VIEW.width / 2 - 330, 118, 660, 470, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px Arial Black, Arial, sans-serif';
  ctx.fillText('RACE RESULT', VIEW.width / 2, 166);
  const rows = standings(state);
  rows.forEach((row, i) => {
    const y = 222 + i * 42;
    ctx.fillStyle = row.car.id === 'player' ? PALETTE.accent : '#ffffff';
    ctx.font = '900 27px Arial Black, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${row.car.name}`, VIEW.width / 2 - 270, y);
    ctx.font = '700 22px Arial, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(row.car.team, VIEW.width / 2 - 92, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px Arial, sans-serif';
    ctx.fillText(row.car.finishTime === null ? `${Math.round(row.progress * 100)}%` : formatTime(row.car.finishTime), VIEW.width / 2 + 270, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = '900 25px Arial Black, Arial, sans-serif';
  ctx.fillText('Press ENTER to race again', VIEW.width / 2, 552);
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
    if (segment.index === 6) drawGantry(ctx, segment, state);
    for (const rival of state.rivals) {
      const rivalSegment = segmentAt(track, rival.z % track.trackLength);
      if (rivalSegment.index !== segment.index) continue;
      const destX = segment.p1.screen.x + rival.x * segment.p1.screen.w;
      const destY = segment.p1.screen.y;
      const destW = clamp(segment.p1.screen.w * 0.44, 18, 420);
      if (destY < (segment.clip || VIEW.height) + 40) drawCarShape(ctx, destX, destY, destW, rival, { brake: rival.speed < 5000 });
    }
  }

  const playerScreen = {
    x: VIEW.width / 2 + state.player.x * 42 + (options.steer || 0) * 18,
    y: VIEW.height - 54,
  };
  drawParticles(ctx, state, playerScreen);
  drawCarShape(ctx, playerScreen.x, playerScreen.y, 360, state.player, {
    steer: options.steer || 0,
    brake: Boolean(options.brake),
    boost: state.player.boost > 0,
  });

  if (!options.title) drawHud(ctx, state);
  if (state.phase === 'finished' && !options.title) drawResults(ctx, state);
}

export function drawFrame(ctx, state, options = {}) {
  if (options.title) drawTitle(ctx, state);
  else drawGame(ctx, state, options);
}
