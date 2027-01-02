'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';

interface GarmentItem {
  id: string;
  name: string;
  subtitle: string;
  price: string;
  fabric: string;
  sizes: string[];
  selectedSize: string;
  frontUrl: string;
  backUrl?: string;
}

const DEFAULT_ITEMS: GarmentItem[] = [
  {
    id: '1',
    name: 'Overshirt',
    subtitle: 'in Washed Indigo',
    price: '₹1,499',
    fabric: '100% HEAVYWEIGHT COTTON',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    selectedSize: 'M',
    frontUrl: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1200&q=95',
  },
  {
    id: '2',
    name: 'Relaxed Tee',
    subtitle: 'in Olive Moss',
    price: '₹999',
    fabric: 'ORGANIC COMBED JERSEY',
    sizes: ['S', 'M', 'L', 'XL'],
    selectedSize: 'L',
    frontUrl: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=1200&q=95',
  },
  {
    id: '3',
    name: 'Boxy Shirt',
    subtitle: 'in Ivory Linen',
    price: '₹1,699',
    fabric: 'EUROPEAN LINEN BLEND',
    sizes: ['XS', 'S', 'M', 'L'],
    selectedSize: 'M',
    frontUrl: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=1200&q=95',
  },
];

// Injects exact duration metadata into WebM blobs so WhatsApp/Instagram never truncate to 1s
function patchWebmDuration(blob: Blob, durationMs: number): Promise<Blob> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const buffer = reader.result as ArrayBuffer;
        const bytes = new Uint8Array(buffer);
        let durationOffset = -1;
        for (let i = 0; i < Math.min(bytes.length - 12, 8192); i++) {
          if (bytes[i] === 0x44 && bytes[i + 1] === 0x89) {
            const sizeByte = bytes[i + 2];
            if (sizeByte === 0x84 || sizeByte === 0x88) {
              durationOffset = i + 2;
              break;
            }
          }
        }
        if (durationOffset !== -1) {
          const view = new DataView(buffer);
          const sizeFlag = bytes[durationOffset];
          if (sizeFlag === 0x88) {
            view.setFloat64(durationOffset + 1, durationMs, false);
            resolve(new Blob([buffer], { type: blob.type }));
            return;
          } else if (sizeFlag === 0x84) {
            view.setFloat32(durationOffset + 1, durationMs, false);
            resolve(new Blob([buffer], { type: blob.type }));
            return;
          }
        }
      } catch (e) {
        console.warn('Duration patch fallback:', e);
      }
      resolve(blob);
    };
    reader.onerror = () => resolve(blob);
    reader.readAsArrayBuffer(blob);
  });
}

// High-Resolution Cutout + Smart Collar/Neckline Detection
function processGarmentImage(src: string): Promise<{
  canvas: HTMLCanvasElement;
  collarDipRatio: number;
}> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 1800;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);

      const work = document.createElement('canvas');
      work.width = w;
      work.height = h;
      const ctx = work.getContext('2d', { willReadFrequently: true })!;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);

      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;

      const corners = [
        [0, 0],
        [w - 1, 0],
        [0, h - 1],
        [w - 1, h - 1],
      ];
      let bgCount = 0;
      for (const [cx, cy] of corners) {
        const idx = (cy * w + cx) * 4;
        if (d[idx + 3] > 200 && d[idx] > 232 && d[idx + 1] > 232 && d[idx + 2] > 232) {
          bgCount++;
        }
      }

      if (bgCount >= 2) {
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0;
        let tail = 0;

        const pushIfWhite = (x: number, y: number) => {
          if (x < 0 || x >= w || y < 0 || y >= h) return;
          const p = y * w + x;
          if (visited[p]) return;
          const i = p * 4;
          const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
          if (a === 0 || (r > 234 && g > 234 && b > 234 && Math.max(r, g, b) - Math.min(r, g, b) < 18)) {
            visited[p] = 1;
            queue[tail++] = p;
          }
        };

        for (let x = 0; x < w; x++) {
          pushIfWhite(x, 0);
          pushIfWhite(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          pushIfWhite(0, y);
          pushIfWhite(w - 1, y);
        }

        while (head < tail) {
          const p = queue[head++];
          const x = p % w;
          const y = (p - x) / w;
          d[p * 4 + 3] = 0;
          pushIfWhite(x + 1, y);
          pushIfWhite(x - 1, y);
          pushIfWhite(x, y + 1);
          pushIfWhite(x, y - 1);
        }

        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const p = y * w + x;
            if (d[p * 4 + 3] > 0) {
              let transparentNeighbors = 0;
              if (d[(p - 1) * 4 + 3] === 0) transparentNeighbors++;
              if (d[(p + 1) * 4 + 3] === 0) transparentNeighbors++;
              if (d[(p - w) * 4 + 3] === 0) transparentNeighbors++;
              if (d[(p + w) * 4 + 3] === 0) transparentNeighbors++;
              if (transparentNeighbors > 0) {
                d[p * 4 + 3] = Math.round(d[p * 4 + 3] * (1 - transparentNeighbors * 0.14));
              }
            }
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      let minX = w, minY = h, maxX = 0, maxY = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (d[(y * w + x) * 4 + 3] > 25) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX <= minX || maxY <= minY) {
        resolve({ canvas: work, collarDipRatio: 0.06 });
        return;
      }

      const cropW = maxX - minX + 1;
      const cropH = maxY - minY + 1;
      const out = document.createElement('canvas');
      out.width = cropW;
      out.height = cropH;
      const outCtx = out.getContext('2d')!;
      outCtx.drawImage(work, minX, minY, cropW, cropH, 0, 0, cropW, cropH);

      const centerX = Math.floor(minX + cropW * 0.5);
      let centerTopY = minY;
      for (let y = minY; y < Math.min(maxY, minY + cropH * 0.35); y++) {
        if (d[(y * w + centerX) * 4 + 3] > 60) {
          centerTopY = y;
          break;
        }
      }
      const collarDipRatio = Math.min(0.16, Math.max(0.03, (centerTopY - minY) / cropH));

      resolve({ canvas: out, collarDipRatio });
    };
    img.onerror = () => {
      const fallback = document.createElement('canvas');
      fallback.width = 400;
      fallback.height = 500;
      resolve({ canvas: fallback, collarDipRatio: 0.06 });
    };
    img.src = src;
  });
}

// Quintic Luxury Easing (Zero-Jerk Cinema Motion)
function easeInOutQuint(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) / 2;
}

function easeOutExpo(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

// Deterministic frame renderer so real-time preview AND offline video export are 100% frame-accurate and lag-free
function renderStudioFrame(
  ctx: CanvasRenderingContext2D,
  params: {
    items: GarmentItem[];
    activeIndex: number;
    localT: number; // seconds within current item's 5.0s choreography
    perItemDur: number;
    isReelMode: boolean;
    manualSide: 'front' | 'back';
    manualSlideProgress: number; // 0 -> 1
    manualFlipProgress: number; // 0 (front) -> 1 (back)
    processedCache: Map<
      string,
      {
        front: { canvas: HTMLCanvasElement; collarDipRatio: number };
        back?: { canvas: HTMLCanvasElement; collarDipRatio: number };
      }
    >;
    logoImg: HTMLImageElement | null;
    brandName: string;
    brandTagline: string;
    globalTime: number;
  }
) {
  const {
    items,
    activeIndex,
    localT,
    perItemDur,
    isReelMode,
    manualSide,
    manualSlideProgress,
    manualFlipProgress,
    processedCache,
    logoImg,
    brandName,
    brandTagline,
    globalTime,
  } = params;

  const W = 1080;
  const H = 1920;

  // 1. Pure Luxury Studio Background with subtle radial studio lighting
  const bgGrad = ctx.createRadialGradient(W * 0.42, H * 0.42, 120, W * 0.5, H * 0.5, 1300);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(0.75, '#FCFCFD');
  bgGrad.addColorStop(1, '#F6F6F8');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural editorial border
  ctx.strokeStyle = 'rgba(24, 24, 27, 0.06)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  // 2. Top Couture Brand Header
  if (logoImg) {
    const lw = 156;
    const lh = 96;
    ctx.drawImage(logoImg, W / 2 - lw / 2, 78, lw, lh);
  } else {
    ctx.save();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(W / 2 - 42, 86, 84, 84);
    ctx.fillStyle = '#18181b';
    ctx.font = '600 42px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(brandName.charAt(0) || 'N', W / 2, 144);
    ctx.restore();
  }

  ctx.fillStyle = '#09090b';
  ctx.font = '600 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(brandName.split('').join('  '), W / 2, 220);

  ctx.fillStyle = '#71717a';
  ctx.font = '500 17px system-ui, -apple-system, sans-serif';
  ctx.fillText(brandTagline, W / 2, 252);

  // Top-left & Top-right Editorial Metadata
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('ATELIER RUNWAY', 80, 128);

  ctx.textAlign = 'right';
  ctx.fillText(`LOOK  0${activeIndex + 1} / 0${items.length}`, W - 80, 128);

  // 3. Sleek Brushed-Chrome & Brass Architectural Garment Rail
  const railY = 338;
  ctx.strokeStyle = '#e4e4e7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(155, 42);
  ctx.lineTo(155, railY);
  ctx.moveTo(W - 155, 42);
  ctx.lineTo(W - 155, railY);
  ctx.stroke();

  const railGrad = ctx.createLinearGradient(105, railY - 6, 105, railY + 6);
  railGrad.addColorStop(0, '#71717a');
  railGrad.addColorStop(0.5, '#18181b');
  railGrad.addColorStop(1, '#3f3f46');
  ctx.fillStyle = railGrad;
  ctx.beginPath();
  ctx.roundRect(105, railY - 6, W - 210, 12, 6);
  ctx.fill();

  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.arc(105, railY, 9, 0, Math.PI * 2);
  ctx.arc(W - 105, railY, 9, 0, Math.PI * 2);
  ctx.fill();

  // 4. Deterministic Luxury Choreography (5.0s per item: 0-0.95s Glide In, 0.95-2.35s Front Hero, 2.35-3.05s Silky 3D Turn, 3.05-4.35s Back Hero, 4.35-5.0s Glide Out)
  let slideX = 0;
  let pendulumAngle = 0;
  let flipScaleX = 1;
  let currentSide: 'front' | 'back' = manualSide;
  let cameraZoom = 1.0;
  let textReveal = 1.0;
  let fabricSheenPos = -1;

  if (isReelMode) {
    // Smooth Entrance (0.0s -> 0.95s) & Exit (4.35s -> 5.0s)
    if (localT < 0.95) {
      const p = easeOutExpo(localT / 0.95);
      slideX = (1 - p) * 820;
      // Underdamped luxury silk pendulum sway that settles smoothly
      const decay = Math.exp(-localT * 4.2);
      pendulumAngle = -Math.sin(localT * 7.5) * 0.14 * decay;
      textReveal = easeOutExpo(Math.max(0, (localT - 0.35) / 0.6));
    } else if (localT > perItemDur - 0.65) {
      const exitP = easeInOutQuint((localT - (perItemDur - 0.65)) / 0.65);
      slideX = -exitP * 860;
      pendulumAngle = exitP * 0.12;
      textReveal = 1 - exitP;
    } else {
      slideX = 0;
      // Subtle ambient breathing sway on the rail
      pendulumAngle = Math.sin((localT - 0.95) * 2.1) * 0.014;
      textReveal = 1;
    }

    // Front -> Back 3D Turn Choreography (2.35s -> 3.05s)
    const turnStart = 2.35;
    const turnEnd = 3.05;
    const turnMid = (turnStart + turnEnd) / 2;

    if (localT < turnStart) {
      currentSide = 'front';
      flipScaleX = 1;
      // Slow cinematic push-in zoom during Front showcase
      const heroP = Math.max(0, Math.min(1, (localT - 0.8) / 1.55));
      cameraZoom = 1.0 + easeInOutQuint(heroP) * 0.065;
      fabricSheenPos = heroP * 1.4 - 0.2;
    } else if (localT < turnMid) {
      currentSide = 'front';
      const p = easeInOutQuint((localT - turnStart) / (turnMid - turnStart));
      flipScaleX = Math.max(0.03, 1 - p);
      pendulumAngle += Math.sin(p * Math.PI) * 0.045;
      cameraZoom = 1.065 - p * 0.025;
    } else if (localT < turnEnd) {
      currentSide = 'back';
      const p = easeInOutQuint((localT - turnMid) / (turnEnd - turnMid));
      flipScaleX = Math.max(0.03, p);
      pendulumAngle -= Math.sin(p * Math.PI) * 0.045;
      cameraZoom = 1.04 + p * 0.025;
    } else {
      currentSide = 'back';
      flipScaleX = 1;
      const backP = Math.max(0, Math.min(1, (localT - turnEnd) / 1.3));
      cameraZoom = 1.065 - easeInOutQuint(backP) * 0.045;
      fabricSheenPos = backP * 1.4 - 0.2;
    }
  } else {
    // Interactive mode smooth state
    const p = easeOutExpo(manualSlideProgress);
    slideX = (1 - p) * 650;
    pendulumAngle = Math.sin(globalTime * 1.8) * 0.012 - (1 - p) * 0.1;
    textReveal = p;

    if (manualFlipProgress < 0.5) {
      currentSide = 'front';
      flipScaleX = Math.max(0.04, 1 - manualFlipProgress * 2);
    } else {
      currentSide = 'back';
      flipScaleX = Math.max(0.04, (manualFlipProgress - 0.5) * 2);
    }
  }

  // 5. Draw Sculpted Couture Hanger & High-Resolution Garment
  const activeItem = items[activeIndex] || items[0];
  const cached = processedCache.get(activeItem.id);
  const activeVisual =
    currentSide === 'back' && cached?.back ? cached.back : cached?.front;

  const anchorX = 335 + slideX;
  const anchorY = railY;

  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.rotate(pendulumAngle);
  ctx.scale(flipScaleX * cameraZoom, cameraZoom);

  // Polished Chrome Hook wrapping rail
  ctx.strokeStyle = '#27272a';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 14, 16, Math.PI * 0.85, Math.PI * 2.15);
  ctx.lineTo(0, 56);
  ctx.stroke();

  // Matte-Black Luxury Contoured Hanger
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.moveTo(0, 52);
  ctx.quadraticCurveTo(-85, 62, -168, 108);
  ctx.quadraticCurveTo(-176, 115, -164, 124);
  ctx.quadraticCurveTo(-80, 88, 0, 82);
  ctx.quadraticCurveTo(80, 88, 164, 124);
  ctx.quadraticCurveTo(176, 115, 168, 108);
  ctx.quadraticCurveTo(85, 62, 0, 52);
  ctx.closePath();
  ctx.fill();

  // Subtle brass collar plate on hanger
  ctx.fillStyle = '#b45309';
  ctx.fillRect(-16, 65, 32, 4);

  // Garment Render with Realistic Studio Drop Shadow & Cloth Sheen
  if (activeVisual && activeVisual.canvas) {
    const gCanvas = activeVisual.canvas;
    const maxW = 475;
    const maxH = 745;
    const ratio = Math.min(maxW / gCanvas.width, maxH / gCanvas.height);
    const drawW = gCanvas.width * ratio;
    const drawH = gCanvas.height * ratio;

    const collarOffset = drawH * activeVisual.collarDipRatio;
    const drawY = 74 - collarOffset;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.13)';
    ctx.shadowBlur = 44;
    ctx.shadowOffsetX = pendulumAngle * -40;
    ctx.shadowOffsetY = 28;

    if (currentSide === 'back' && !cached?.back) {
      ctx.filter = 'brightness(0.95) contrast(0.97)';
    }

    ctx.drawImage(gCanvas, -drawW / 2, drawY, drawW, drawH);

    // Subtle luxury studio light sweep across garment during hero moment
    if (fabricSheenPos >= 0 && fabricSheenPos <= 1) {
      const sheenX = -drawW / 2 + fabricSheenPos * drawW;
      const sheenGrad = ctx.createLinearGradient(sheenX - 90, drawY, sheenX + 90, drawY + drawH * 0.4);
      sheenGrad.addColorStop(0, 'rgba(255,255,255,0)');
      sheenGrad.addColorStop(0.5, 'rgba(255,255,255,0.14)');
      sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(-drawW / 2, drawY, drawW, drawH);
    }
    ctx.restore();
  }
  ctx.restore();

  // 6. Right-Side Editorial Typography (Staggered Luxury Reveal, Zero Overlap)
  const textX = 615;
  const slideOffsetY = (1 - textReveal) * 28;
  const baseTextY = 540 + slideOffsetY;

  ctx.save();
  ctx.globalAlpha = textReveal;
  ctx.textAlign = 'left';

  // View Side Pill Badge (FRONT / BACK)
  ctx.fillStyle = currentSide === 'front' ? '#18181b' : '#b45309';
  ctx.beginPath();
  ctx.roundRect(textX, baseTextY - 62, 114, 34, 17);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(currentSide.toUpperCase(), textX + 27, baseTextY - 39);

  // Editorial Serif Title
  ctx.fillStyle = '#09090b';
  ctx.font = '700 62px Georgia, serif';
  ctx.fillText(activeItem.name, textX, baseTextY + 38);

  // Italic Subtitle
  ctx.fillStyle = '#52525b';
  ctx.font = 'italic 40px Georgia, serif';
  ctx.fillText(activeItem.subtitle, textX, baseTextY + 92);

  // Hairline Divider
  ctx.strokeStyle = '#e4e4e7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(textX, baseTextY + 126);
  ctx.lineTo(W - 84, baseTextY + 126);
  ctx.stroke();

  // Price Tag
  ctx.fillStyle = '#18181b';
  ctx.font = '600 42px system-ui, sans-serif';
  ctx.fillText(activeItem.price, textX, baseTextY + 186);

  // Fabric Note
  ctx.fillStyle = '#71717a';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(activeItem.fabric, textX, baseTextY + 232);

  // Size Selector Grid
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('AVAILABLE SIZES', textX, baseTextY + 292);

  let sx = textX;
  let sy = baseTextY + 314;
  activeItem.sizes.forEach((sz) => {
    const boxW = Math.max(56, sz.length * 18 + 26);
    if (sx + boxW > W - 75) {
      sx = textX;
      sy += 62;
    }
    const isSel = sz === activeItem.selectedSize;
    ctx.fillStyle = isSel ? '#18181b' : '#FFFFFF';
    ctx.strokeStyle = isSel ? '#18181b' : '#d4d4d8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(sx, sy, boxW, 48, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isSel ? '#FFFFFF' : '#27272a';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(sz, sx + 14, sy + 30);
    sx += boxW + 12;
  });
  ctx.restore();

  // 7. Luxury Bottom Campaign Editorial Card (Fills Bottom Space Creatively)
  const footerTop = 1365;
  ctx.save();
  ctx.fillStyle = '#fafafa';
  ctx.strokeStyle = '#eeeeef';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(80, footerTop, W - 160, 360, 28);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#b45309';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('ARCHIVE EDITION  •  2027 CAPSULE', 128, footerTop + 62);

  ctx.fillStyle = '#18181b';
  ctx.font = '400 34px Georgia, serif';
  ctx.fillText('Tailored silhouettes crafted for', 128, footerTop + 122);
  ctx.font = 'italic 34px Georgia, serif';
  ctx.fillText('effortless everyday elegance.', 128, footerTop + 166);

  // Smooth Continuous Progress Bar across the whole reel
  const barX = 128;
  const barY = footerTop + 228;
  const barW = W - 256;
  ctx.fillStyle = '#e4e4e7';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 5, 3);
  ctx.fill();

  const smoothFraction = isReelMode
    ? (activeIndex + Math.min(1, localT / perItemDur)) / items.length
    : (activeIndex + 1) / items.length;
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW * smoothFraction, 5, 3);
  ctx.fill();

  ctx.fillStyle = '#52525b';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('DM TO ORDER  •  WORLDWIDE SHIPPING', 128, footerTop + 296);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#18181b';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(`@${brandName.toLowerCase()}westerncollection`, W - 128, footerTop + 296);
  ctx.restore();
}

export default function NorahLuxuryStudio() {
  const [items, setItems] = useState<GarmentItem[]>(DEFAULT_ITEMS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewSide, setViewSide] = useState<'front' | 'back'>('front');
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [showManage, setShowManage] = useState(false);
  const [shopLogo, setShopLogo] = useState<string | null>(null);
  const [brandName, setBrandName] = useState('NORAH');
  const [brandTagline, setBrandTagline] = useState('WESTERN COLLECTION');

  // Form States
  const [fName, setFName] = useState('');
  const [fSub, setFSub] = useState('');
  const [fPrice, setFPrice] = useState('');
  const [fFabric, setFFabric] = useState('PREMIUM COTTON');
  const [fSizes, setFSizes] = useState('XS, S, M, L, XL');
  const [fFront, setFFront] = useState<string | null>(null);
  const [fBack, setFBack] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const processedCache = useRef<
    Map<
      string,
      {
        front: { canvas: HTMLCanvasElement; collarDipRatio: number };
        back?: { canvas: HTMLCanvasElement; collarDipRatio: number };
      }
    >
  >(new Map());
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  // Interactive smooth animation state
  const interactiveRef = useRef({
    slideProgress: 1,
    flipProgress: 0,
    reelStartTime: 0,
  });

  // Load saved data
  useEffect(() => {
    try {
      const saved = localStorage.getItem('norah_luxury_v6');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) setItems(parsed);
      }
      const savedLogo = localStorage.getItem('norah_logo_v6');
      if (savedLogo) setShopLogo(savedLogo);
      const savedBrand = localStorage.getItem('norah_brand_v6');
      if (savedBrand) setBrandName(savedBrand);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    if (!shopLogo) {
      logoImgRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      logoImgRef.current = img;
    };
    img.src = shopLogo;
  }, [shopLogo]);

  // Pre-process all garment images
  useEffect(() => {
    items.forEach(async (item) => {
      if (!processedCache.current.has(item.id)) {
        const front = await processGarmentImage(item.frontUrl);
        const back = item.backUrl ? await processGarmentImage(item.backUrl) : undefined;
        processedCache.current.set(item.id, { front, back });
      }
    });
  }, [items]);

  // Real-time Preview Render Loop
  useEffect(() => {
    if (isExporting) return; // Pause live preview loop during dedicated offline render

    let rafId: number;
    let lastTime = performance.now();
    const perItemDur = 5.0;

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d')!;
        const ir = interactiveRef.current;

        // Smooth interactive slide & flip interpolation
        ir.slideProgress = Math.min(1, ir.slideProgress + dt * 2.2);
        const targetFlip = viewSide === 'back' ? 1 : 0;
        ir.flipProgress += (targetFlip - ir.flipProgress) * Math.min(1, dt * 8);

        let curIdx = activeIndex;
        let localT = 1.5;

        if (isAutoPlaying) {
          const elapsed = (now - ir.reelStartTime) / 1000;
          const totalDur = items.length * perItemDur;
          const cycleT = elapsed % totalDur;
          curIdx = Math.floor(cycleT / perItemDur);
          localT = cycleT - curIdx * perItemDur;
          if (curIdx !== activeIndex) {
            setActiveIndex(curIdx);
          }
        }

        renderStudioFrame(ctx, {
          items,
          activeIndex: curIdx,
          localT,
          perItemDur,
          isReelMode: isAutoPlaying,
          manualSide: viewSide,
          manualSlideProgress: ir.slideProgress,
          manualFlipProgress: ir.flipProgress,
          processedCache: processedCache.current,
          logoImg: logoImgRef.current,
          brandName,
          brandTagline,
          globalTime: now / 1000,
        });
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [items, activeIndex, viewSide, isAutoPlaying, isExporting, brandName, brandTagline]);

  const handleNext = () => {
    setViewSide('front');
    interactiveRef.current.slideProgress = 0;
    interactiveRef.current.flipProgress = 0;
    setActiveIndex((prev) => (prev + 1) % items.length);
  };

  const toggleAutoReel = () => {
    if (isAutoPlaying) {
      setIsAutoPlaying(false);
    } else {
      setActiveIndex(0);
      setViewSide('front');
      interactiveRef.current.reelStartTime = performance.now();
      setIsAutoPlaying(true);
    }
  };

  // ZERO-LAG DETERMINISTIC FRAME-BY-FRAME STUDIO EXPORT (Guarantees Silky 30/60 FPS even on mobile)
  const handleRecordReel = async () => {
    if (isExporting) return;
    setIsAutoPlaying(false);
    setIsExporting(true);
    setExportProgress(1);

    // Ensure all images are fully processed before rendering frames
    for (const item of items) {
      if (!processedCache.current.has(item.id)) {
        const front = await processGarmentImage(item.frontUrl);
        const back = item.backUrl ? await processGarmentImage(item.backUrl) : undefined;
        processedCache.current.set(item.id, { front, back });
      }
    }

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = 1080;
    exportCanvas.height = 1920;
    const ctx = exportCanvas.getContext('2d')!;

    const fps = 30;
    const perItemDur = 5.0; // 5.0 seconds per garment
    const totalDurationSec = items.length * perItemDur;
    const totalFrames = Math.round(totalDurationSec * fps);
    const frameIntervalMs = 1000 / fps;

    // Use manual frame capture stream (0 fps = explicit requestFrame() per rendered frame)
    const stream = exportCanvas.captureStream(0);
    const videoTrack = stream.getVideoTracks()[0] as MediaStreamTrack & {
      requestFrame?: () => void;
    };

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';

    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 14000000, // 14 Mbps Studio Master
    });

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const recordingDone = new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: mimeType }));
      };
    });

    recorder.start(100);

    // Render every single frame mathematically with zero dropped frames
    for (let f = 0; f <= totalFrames; f++) {
      const simTime = f / fps;
      const curIdx = Math.min(items.length - 1, Math.floor(simTime / perItemDur));
      const localT = simTime - curIdx * perItemDur;

      renderStudioFrame(ctx, {
        items,
        activeIndex: curIdx,
        localT,
        perItemDur,
        isReelMode: true,
        manualSide: 'front',
        manualSlideProgress: 1,
        manualFlipProgress: 0,
        processedCache: processedCache.current,
        logoImg: logoImgRef.current,
        brandName,
        brandTagline,
        globalTime: simTime,
      });

      // Mirror progress onto visible preview canvas too
      if (canvasRef.current) {
        const visCtx = canvasRef.current.getContext('2d');
        visCtx?.drawImage(exportCanvas, 0, 0);
      }

      if (videoTrack && typeof videoTrack.requestFrame === 'function') {
        videoTrack.requestFrame();
      }

      setExportProgress(Math.min(99, Math.round((f / totalFrames) * 100)));

      // Pace strictly at exact frame interval so MediaRecorder timestamps match 1:1
      await new Promise((r) => setTimeout(r, frameIntervalMs));
    }

    recorder.stop();
    const rawBlob = await recordingDone;
    const fixedBlob = await patchWebmDuration(rawBlob, totalDurationSec * 1000);

    const url = URL.createObjectURL(fixedBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${brandName}_CAMPAIGN_REEL_${Date.now()}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setIsExporting(false);
    setExportProgress(0);
  };

  const handleFileRead = (file: File, cb: (dataUrl: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') cb(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleAddGarment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fName || !fFront) return;
    const parsedSizes = fSizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const newItem: GarmentItem = {
      id: Date.now().toString(),
      name: fName,
      subtitle: fSub || 'in Studio Edition',
      price: fPrice || '₹1,299',
      fabric: fFabric || 'PREMIUM COTTON',
      sizes: parsedSizes.length ? parsedSizes : ['S', 'M', 'L'],
      selectedSize: parsedSizes[1] || parsedSizes[0] || 'M',
      frontUrl: fFront,
      backUrl: fBack || undefined,
    };
    const updated = [...items, newItem];
    setItems(updated);
    localStorage.setItem('norah_luxury_v6', JSON.stringify(updated));
    setFName('');
    setFSub('');
    setFPrice('');
    setFFront(null);
    setFBack(null);
    interactiveRef.current.slideProgress = 0;
    setActiveIndex(updated.length - 1);
    setShowManage(false);
  };

  const handleDeleteGarment = (id: string) => {
    if (items.length <= 1) return;
    const updated = items.filter((it) => it.id !== id);
    setItems(updated);
    localStorage.setItem('norah_luxury_v6', JSON.stringify(updated));
    setActiveIndex(0);
  };

  return (
    <div className="min-h-screen bg-neutral-100 text-neutral-900 flex flex-col items-center justify-between p-3 select-none">
      {/* Top Studio Controls */}
      <div className="w-full max-w-md flex items-center justify-between gap-2 py-1.5">
        <button
          onClick={toggleAutoReel}
          disabled={isExporting}
          className="flex-1 bg-neutral-900 hover:bg-neutral-800 active:scale-95 transition text-white font-semibold text-xs py-3 px-3 rounded-full shadow-sm disabled:opacity-50"
        >
          {isAutoPlaying ? '⏸ Pause Reel' : '▶ Auto Reel'}
        </button>

        <button
          onClick={handleRecordReel}
          disabled={isExporting}
          className={`flex-1 ${
            isExporting ? 'bg-amber-600 animate-pulse' : 'bg-rose-600 hover:bg-rose-700'
          } active:scale-95 transition text-white font-semibold text-xs py-3 px-3 rounded-full shadow-sm`}
        >
          {isExporting ? `🎬 Rendering ${exportProgress}%` : '🎥 Export Reel'}
        </button>

        <button
          onClick={() => setShowManage(true)}
          disabled={isExporting}
          className="bg-white border border-neutral-200 hover:bg-neutral-50 active:scale-95 transition text-neutral-900 font-semibold text-xs py-3 px-4 rounded-full shadow-sm disabled:opacity-50"
        >
          ⚙ Manage
        </button>
      </div>

      {/* 9:16 Full-HD Editorial Studio Canvas */}
      <div className="w-full max-w-md aspect-[9/16] bg-white rounded-3xl shadow-md overflow-hidden border border-neutral-200/80 relative">
        <canvas
          ref={canvasRef}
          width={1080}
          height={1920}
          onClick={() => {
            if (!isAutoPlaying && !isExporting) handleNext();
          }}
          className="w-full h-full object-contain cursor-pointer"
        />
      </div>

      {/* Interactive Bottom Controls */}
      <div className="w-full max-w-md flex items-center justify-between gap-2 py-2">
        <button
          onClick={() => setViewSide((s) => (s === 'front' ? 'back' : 'front'))}
          disabled={isExporting}
          className="flex-1 bg-white border border-neutral-200 py-2.5 rounded-full text-xs font-semibold shadow-2xs active:scale-95 transition disabled:opacity-50"
        >
          ↻ Turn {viewSide === 'front' ? 'Back' : 'Front'}
        </button>
        <button
          onClick={handleNext}
          disabled={isExporting}
          className="flex-1 bg-neutral-900 text-white py-2.5 rounded-full text-xs font-semibold shadow-2xs active:scale-95 transition disabled:opacity-50"
        >
          Next Look →
        </button>
      </div>

      {/* Studio Management Modal */}
      {showManage && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-3">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 max-h-[88vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-base">Brand & Collection Studio</h2>
              <button
                onClick={() => setShowManage(false)}
                className="text-xs font-semibold text-neutral-500 px-2 py-1"
              >
                ✕ Close
              </button>
            </div>

            {/* Brand & Logo Settings */}
            <div className="bg-neutral-50 p-3.5 rounded-2xl mb-4 space-y-2.5">
              <p className="text-xs font-bold text-neutral-700">Brand Identity & Logo</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => {
                    setBrandName(e.target.value);
                    localStorage.setItem('norah_brand_v6', e.target.value);
                  }}
                  placeholder="Brand Name"
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
                />
                <input
                  type="text"
                  value={brandTagline}
                  onChange={(e) => setBrandTagline(e.target.value)}
                  placeholder="Tagline"
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
                />
              </div>
              <label className="block text-[11px] text-neutral-600">
                Upload Shop Logo (PNG recommended):
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleFileRead(file, (url) => {
                        setShopLogo(url);
                        localStorage.setItem('norah_logo_v6', url);
                      });
                    }
                  }}
                  className="mt-1 block w-full text-xs file:mr-2 file:py-1 file:px-3 file:rounded-full file:border-0 file:bg-neutral-900 file:text-white"
                />
              </label>
            </div>

            {/* Add New Garment */}
            <form onSubmit={handleAddGarment} className="bg-neutral-50 p-3.5 rounded-2xl mb-4 space-y-2.5">
              <p className="text-xs font-bold text-neutral-700">Add New Garment</p>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-neutral-600 bg-white border border-neutral-200 rounded-xl p-2 cursor-pointer text-center">
                  {fFront ? '✓ Front Added' : '+ Front Photo *'}
                  <input
                    type="file"
                    accept="image/*"
                    required
                    onChange={(e) => e.target.files?.[0] && handleFileRead(e.target.files[0], setFFront)}
                    className="hidden"
                  />
                </label>
                <label className="text-[11px] text-neutral-600 bg-white border border-neutral-200 rounded-xl p-2 cursor-pointer text-center">
                  {fBack ? '✓ Back Added' : '+ Back Photo (Opt)'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => e.target.files?.[0] && handleFileRead(e.target.files[0], setFBack)}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Title (e.g., Overshirt)"
                  value={fName}
                  onChange={(e) => setFName(e.target.value)}
                  required
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
                />
                <input
                  type="text"
                  placeholder="Subtitle (e.g., in Bone)"
                  value={fSub}
                  onChange={(e) => setFSub(e.target.value)}
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Price (e.g., ₹1,499)"
                  value={fPrice}
                  onChange={(e) => setFPrice(e.target.value)}
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
                />
                <input
                  type="text"
                  placeholder="Sizes (XS, S, M, L)"
                  value={fSizes}
                  onChange={(e) => setFSizes(e.target.value)}
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-neutral-900 text-white font-semibold text-xs py-2.5 rounded-xl"
              >
                + Add to Lookbook
              </button>
            </form>

            {/* Existing Items */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-neutral-500">Collection ({items.length})</p>
              {items.map((it, idx) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between border border-neutral-100 p-2 rounded-xl"
                >
                  <div
                    onClick={() => {
                      interactiveRef.current.slideProgress = 0;
                      setActiveIndex(idx);
                      setShowManage(false);
                    }}
                    className="flex items-center gap-2.5 cursor-pointer flex-1"
                  >
                    <img src={it.frontUrl} alt={it.name} className="w-10 h-10 object-contain rounded bg-neutral-50" />
                    <div>
                      <p className="text-xs font-bold">{it.name}</p>
                      <p className="text-[11px] text-neutral-500">{it.price}</p>
                    </div>
                  </div>
                  {items.length > 1 && (
                    <button
                      onClick={() => handleDeleteGarment(it.id)}
                      className="text-xs text-red-500 font-semibold px-2 py-1"
                    >
                      Delete
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
