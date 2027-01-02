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
        // Search for Segment Info ID (0x15 0x49 0xA9 0x66) and Duration ID (0x44 0x89)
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

// High-Resolution Cutout + Smart Collar/Neckline Detection for Perfect Hanger Fit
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

      // Sample corners to detect white/light solid background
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

      // Flood-fill remove connected white background without touching white prints inside garment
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

        // Soft edge anti-aliasing pass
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

      // Tight bounding box crop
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

      // Detect center collar dip so hanger sits cleanly inside neckline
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

export default function NorahLuxuryStudio() {
  const [items, setItems] = useState<GarmentItem[]>(DEFAULT_ITEMS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewSide, setViewSide] = useState<'front' | 'back'>('front');
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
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
    Map<string, { front: { canvas: HTMLCanvasElement; collarDipRatio: number }; back?: { canvas: HTMLCanvasElement; collarDipRatio: number } }>
  >(new Map());
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  // Animation & Physics Refs
  const animState = useRef({
    slideX: 0,
    velX: 0,
    swing: 0,
    swingVel: 0,
    flipScaleX: 1,
    zoom: 1,
    textAlpha: 1,
    textOffsetY: 0,
    reelStartTime: 0,
    isReelActive: false,
  });

  // Load saved data
  useEffect(() => {
    try {
      const saved = localStorage.getItem('norah_luxury_v5');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) setItems(parsed);
      }
      const savedLogo = localStorage.getItem('norah_logo_v5');
      if (savedLogo) setShopLogo(savedLogo);
      const savedBrand = localStorage.getItem('norah_brand_v5');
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

  // Pre-process all garment images at High-DPI
  useEffect(() => {
    items.forEach(async (item) => {
      if (!processedCache.current.has(item.id)) {
        const front = await processGarmentImage(item.frontUrl);
        const back = item.backUrl ? await processGarmentImage(item.backUrl) : undefined;
        processedCache.current.set(item.id, { front, back });
      }
    });
  }, [items]);

  const triggerEntrance = useCallback(() => {
    animState.current.slideX = 760;
    animState.current.velX = 0;
    animState.current.swing = -0.14;
    animState.current.swingVel = 0;
    animState.current.flipScaleX = 1;
    animState.current.textAlpha = 0;
    animState.current.textOffsetY = 26;
  }, []);

  // Main 60 FPS Editorial Studio Render Loop (1080 x 1920)
  useEffect(() => {
    let rafId: number;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(render);
        return;
      }
      const ctx = canvas.getContext('2d')!;
      const W = 1080;
      const H = 1920;

      // Pure Luxury Studio White Background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural studio framing lines
      ctx.strokeStyle = 'rgba(0,0,0,0.055)';
      ctx.lineWidth = 2;
      ctx.strokeRect(44, 44, W - 88, H - 88);

      // --- 1. TOP LUXURY BRAND HEADER ---
      if (logoImgRef.current) {
        const lw = 150;
        const lh = 95;
        ctx.drawImage(logoImgRef.current, W / 2 - lw / 2, 82, lw, lh);
      } else {
        // Couture Monogram Crest
        ctx.save();
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(W / 2 - 44, 88, 88, 88);
        ctx.fillStyle = '#18181b';
        ctx.font = '600 44px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(brandName.charAt(0) || 'N', W / 2, 148);
        ctx.restore();
      }

      ctx.fillStyle = '#111111';
      ctx.font = '600 32px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(brandName.split('').join('  '), W / 2, 224);

      ctx.fillStyle = '#71717a';
      ctx.font = '500 17px system-ui, -apple-system, sans-serif';
      ctx.fillText(brandTagline, W / 2, 256);

      // Top-right Look Indicator
      ctx.textAlign = 'right';
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(
        `LOOK  0${activeIndex + 1} / 0${items.length}`,
        W - 84,
        132
      );

      // --- 2. SLEEK ARCHITECTURAL SINGLE-GARMENT RAIL ---
      const railY = 340;
      // Ceiling suspension rods
      ctx.strokeStyle = '#d4d4d8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(160, 44);
      ctx.lineTo(160, railY);
      ctx.moveTo(W - 160, 44);
      ctx.lineTo(W - 160, railY);
      ctx.stroke();

      // Brushed Dark-Chrome Rail Bar
      const railGrad = ctx.createLinearGradient(110, railY - 6, 110, railY + 6);
      railGrad.addColorStop(0, '#52525b');
      railGrad.addColorStop(0.5, '#18181b');
      railGrad.addColorStop(1, '#3f3f46');
      ctx.fillStyle = railGrad;
      ctx.beginPath();
      ctx.roundRect(110, railY - 6, W - 220, 12, 6);
      ctx.fill();

      // Brass End Caps
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(110, railY, 9, 0, Math.PI * 2);
      ctx.arc(W - 110, railY, 9, 0, Math.PI * 2);
      ctx.fill();

      // --- 3. REEL CHOREOGRAPHY & SPRING-DAMPER PHYSICS ---
      const st = animState.current;
      let currentSide = viewSide;
      let beatZoom = 1.0;

      if (st.isReelActive) {
        const elapsed = (now - st.reelStartTime) / 1000;
        const perItemDur = 4.2; // 4.2s per dress (2.2s Front + 2.0s Back)
        const totalDur = items.length * perItemDur;

        if (elapsed >= totalDur && isRecording) {
          st.isReelActive = false;
        } else {
          const cycleTime = elapsed % totalDur;
          const idx = Math.floor(cycleTime / perItemDur);
          const localT = cycleTime - idx * perItemDur;

          if (idx !== activeIndex) {
            setActiveIndex(idx);
            triggerEntrance();
          }

          // Smooth Front -> Back turn at 2.1s
          if (localT < 2.0) {
            currentSide = 'front';
            st.flipScaleX += (1 - st.flipScaleX) * 10 * dt;
            beatZoom = 1 + Math.sin((localT / 2.0) * Math.PI) * 0.045;
          } else if (localT < 2.25) {
            const p = (localT - 2.0) / 0.25;
            st.flipScaleX = Math.max(0.04, 1 - p);
          } else if (localT < 2.5) {
            currentSide = 'back';
            const p = (localT - 2.25) / 0.25;
            st.flipScaleX = Math.max(0.04, p);
          } else {
            currentSide = 'back';
            st.flipScaleX += (1 - st.flipScaleX) * 10 * dt;
            beatZoom = 1 + Math.sin(((localT - 2.5) / 1.7) * Math.PI) * 0.045;
          }
        }
      } else {
        st.flipScaleX += (1 - st.flipScaleX) * 12 * dt;
      }

      // Spring-damper horizontal slide
      const force = -st.slideX * 115;
      st.velX = (st.velX + force * dt) * Math.exp(-15 * dt);
      st.slideX += st.velX * dt;

      // Pendulum hanger sway coupled with slide velocity
      const targetSwing = -st.velX * 0.00022 + Math.sin(now * 0.0022) * 0.012;
      const swingForce = (targetSwing - st.swing) * 70;
      st.swingVel = (st.swingVel + swingForce * dt) * Math.exp(-8 * dt);
      st.swing += st.swingVel * dt;

      // Smooth editorial text fade-in once garment settles
      if (Math.abs(st.slideX) < 160) {
        st.textAlpha = Math.min(1, st.textAlpha + dt * 3.2);
        st.textOffsetY += (0 - st.textOffsetY) * 10 * dt;
      }

      // --- 4. DRAW SINGLE GARMENT & COUTURE HANGER (LEFT-CENTER ZONE) ---
      const activeItem = items[activeIndex] || items[0];
      const cached = processedCache.current.get(activeItem.id);
      const activeVisual =
        currentSide === 'back' && cached?.back ? cached.back : cached?.front;

      const anchorX = 335 + st.slideX;
      const anchorY = railY;

      ctx.save();
      ctx.translate(anchorX, anchorY);
      ctx.rotate(st.swing);
      ctx.scale(st.flipScaleX * beatZoom, beatZoom);

      // Chrome Hook wrapping around rail
      ctx.strokeStyle = '#27272a';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 14, 16, Math.PI * 0.85, Math.PI * 2.15);
      ctx.lineTo(0, 56);
      ctx.stroke();

      // Sculpted Matte-Black Luxury Hanger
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

      // Garment Image anchored accurately at hanger shoulders
      if (activeVisual && activeVisual.canvas) {
        const gCanvas = activeVisual.canvas;
        const maxW = 470;
        const maxH = 740;
        const ratio = Math.min(maxW / gCanvas.width, maxH / gCanvas.height);
        const drawW = gCanvas.width * ratio;
        const drawH = gCanvas.height * ratio;

        // Smart neckline offset so collar hugs the hanger seamlessly
        const collarOffset = drawH * activeVisual.collarDipRatio;
        const drawY = 74 - collarOffset;

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.11)';
        ctx.shadowBlur = 38;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 26;

        // If showing Back without separate back photo, apply clean back-view shading
        if (currentSide === 'back' && !cached?.back) {
          ctx.filter = 'brightness(0.95) contrast(0.96)';
        }

        ctx.drawImage(gCanvas, -drawW / 2, drawY, drawW, drawH);
        ctx.restore();
      }
      ctx.restore();

      // --- 5. RIGHT-SIDE EDITORIAL TYPOGRAPHY (ZERO OVERLAP) ---
      const textX = 615;
      const baseTextY = 540 + st.textOffsetY;

      ctx.save();
      ctx.globalAlpha = st.textAlpha;
      ctx.textAlign = 'left';

      // View Side Pill Badge (FRONT / BACK)
      ctx.fillStyle = currentSide === 'front' ? '#18181b' : '#b45309';
      ctx.beginPath();
      ctx.roundRect(textX, baseTextY - 62, 112, 34, 17);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(currentSide.toUpperCase(), textX + 26, baseTextY - 39);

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

      // Fabric / Craftsmanship Note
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

      // --- 6. LUXURY BOTTOM CAMPAIGN EDITORIAL FOOTER (FILLS BOTTOM SPACE CREATIVELY) ---
      const footerTop = 1360;
      ctx.save();
      // Subtle Editorial Archival Card
      ctx.fillStyle = '#fafafa';
      ctx.strokeStyle = '#f4f4f5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(84, footerTop, W - 168, 360, 28);
      ctx.fill();
      ctx.stroke();

      // Season & Edition Badge
      ctx.textAlign = 'left';
      ctx.fillStyle = '#b45309';
      ctx.font = '700 17px system-ui, sans-serif';
      ctx.fillText('ARCHIVE EDITION  •  2027 CAPSULE', 132, footerTop + 64);

      // Editorial Campaign Quote
      ctx.fillStyle = '#18181b';
      ctx.font = '400 34px Georgia, serif';
      ctx.fillText('Tailored silhouettes crafted for', 132, footerTop + 124);
      ctx.font = 'italic 34px Georgia, serif';
      ctx.fillText('effortless everyday elegance.', 132, footerTop + 168);

      // Progress Timeline Bar across items
      const barX = 132;
      const barY = footerTop + 230;
      const barW = W - 264;
      ctx.fillStyle = '#e4e4e7';
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, 5, 3);
      ctx.fill();

      const progressFrac = (activeIndex + 1) / items.length;
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW * progressFrac, 5, 3);
      ctx.fill();

      // Bottom Store Call-to-Action & Handle
      ctx.fillStyle = '#52525b';
      ctx.font = '600 19px system-ui, sans-serif';
      ctx.fillText('DM TO ORDER  •  WORLDWIDE SHIPPING', 132, footerTop + 296);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#18181b';
      ctx.font = '700 20px system-ui, sans-serif';
      ctx.fillText(`@${brandName.toLowerCase()}westerncollection`, W - 132, footerTop + 296);
      ctx.restore();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [activeIndex, items, viewSide, brandName, brandTagline, isRecording, triggerEntrance]);

  const handleNext = () => {
    setViewSide('front');
    setActiveIndex((prev) => (prev + 1) % items.length);
    triggerEntrance();
  };

  const toggleAutoReel = () => {
    if (isAutoPlaying) {
      setIsAutoPlaying(false);
      animState.current.isReelActive = false;
    } else {
      setActiveIndex(0);
      setViewSide('front');
      triggerEntrance();
      animState.current.reelStartTime = performance.now();
      animState.current.isReelActive = true;
      setIsAutoPlaying(true);
    }
  };

  // High-FPS Full-Duration Video Recorder (WhatsApp & Instagram Ready)
  const handleRecordReel = () => {
    const canvas = canvasRef.current;
    if (!canvas || isRecording) return;

    setActiveIndex(0);
    setViewSide('front');
    triggerEntrance();
    const startTime = performance.now();
    animState.current.reelStartTime = startTime;
    animState.current.isReelActive = true;
    setIsAutoPlaying(true);
    setIsRecording(true);
    setRecordProgress(1);

    const totalDurationMs = items.length * 4200;
    const chunks: Blob[] = [];

    const stream = canvas.captureStream(60);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 14000000, // 14 Mbps Studio Master
    });

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = async () => {
      const rawBlob = new Blob(chunks, { type: mimeType });
      const actualDuration = performance.now() - startTime;
      const fixedBlob = await patchWebmDuration(rawBlob, actualDuration);

      const url = URL.createObjectURL(fixedBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${brandName}_REEL_${Date.now()}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setIsRecording(false);
      setIsAutoPlaying(false);
      animState.current.isReelActive = false;
      setRecordProgress(0);
    };

    recorder.start(200);

    const progressTimer = setInterval(() => {
      const elapsed = performance.now() - startTime;
      const pct = Math.min(99, Math.round((elapsed / totalDurationMs) * 100));
      setRecordProgress(pct);
      if (elapsed >= totalDurationMs) {
        clearInterval(progressTimer);
        if (recorder.state !== 'inactive') recorder.stop();
      }
    }, 150);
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
    localStorage.setItem('norah_luxury_v5', JSON.stringify(updated));
    setFName('');
    setFSub('');
    setFPrice('');
    setFFront(null);
    setFBack(null);
    setActiveIndex(updated.length - 1);
    triggerEntrance();
    setShowManage(false);
  };

  const handleDeleteGarment = (id: string) => {
    if (items.length <= 1) return;
    const updated = items.filter((it) => it.id !== id);
    setItems(updated);
    localStorage.setItem('norah_luxury_v5', JSON.stringify(updated));
    setActiveIndex(0);
  };

  return (
    <div className="min-h-screen bg-neutral-100 text-neutral-900 flex flex-col items-center justify-between p-3 select-none">
      {/* Top Studio Controls */}
      <div className="w-full max-w-md flex items-center justify-between gap-2 py-1.5">
        <button
          onClick={toggleAutoReel}
          disabled={isRecording}
          className="flex-1 bg-neutral-900 hover:bg-neutral-800 active:scale-95 transition text-white font-semibold text-xs py-3 px-3 rounded-full shadow-sm"
        >
          {isAutoPlaying && !isRecording ? '⏸ Pause Reel' : '▶ Auto Reel'}
        </button>

        <button
          onClick={handleRecordReel}
          disabled={isRecording}
          className={`flex-1 ${
            isRecording ? 'bg-red-600 animate-pulse' : 'bg-rose-600 hover:bg-rose-700'
          } active:scale-95 transition text-white font-semibold text-xs py-3 px-3 rounded-full shadow-sm`}
        >
          {isRecording ? `⏺ Saving ${recordProgress}%` : '🎥 Record Reel'}
        </button>

        <button
          onClick={() => setShowManage(true)}
          disabled={isRecording}
          className="bg-white border border-neutral-200 hover:bg-neutral-50 active:scale-95 transition text-neutral-900 font-semibold text-xs py-3 px-4 rounded-full shadow-sm"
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
            if (!isAutoPlaying && !isRecording) handleNext();
          }}
          className="w-full h-full object-contain cursor-pointer"
        />
      </div>

      {/* Interactive Bottom Controls */}
      <div className="w-full max-w-md flex items-center justify-between gap-2 py-2">
        <button
          onClick={() => setViewSide((s) => (s === 'front' ? 'back' : 'front'))}
          className="flex-1 bg-white border border-neutral-200 py-2.5 rounded-full text-xs font-semibold shadow-2xs active:scale-95 transition"
        >
          ↻ Turn {viewSide === 'front' ? 'Back' : 'Front'}
        </button>
        <button
          onClick={handleNext}
          className="flex-1 bg-neutral-900 text-white py-2.5 rounded-full text-xs font-semibold shadow-2xs active:scale-95 transition"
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
                    localStorage.setItem('norah_brand_v5', e.target.value);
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
                        localStorage.setItem('norah_logo_v5', url);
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
                      setActiveIndex(idx);
                      triggerEntrance();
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
