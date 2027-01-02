'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';

interface DressItem {
  id: string;
  name: string;
  subtitle: string;
  price: string;
  sizes: string[];
  description: string;
  frontImageUrl: string;
  backImageUrl?: string;
}

const DEFAULT_DRESSES: DressItem[] = [
  {
    id: '1',
    name: 'Overshirt',
    subtitle: 'in Bone',
    price: '₹1,499',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    description: 'Relaxed organic cotton overshirt with clean tailoring and soft drape.',
    frontImageUrl: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=1600&q=100',
  },
  {
    id: '2',
    name: 'Camp Shirt',
    subtitle: 'in Stone',
    price: '₹1,299',
    sizes: ['S', 'M', 'L', 'XL'],
    description: 'Breathable washed linen-blend shirt crafted for effortless everyday wear.',
    frontImageUrl: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=1600&q=100',
  },
  {
    id: '3',
    name: 'Essential Tee',
    subtitle: 'in Indigo',
    price: '₹899',
    sizes: ['XS', 'S', 'M', 'L'],
    description: 'Heavyweight combed cotton tee with structured collar and relaxed fit.',
    frontImageUrl: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1600&q=100',
  },
];

// Ultra-HD Smart White-Background Remover + Edge Anti-Aliasing + Auto-Trim
function processGarmentCutout(img: HTMLImageElement): HTMLCanvasElement {
  const maxDim = 2000;
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  if (w > maxDim || h > maxDim) {
    const scale = maxDim / Math.max(w, h);
    w = Math.round(w * scale);
    h = Math.round(h * scale);
  }

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return off;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  let hasAlpha = false;
  for (let i = 3; i < data.length; i += 40) {
    if (data[i] < 245) {
      hasAlpha = true;
      break;
    }
  }

  if (!hasAlpha) {
    const isBgPixel = (idx: number) => {
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const brightness = (r + g + b) / 3;
      const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
      return brightness > 228 && maxDiff < 22;
    };

    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const pushIfBg = (x: number, y: number) => {
      const pos = y * w + x;
      if (visited[pos]) return;
      visited[pos] = 1;
      if (isBgPixel(pos * 4)) {
        queue[tail++] = pos;
      }
    };

    for (let x = 0; x < w; x++) {
      pushIfBg(x, 0);
      pushIfBg(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      pushIfBg(0, y);
      pushIfBg(w - 1, y);
    }

    while (head < tail) {
      const pos = queue[head++];
      data[pos * 4 + 3] = 0;

      const x = pos % w;
      const y = (pos - x) / w;

      if (x > 0) pushIfBg(x - 1, y);
      if (x < w - 1) pushIfBg(x + 1, y);
      if (y > 0) pushIfBg(x, y - 1);
      if (y < h - 1) pushIfBg(x, y + 1);
    }

    const alphaCopy = new Uint8ClampedArray(w * h);
    for (let i = 0; i < w * h; i++) alphaCopy[i] = data[i * 4 + 3];

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (alphaCopy[p] > 0) {
          const neighborsTransparent =
            (alphaCopy[p - 1] === 0 ? 1 : 0) +
            (alphaCopy[p + 1] === 0 ? 1 : 0) +
            (alphaCopy[p - w] === 0 ? 1 : 0) +
            (alphaCopy[p + w] === 0 ? 1 : 0);
          if (neighborsTransparent > 0) {
            data[p * 4 + 3] = Math.round(255 * (1 - neighborsTransparent * 0.18));
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  let minX = w,
    minY = h,
    maxX = 0,
    maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX > minX && maxY > minY) {
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const trimmed = document.createElement('canvas');
    trimmed.width = cropW;
    trimmed.height = cropH;
    const tCtx = trimmed.getContext('2d');
    if (tCtx) {
      tCtx.drawImage(off, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
      return trimmed;
    }
  }

  return off;
}

export default function NorahInternationalCampaignStudio() {
  const [dresses, setDresses] = useState<DressItem[]>(DEFAULT_DRESSES);
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewSide, setViewSide] = useState<'front' | 'back'>('front');
  const [selectedSize, setSelectedSize] = useState<string>('M');
  const [isPlayingReel, setIsPlayingReel] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [showManage, setShowManage] = useState(false);

  // Shop Logo & Brand Settings
  const [shopLogo, setShopLogo] = useState<string | null>(null);
  const [shopName, setShopName] = useState('NORAH');
  const [shopTagline, setShopTagline] = useState('WESTERN COLLECTION');

  // Add Dress Form States
  const [newName, setNewName] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newSizes, setNewSizes] = useState('XS, S, M, L, XL');
  const [newFrontImg, setNewFrontImg] = useState<string | null>(null);
  const [newBackImg, setNewBackImg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const processedCutoutsRef = useRef<Record<string, HTMLCanvasElement>>({});
  const loadedLogoRef = useRef<HTMLImageElement | null>(null);

  // Single-Garment Architectural Rail Cinematography & Physics State
  // ZERO clutter: Only ONE garment exists on the sleek boutique rail at a time!
  const animRef = useRef({
    activeIdx: 0,
    prevIdx: -1,
    // Incoming / Active Garment Physics on the Sleek Overhead Boutique Rail
    x: 295,
    vx: 0,
    y: 410,
    vy: 0,
    scale: 1.12,
    angle: 0,
    vAngle: 0,
    flipScaleX: 1,
    alpha: 1,
    // Outgoing Garment Physics (glides smoothly off-screen left as new garment glides in)
    outX: -600,
    outVx: 0,
    outAngle: 0,
    outAlpha: 0,

    side: 'front' as 'front' | 'back',
    targetFlip: 1,
    textRevealProgress: 1,
    railAlpha: 1,
    introAlpha: 0,
    outroAlpha: 0,
    cameraZoom: 1,
    mode: 'idle' as 'idle' | 'reel' | 'recording',
    reelPhase: 'hero-hold' as
      | 'brand-intro'
      | 'glide-enter'
      | 'hero-hold'
      | 'turn-back'
      | 'turn-front'
      | 'brand-outro',
    phaseTimer: 0,
    totalElapsed: 0,
    lastTime: 0,
  });

  // Load saved inventory & shop logo
  useEffect(() => {
    const saved = localStorage.getItem('norah_intl_campaign_v7');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setDresses(parsed);
        }
      } catch (e) {
        console.error(e);
      }
    }

    const savedBrand = localStorage.getItem('norah_brand_settings_v1');
    if (savedBrand) {
      try {
        const b = JSON.parse(savedBrand);
        if (b.shopLogo) setShopLogo(b.shopLogo);
        if (b.shopName) setShopName(b.shopName);
        if (b.shopTagline) setShopTagline(b.shopTagline);
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  // Preload Shop Logo Image
  useEffect(() => {
    if (shopLogo) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = shopLogo;
      img.onload = () => {
        loadedLogoRef.current = img;
      };
    } else {
      loadedLogoRef.current = null;
    }
  }, [shopLogo]);

  const saveBrandSettings = (logo: string | null, name: string, tagline: string) => {
    setShopLogo(logo);
    setShopName(name);
    setShopTagline(tagline);
    localStorage.setItem(
      'norah_brand_settings_v1',
      JSON.stringify({ shopLogo: logo, shopName: name, shopTagline: tagline })
    );
  };

  // Preload & Auto-Cutout all images at ultra-high resolution
  useEffect(() => {
    dresses.forEach((item) => {
      [item.frontImageUrl, item.backImageUrl].forEach((url) => {
        if (url && !processedCutoutsRef.current[url]) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = url;
          img.onload = () => {
            processedCutoutsRef.current[url] = processGarmentCutout(img);
          };
        }
      });
    });
  }, [dresses]);

  const saveDresses = (updated: DressItem[]) => {
    setDresses(updated);
    localStorage.setItem('norah_intl_campaign_v7', JSON.stringify(updated));
  };

  // Trigger Single-Item Boutique Rail Glide Transition
  const transitionToDress = useCallback((idx: number, isFirstInReel = false) => {
    const s = animRef.current;

    if (!isFirstInReel) {
      s.prevIdx = s.activeIdx;
      s.outX = s.x;
      s.outVx = -1150;
      s.outAngle = s.angle;
      s.outAlpha = 1;
    } else {
      s.prevIdx = -1;
      s.outAlpha = 0;
    }

    s.activeIdx = idx;
    // Start cleanly from the right edge of the rail and glide with natural inertia to hero position
    s.x = 1260;
    s.vx = 0;
    s.y = 410;
    s.vy = 0;
    s.angle = -0.24; // Natural physical lag as hanger slides rapidly along the brass/steel rail
    s.vAngle = 0;
    s.flipScaleX = 1;
    s.alpha = 1;

    s.side = 'front';
    s.targetFlip = 1;
    s.textRevealProgress = 0;
    s.reelPhase = 'glide-enter';
    s.phaseTimer = 0;

    setActiveIndex(idx);
    setViewSide('front');
  }, []);

  const toggleSide = useCallback((targetSide?: 'front' | 'back') => {
    const s = animRef.current;
    const nextSide = targetSide || (s.side === 'front' ? 'back' : 'front');
    s.side = nextSide;
    s.targetFlip = nextSide === 'front' ? 1 : -1;
    s.vAngle += 0.55;
    setViewSide(nextSide);
  }, []);

  // Draw Luxury Boutique Monogram Emblem + Uploaded Shop Logo
  const drawLuxuryBrandEmblem = (
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    scale = 1
  ) => {
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.scale(scale, scale);

    const logoImg = loadedLogoRef.current;
    if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
      const maxLogoW = 340;
      const maxLogoH = 135;
      const ratio = Math.min(maxLogoW / logoImg.naturalWidth, maxLogoH / logoImg.naturalHeight);
      const w = logoImg.naturalWidth * ratio;
      const h = logoImg.naturalHeight * ratio;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(logoImg, -w / 2, -h / 2 - 12, w, h);

      ctx.fillStyle = '#52525b';
      ctx.font = '600 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        (shopTagline || 'WESTERN COLLECTION').toUpperCase().split('').join(' '),
        0,
        h / 2 + 18
      );
    } else {
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -56, 28, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -56, 22, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#18181b';
      ctx.font = 'italic 600 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText((shopName || 'N').charAt(0).toUpperCase(), 0, -46);

      ctx.fillStyle = '#111827';
      ctx.font = '600 42px Georgia, serif';
      ctx.fillText((shopName || 'NORAH').toUpperCase().split('').join(' '), 0, 12);

      ctx.fillStyle = '#71717a';
      ctx.font = '500 17px sans-serif';
      ctx.fillText(
        (shopTagline || 'WESTERN COLLECTION').toUpperCase().split('').join(' '),
        0,
        44
      );
    }

    ctx.restore();
  };

  // Draw Architectural Minimalist Single-Bar Runway Rail (Clean, modern luxury gallery look)
  const drawArchitecturalRail = (
    ctx: CanvasRenderingContext2D,
    railY: number,
    opacity: number
  ) => {
    if (opacity <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = opacity;

    // Full-bleed sleek brushed-steel & matte-black gallery rail
    const grad = ctx.createLinearGradient(0, railY - 4, 0, railY + 4);
    grad.addColorStop(0, '#a1a1aa');
    grad.addColorStop(0.5, '#18181b');
    grad.addColorStop(1, '#71717a');

    ctx.strokeStyle = grad;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, railY);
    ctx.lineTo(1080, railY);
    ctx.stroke();

    // Subtle ceiling suspension rods on far edges for architectural depth
    ctx.strokeStyle = '#e4e4e7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(95, 212);
    ctx.lineTo(95, railY);
    ctx.moveTo(985, 212);
    ctx.lineTo(985, railY);
    ctx.stroke();

    // Precision brass collar joints where rods meet the rail
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(89, railY - 7, 12, 14, 3);
    ctx.roundRect(979, railY - 7, 12, 14, 3);
    ctx.fill();

    ctx.restore();
  };

  // Draw High-Res Cutout Garment on Precision Boutique Hanger
  const drawHangerAndGarment = (
    ctx: CanvasRenderingContext2D,
    item: DressItem,
    x: number,
    y: number,
    scale: number,
    angle: number,
    flipScaleX: number,
    alpha: number
  ) => {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale * flipScaleX, scale);

    // Brushed Chrome Hook hooking directly onto the rail
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -16, 15, Math.PI * 0.85, Math.PI * 2.25);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(0, 14);
    ctx.stroke();

    // Sculpted Matte-Black Luxury Hanger
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.quadraticCurveTo(78, 22, 142, 56);
    ctx.quadraticCurveTo(146, 64, 136, 68);
    ctx.lineTo(0, 26);
    ctx.lineTo(-136, 68);
    ctx.quadraticCurveTo(-146, 64, -142, 56);
    ctx.quadraticCurveTo(-78, 22, 0, 10);
    ctx.closePath();
    ctx.fill();

    // Subtle metallic brand plate at center of hanger
    ctx.fillStyle = '#d4d4d8';
    ctx.fillRect(-14, 15, 28, 4);

    const useBack = flipScaleX < 0;
    const imgUrl = useBack && item.backImageUrl ? item.backImageUrl : item.frontImageUrl;
    const cutoutCanvas = processedCutoutsRef.current[imgUrl];

    if (cutoutCanvas && cutoutCanvas.width > 0) {
      // Generous hero size on the left side (max width 445px => right edge <= 545px, clear of text at 605px)
      const maxW = 445;
      const maxH = 650;
      const ratio = Math.min(maxW / cutoutCanvas.width, maxH / cutoutCanvas.height);
      const drawW = cutoutCanvas.width * ratio;
      const drawH = cutoutCanvas.height * ratio;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Soft studio directional drop shadow
      ctx.shadowColor = 'rgba(0,0,0,0.15)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetX = 6;
      ctx.shadowOffsetY = 18;

      if (useBack && !item.backImageUrl) {
        ctx.filter = 'brightness(0.92) contrast(1.02)';
      }

      ctx.drawImage(cutoutCanvas, -drawW / 2, 20, drawW, drawH);
      ctx.filter = 'none';

      if (useBack && !item.backImageUrl) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0,0,0,0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-drawW * 0.22, 76);
        ctx.quadraticCurveTo(0, 86, drawW * 0.22, 76);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  };

  // Helper for staggered editorial line entrance
  const drawStaggeredLine = (
    ctx: CanvasRenderingContext2D,
    progress: number,
    delay: number,
    drawFn: (alpha: number, offsetY: number) => void
  ) => {
    const localP = Math.max(0, Math.min(1, (progress - delay) / 0.3));
    const eased = 1 - Math.pow(1 - localP, 3);
    if (eased <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = eased;
    drawFn(eased, (1 - eased) * 20);
    ctx.restore();
  };

  // Master 1080x1920 60FPS International Luxury Campaign Film Render Loop
  useEffect(() => {
    let animId: number;

    const render = (time: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        animId = requestAnimationFrame(render);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = animRef.current;
      if (!s.lastTime) s.lastTime = time;
      const dt = Math.min((time - s.lastTime) / 1000, 0.05);
      s.lastTime = time;

      const W = 1080;
      const H = 1920;

      // 1. Pure Studio White Canvas (#FFFFFF)
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural studio lighting gradient (barely perceptible warm-white gallery depth)
      const studioGlow = ctx.createRadialGradient(W * 0.35, H * 0.45, 50, W * 0.5, H * 0.5, 950);
      studioGlow.addColorStop(0, '#ffffff');
      studioGlow.addColorStop(1, '#fafafa');
      ctx.fillStyle = studioGlow;
      ctx.fillRect(0, 0, W, H);

      // 2. Luxury Fashion Campaign Sequencer (One Garment at a Time!)
      const introDur = 1.15;
      const perDressDur = 3.8;
      const outroDur = 1.45;

      if (s.mode === 'reel' || s.mode === 'recording') {
        s.phaseTimer += dt;
        s.totalElapsed += dt;

        if (s.reelPhase === 'brand-intro') {
          s.introAlpha = Math.min(1, s.phaseTimer * 2.4);
          s.cameraZoom = 1.03 - Math.min(0.03, (s.phaseTimer / introDur) * 0.03);
          if (s.phaseTimer >= introDur) {
            s.introAlpha = 0;
            transitionToDress(0, true);
          }
        } else if (s.reelPhase === 'brand-outro') {
          s.outroAlpha = Math.min(1, s.phaseTimer * 2.2);
          if (s.phaseTimer >= outroDur) {
            const wasRec = s.mode === 'recording';
            s.mode = 'idle';
            s.reelPhase = 'hero-hold';
            s.outroAlpha = 0;
            s.cameraZoom = 1;
            setIsRecording(false);
            setIsPlayingReel(false);
            if (wasRec) {
              window.dispatchEvent(new Event('norah-luxury-stop-rec'));
            }
          }
        } else {
          // Single-garment editorial choreography:
          // 0.0s - 0.85s: Glides smoothly along rail from right into hero focus + settles with pendulum physics
          // 0.85s - 1.85s: Hero Front showcase + staggered editorial typography reveal
          // 1.85s - 2.95s: Smooth 3D Back turn showcase
          // 2.95s - 3.80s: Return to Crisp Front hero shot before sliding out for next look
          if (s.phaseTimer < 0.85) {
            s.reelPhase = 'glide-enter';
            s.cameraZoom += (1.0 - s.cameraZoom) * Math.min(1, dt * 4);
          } else if (s.phaseTimer < 1.85) {
            s.reelPhase = 'hero-hold';
            s.cameraZoom += (1.028 - s.cameraZoom) * Math.min(1, dt * 2.5);
          } else if (s.phaseTimer < 2.95) {
            if (s.reelPhase !== 'turn-back') {
              s.reelPhase = 'turn-back';
              s.side = 'back';
              s.targetFlip = -1;
              s.vAngle += 0.45;
              setViewSide('back');
            }
          } else if (s.phaseTimer < perDressDur) {
            if (s.reelPhase !== 'turn-front') {
              s.reelPhase = 'turn-front';
              s.side = 'front';
              s.targetFlip = 1;
              s.vAngle -= 0.45;
              setViewSide('front');
            }
          } else {
            const nextIdx = s.activeIdx + 1;
            if (nextIdx >= dresses.length) {
              s.reelPhase = 'brand-outro';
              s.phaseTimer = 0;
              s.outroAlpha = 0;
            } else {
              transitionToDress(nextIdx, false);
            }
          }
        }

        if (s.mode === 'recording') {
          const totalDur = introDur + dresses.length * perDressDur + outroDur;
          setRecordProgress(Math.min(99, Math.round((s.totalElapsed / totalDur) * 100)));
        }
      } else {
        s.cameraZoom += (1 - s.cameraZoom) * Math.min(1, dt * 5);
      }

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(s.cameraZoom, s.cameraZoom);
      ctx.translate(-W / 2, -H / 2);

      // 3. Single-Garment Boutique Rail Physics
      const railY = 410;
      drawArchitecturalRail(ctx, railY, 1);

      // Update Outgoing Garment (slides smoothly out to the left & fades away)
      if (s.outAlpha > 0.01 && s.prevIdx >= 0 && dresses[s.prevIdx]) {
        s.outVx += -1800 * dt;
        s.outX += s.outVx * dt;
        s.outAngle += (0.22 - s.outAngle) * Math.min(1, dt * 8);
        s.outAlpha = Math.max(0, s.outAlpha - dt * 2.8);

        drawHangerAndGarment(
          ctx,
          dresses[s.prevIdx],
          s.outX,
          railY,
          1.12,
          s.outAngle,
          1,
          s.outAlpha
        );
      }

      // Update Active Hero Garment (Spring-damper horizontal glide + natural pendulum damping)
      const targetX = 295; // Centered cleanly in left hero zone (right edge <= 542px)
      const k = 115;
      const damp = 15.2;
      const ax = (targetX - s.x) * k;
      s.vx = (s.vx + ax * dt) * Math.exp(-damp * dt);
      s.x += s.vx * dt;

      // Realistic physical swing proportional to horizontal rail acceleration + gentle studio air breathe
      const targetSway = -s.vx * 0.00028 + Math.sin(time / 850) * 0.009;
      const swayForce = (targetSway - s.angle) * 68;
      s.vAngle = (s.vAngle + swayForce * dt) * Math.exp(-7.8 * dt);
      s.angle += s.vAngle * dt;

      s.flipScaleX += (s.targetFlip - s.flipScaleX) * Math.min(1, dt * 9.5);

      const activeItem = dresses[s.activeIdx] || dresses[0];
      if (activeItem) {
        drawHangerAndGarment(
          ctx,
          activeItem,
          s.x,
          railY,
          1.12,
          s.angle,
          s.flipScaleX,
          1
        );
      }

      // 4. Top Luxury Brand Logo & Editorial Look Counter
      drawLuxuryBrandEmblem(ctx, W / 2, 132, 1);

      ctx.save();
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '600 15px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`LOOK 0${s.activeIdx + 1} / 0${dresses.length}`, W - 72, 178);

      ctx.strokeStyle = '#f4f4f5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(72, 212);
      ctx.lineTo(W - 72, 212);
      ctx.stroke();
      ctx.restore();

      // 5. Editorial Typography in Dedicated Right Column (Synchronized with single garment entrance!)
      // Starts revealing smoothly as the garment glides into position
      if (Math.abs(s.x - targetX) < 380 || s.mode === 'idle') {
        s.textRevealProgress = Math.min(1.5, s.textRevealProgress + dt * 1.35);
      }

      if (activeItem) {
        const rightColX = 605;
        const maxColW = W - rightColX - 60;
        const baseTextY = 545;

        // Line 1: Bold High-Contrast Editorial Title
        drawStaggeredLine(ctx, s.textRevealProgress, 0.0, (_, offY) => {
          ctx.fillStyle = '#111827';
          ctx.font = '700 54px Georgia, "Times New Roman", serif';
          ctx.textAlign = 'left';
          ctx.fillText(activeItem.name, rightColX, baseTextY + offY, maxColW);
        });

        // Line 2: Classic Editorial Italic Subtitle
        drawStaggeredLine(ctx, s.textRevealProgress, 0.12, (_, offY) => {
          ctx.fillStyle = '#3f3f46';
          ctx.font = 'italic 44px Georgia, "Times New Roman", serif';
          ctx.textAlign = 'left';
          ctx.fillText(activeItem.subtitle || 'Collection', rightColX, baseTextY + 54 + offY, maxColW);
        });

        // Line 3: Price + Current View Badge (FRONT / BACK)
        drawStaggeredLine(ctx, s.textRevealProgress, 0.24, (_, offY) => {
          ctx.fillStyle = '#18181b';
          ctx.font = '600 32px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(activeItem.price, rightColX, baseTextY + 116 + offY);

          const viewText = s.side === 'front' ? 'FRONT' : 'BACK';
          ctx.fillStyle = s.side === 'front' ? '#f4f4f5' : '#18181b';
          ctx.beginPath();
          ctx.roundRect(rightColX + 150, baseTextY + 88 + offY, 96, 34, 17);
          ctx.fill();

          ctx.fillStyle = s.side === 'front' ? '#52525b' : '#ffffff';
          ctx.font = '700 15px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(viewText, rightColX + 198, baseTextY + 110 + offY);
          ctx.textAlign = 'left';
        });

        // Line 4: Thin Hairline Divider + Description
        drawStaggeredLine(ctx, s.textRevealProgress, 0.36, (_, offY) => {
          ctx.strokeStyle = '#e4e4e7';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(rightColX, baseTextY + 146 + offY);
          ctx.lineTo(W - 60, baseTextY + 146 + offY);
          ctx.stroke();

          ctx.fillStyle = '#52525b';
          ctx.font = '400 22px sans-serif';
          const words = (activeItem.description || '').split(' ');
          let line = '';
          let lineY = baseTextY + 186 + offY;
          words.forEach((word) => {
            const testLine = line + word + ' ';
            if (ctx.measureText(testLine).width > maxColW) {
              ctx.fillText(line, rightColX, lineY);
              line = word + ' ';
              lineY += 32;
            } else {
              line = testLine;
            }
          });
          ctx.fillText(line, rightColX, lineY);
        });

        // Line 5: Editorial Size Selector Boxes
        drawStaggeredLine(ctx, s.textRevealProgress, 0.48, (_, offY) => {
          const sizeY = baseTextY + 295 + offY;
          ctx.fillStyle = '#71717a';
          ctx.font = '600 16px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('S I Z E', rightColX, sizeY);

          const sizes = activeItem.sizes || ['S', 'M', 'L', 'XL'];
          let curBoxX = rightColX;
          sizes.forEach((sz) => {
            const isLong = sz.length > 3;
            const boxW = isLong ? Math.max(124, sz.length * 14 + 28) : 56;
            const boxY = sizeY + 18;
            const isSel = sz === selectedSize || sizes.length === 1;

            ctx.fillStyle = isSel ? '#18181b' : '#ffffff';
            ctx.strokeStyle = isSel ? '#18181b' : '#d4d4d8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(curBoxX, boxY, boxW, 46, 8);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = isSel ? '#ffffff' : '#18181b';
            ctx.font = '600 18px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(sz, curBoxX + boxW / 2, boxY + 30);
            ctx.textAlign = 'left';

            curBoxX += boxW + 12;
          });
        });

        // Front / Back Pill Switcher centered cleanly under the garment
        const pillX = 295 - 120;
        const pillY = 1265;
        ctx.save();
        ctx.fillStyle = '#f4f4f5';
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, 240, 52, 26);
        ctx.fill();

        const isFront = s.side === 'front';
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.roundRect(isFront ? pillX + 6 : pillX + 120, pillY + 6, 114, 40, 20);
        ctx.fill();

        ctx.font = '600 19px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = isFront ? '#ffffff' : '#52525b';
        ctx.fillText('Front', pillX + 63, pillY + 33);
        ctx.fillStyle = !isFront ? '#ffffff' : '#52525b';
        ctx.fillText('Back', pillX + 177, pillY + 33);
        ctx.restore();
      }

      // Bottom Progress Dots & Signature Handle
      ctx.save();
      const dotStartX = W / 2 - ((dresses.length - 1) * 28) / 2;
      dresses.forEach((_, idx) => {
        ctx.fillStyle = idx === s.activeIdx ? '#18181b' : '#d4d4d8';
        ctx.beginPath();
        ctx.arc(dotStartX + idx * 28, 1765, idx === s.activeIdx ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = '#a1a1aa';
      ctx.font = '500 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `@${(shopName || 'NORAH').toUpperCase()}WESTERNCOLLECTION`,
        W / 2,
        1845
      );
      ctx.restore();

      ctx.restore(); // End camera zoom transform

      // 6. Luxury Brand Logo Intro Overlay
      if (s.introAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = s.introAlpha;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, W, H);

        drawLuxuryBrandEmblem(ctx, W / 2, H / 2 - 40, 1.55);

        ctx.strokeStyle = '#d4d4d8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(W / 2 - 90, H / 2 + 75);
        ctx.lineTo(W / 2 + 90, H / 2 + 75);
        ctx.stroke();

        ctx.fillStyle = '#71717a';
        ctx.font = 'italic 28px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('Curated Lookbook', W / 2, H / 2 + 128);
        ctx.restore();
      }

      // 7. Luxury Brand Logo Finale Outro Overlay
      if (s.outroAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = s.outroAlpha;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, W, H);

        drawLuxuryBrandEmblem(ctx, W / 2, H / 2 - 70, 1.45);

        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(W / 2 - 230, H / 2 + 75, 460, 68, 34);
        ctx.stroke();

        ctx.fillStyle = '#18181b';
        ctx.font = '600 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SHOP THE COLLECTION', W / 2, H / 2 + 117);

        ctx.fillStyle = '#71717a';
        ctx.font = '500 20px sans-serif';
        ctx.fillText(
          `@${(shopName || 'NORAH').toUpperCase()}WESTERNCOLLECTION`,
          W / 2,
          H / 2 + 205
        );
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [dresses, selectedSize, transitionToDress, shopName, shopTagline]);

  // High-Bitrate 60FPS Luxury Reel Recorder
  const startRecording = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const chunks: Blob[] = [];
    const stream = canvas.captureStream(60);
    const mimeType = MediaRecorder.isTypeSupported('video/mp4')
      ? 'video/mp4'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 15000000, // 15 Mbps International Campaign Master Quality
    });

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      setRecordProgress(100);
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `NORAH_CAMPAIGN_REEL_${Date.now()}.${mimeType.includes('mp4') ? 'mp4' : 'webm'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setTimeout(() => setRecordProgress(0), 1200);
    };

    const onStopRec = () => {
      if (recorder.state !== 'inactive') recorder.stop();
      window.removeEventListener('norah-luxury-stop-rec', onStopRec);
    };
    window.addEventListener('norah-luxury-stop-rec', onStopRec);

    const s = animRef.current;
    s.activeIdx = 0;
    s.prevIdx = -1;
    s.outAlpha = 0;
    s.reelPhase = 'brand-intro';
    s.phaseTimer = 0;
    s.totalElapsed = 0;
    s.introAlpha = 0;
    s.outroAlpha = 0;
    s.mode = 'recording';
    setActiveIndex(0);

    recorder.start(100);
    setIsRecording(true);
    setIsPlayingReel(true);
  };

  const stopRecording = () => {
    animRef.current.mode = 'idle';
    animRef.current.reelPhase = 'hero-hold';
    animRef.current.introAlpha = 0;
    animRef.current.outroAlpha = 0;
    setIsRecording(false);
    setIsPlayingReel(false);
    window.dispatchEvent(new Event('norah-luxury-stop-rec'));
  };

  const toggleReel = () => {
    const s = animRef.current;
    if (isPlayingReel) {
      s.mode = 'idle';
      s.reelPhase = 'hero-hold';
      s.introAlpha = 0;
      s.outroAlpha = 0;
      setIsPlayingReel(false);
    } else {
      s.activeIdx = 0;
      s.prevIdx = -1;
      s.outAlpha = 0;
      s.reelPhase = 'brand-intro';
      s.phaseTimer = 0;
      s.totalElapsed = 0;
      s.introAlpha = 0;
      s.outroAlpha = 0;
      s.mode = 'reel';
      setActiveIndex(0);
      setIsPlayingReel(true);
    }
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setter(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        saveBrandSettings(reader.result, shopName, shopTagline);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddDress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newFrontImg) return;
    const parsedSizes = newSizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const item: DressItem = {
      id: Date.now().toString(),
      name: newName,
      subtitle: newSubtitle || 'Collection',
      price: newPrice || '₹1,199',
      sizes: parsedSizes.length > 0 ? parsedSizes : ['S', 'M', 'L', 'XL'],
      description: newDesc || 'Tailored boutique piece crafted with premium fabric.',
      frontImageUrl: newFrontImg,
      backImageUrl: newBackImg || undefined,
    };

    const updated = [...dresses, item];
    saveDresses(updated);
    setNewName('');
    setNewSubtitle('');
    setNewPrice('');
    setNewDesc('');
    setNewFrontImg(null);
    setNewBackImg(null);
    transitionToDress(updated.length - 1, false);
    setShowManage(false);
  };

  const handleDeleteDress = (id: string) => {
    if (dresses.length <= 1) return;
    const updated = dresses.filter((d) => d.id !== id);
    saveDresses(updated);
    transitionToDress(0, true);
  };

  return (
    <div className="min-h-screen bg-white text-neutral-900 flex flex-col items-center justify-between p-3 select-none">
      {/* Top Studio Controls */}
      <div className="w-full max-w-md flex items-center justify-between gap-2 py-2 z-20">
        <button
          onClick={toggleReel}
          disabled={isRecording}
          className="flex-1 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 active:scale-95 transition text-white font-semibold text-xs py-2.5 px-3 rounded-full shadow-sm"
        >
          {isPlayingReel && !isRecording ? '⏸ Pause' : '▶ Auto Reel'}
        </button>

        <button
          onClick={isRecording ? stopRecording : startRecording}
          className={`flex-1 ${
            isRecording ? 'bg-red-600 animate-pulse' : 'bg-rose-600 hover:bg-rose-700'
          } active:scale-95 transition text-white font-semibold text-xs py-2.5 px-3 rounded-full shadow-sm`}
        >
          {isRecording
            ? `⏹ Saving ${recordProgress}%`
            : recordProgress === 100
            ? '✓ Saved!'
            : '🎥 Record Reel'}
        </button>

        <button
          onClick={() => setShowManage(true)}
          disabled={isRecording}
          className="bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 disabled:opacity-50 active:scale-95 transition text-neutral-900 font-semibold text-xs py-2.5 px-3.5 rounded-full"
        >
          ⚙ Manage
        </button>
      </div>

      {/* Interactive Single-Garment Runway Rail 9:16 Pure White Frame */}
      <div className="relative w-full max-w-md aspect-[9/16] bg-white rounded-3xl border border-neutral-200/80 shadow-sm overflow-hidden flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={1080}
          height={1920}
          onClick={() => {
            if (!isPlayingReel && !isRecording) {
              transitionToDress((activeIndex + 1) % dresses.length, false);
            }
          }}
          className="w-full h-full object-contain bg-white cursor-pointer"
        />

        {/* Interactive Controls Overlay */}
        {!isRecording && !isPlayingReel && (
          <div className="absolute bottom-12 inset-x-4 flex items-center justify-between gap-2 z-10">
            <button
              onClick={() => toggleSide()}
              className="bg-white/95 border border-neutral-300 shadow-xs px-3.5 py-1.5 rounded-full text-[11px] font-semibold text-neutral-800 active:scale-95"
            >
              ↻ Turn {viewSide === 'front' ? 'Back' : 'Front'}
            </button>

            <div className="flex items-center gap-1 bg-white/95 border border-neutral-200 px-2 py-1 rounded-full shadow-xs">
              {(dresses[activeIndex]?.sizes || ['S', 'M', 'L']).map((sz) => (
                <button
                  key={sz}
                  onClick={() => setSelectedSize(sz)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition ${
                    selectedSize === sz || dresses[activeIndex]?.sizes?.length === 1
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-600 hover:bg-neutral-100'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>

            <button
              onClick={() => transitionToDress((activeIndex + 1) % dresses.length, false)}
              className="bg-neutral-900 text-white shadow-xs px-3.5 py-1.5 rounded-full text-[11px] font-semibold active:scale-95"
            >
              Next →
            </button>
          </div>
        )}
      </div>

      {/* Manage Brand Logo & Collection Modal */}
      {showManage && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 max-h-[88vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base text-neutral-900">Brand & Collection Studio</h3>
              <button
                onClick={() => setShowManage(false)}
                className="text-neutral-500 hover:text-neutral-900 text-sm font-semibold px-2 py-1"
              >
                ✕ Close
              </button>
            </div>

            {/* Shop Logo & Brand Identity Section */}
            <div className="bg-amber-50/70 border border-amber-200/80 p-3.5 rounded-2xl mb-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-neutral-900">Shop Logo & Branding</p>
                {shopLogo && (
                  <button
                    onClick={() => saveBrandSettings(null, shopName, shopTagline)}
                    className="text-[11px] text-rose-600 font-semibold"
                  >
                    Use Default Crest
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-neutral-600 mb-1">
                  Upload Your Shop Logo (PNG/JPG)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="w-full text-[11px] text-neutral-600 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-[11px] file:font-semibold file:bg-amber-600 file:text-white"
                />
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Shop Name (e.g., NORAH)"
                  value={shopName}
                  onChange={(e) => saveBrandSettings(shopLogo, e.target.value, shopTagline)}
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Tagline (e.g., WESTERN COLLECTION)"
                  value={shopTagline}
                  onChange={(e) => saveBrandSettings(shopLogo, shopName, e.target.value)}
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-1.5 bg-white"
                />
              </div>
            </div>

            {/* Add New Outfit Form */}
            <form onSubmit={handleAddDress} className="space-y-3 bg-neutral-50 p-3.5 rounded-2xl mb-5">
              <p className="text-xs font-semibold text-neutral-800">
                Add New Outfit (Auto White-Background Removal + Ultra HD)
              </p>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-neutral-600 mb-1">
                    Front Photo *
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload(e, setNewFrontImg)}
                    required
                    className="w-full text-[11px] text-neutral-600 file:py-1 file:px-2.5 file:rounded-full file:border-0 file:text-[11px] file:font-semibold file:bg-neutral-900 file:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-neutral-600 mb-1">
                    Back Photo (Optional)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload(e, setNewBackImg)}
                    className="w-full text-[11px] text-neutral-600 file:py-1 file:px-2.5 file:rounded-full file:border-0 file:text-[11px] file:font-semibold file:bg-neutral-200 file:text-neutral-800"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Title (e.g., Overshirt)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
                />
                <input
                  type="text"
                  placeholder="Subtitle (e.g., in Bone)"
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
                />
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Price (e.g., ₹1,499)"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
                />
                <input
                  type="text"
                  placeholder="Sizes (XS, S, M, L or Free Size)"
                  value={newSizes}
                  onChange={(e) => setNewSizes(e.target.value)}
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
                />
              </div>

              <input
                type="text"
                placeholder="Short fabric/fit note..."
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="w-full text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
              />

              <button
                type="submit"
                className="w-full bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-xs py-2.5 rounded-xl transition"
              >
                + Add to Campaign
              </button>
            </form>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                Campaign Looks ({dresses.length})
              </p>
              {dresses.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between bg-white border border-neutral-100 p-2 rounded-xl"
                >
                  <div
                    onClick={() => {
                      transitionToDress(idx, false);
                      setShowManage(false);
                    }}
                    className="flex items-center gap-3 cursor-pointer flex-1"
                  >
                    <img
                      src={item.frontImageUrl}
                      alt={item.name}
                      className="w-10 h-10 object-contain rounded-lg bg-neutral-50"
                    />
                    <div>
                      <p className="text-xs font-semibold text-neutral-900">
                        {item.name}{' '}
                        <span className="italic font-normal text-neutral-500">{item.subtitle}</span>
                      </p>
                      <p className="text-[11px] text-neutral-500">{item.price}</p>
                    </div>
                  </div>
                  {dresses.length > 1 && (
                    <button
                      onClick={() => handleDeleteDress(item.id)}
                      className="text-xs text-red-500 hover:text-red-700 px-2.5 py-1 font-medium"
                    >
                      Remove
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
