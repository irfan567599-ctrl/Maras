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
    frontImageUrl: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=1400&q=100',
  },
  {
    id: '2',
    name: 'Camp Shirt',
    subtitle: 'in Stone',
    price: '₹1,299',
    sizes: ['S', 'M', 'L', 'XL'],
    description: 'Breathable washed linen-blend shirt crafted for effortless everyday wear.',
    frontImageUrl: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=1400&q=100',
  },
  {
    id: '3',
    name: 'Essential Tee',
    subtitle: 'in Indigo',
    price: '₹899',
    sizes: ['XS', 'S', 'M', 'L'],
    description: 'Heavyweight combed cotton tee with structured collar and relaxed fit.',
    frontImageUrl: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1400&q=100',
  },
];

export default function NorahLuxuryRackStudio() {
  const [dresses, setDresses] = useState<DressItem[]>(DEFAULT_DRESSES);
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewSide, setViewSide] = useState<'front' | 'back'>('front');
  const [selectedSize, setSelectedSize] = useState<string>('M');
  const [isPlayingReel, setIsPlayingReel] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [showManage, setShowManage] = useState(false);

  // Add Dress Form States
  const [newName, setNewName] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newSizes, setNewSizes] = useState('XS, S, M, L, XL');
  const [newFrontImg, setNewFrontImg] = useState<string | null>(null);
  const [newBackImg, setNewBackImg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImagesRef = useRef<Record<string, HTMLImageElement>>({});

  // Luxury Cinematography & Physics State Ref
  const animRef = useRef({
    activeIdx: 0,
    hangers: DEFAULT_DRESSES.map((_, i) => ({
      x: i === 0 ? -155 : 110 + i * 64,
      vx: 0,
      y: 390,
      vy: 0,
      scale: i === 0 ? 1.08 : 0.86,
      angle: 0,
      vAngle: 0,
      flipScaleX: 1,
    })),
    rackOpacity: 1,
    side: 'front' as 'front' | 'back',
    targetFlip: 1,
    textAlpha: 1,
    textSlideY: 0,
    // Luxury Intro & Finale overlays
    introAlpha: 0,
    outroAlpha: 0,
    cameraZoom: 1,
    mode: 'idle' as 'idle' | 'reel' | 'recording',
    reelPhase: 'rack-browse' as
      | 'brand-intro'
      | 'rack-browse'
      | 'lift-focus'
      | 'turn-back'
      | 'turn-front'
      | 'brand-outro',
    phaseTimer: 0,
    totalElapsed: 0,
    lastTime: 0,
  });

  // Load saved inventory
  useEffect(() => {
    const saved = localStorage.getItem('norah_luxury_rack_v2');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setDresses(parsed);
          animRef.current.hangers = parsed.map((_, i) => ({
            x: i === 0 ? -155 : 110 + i * 64,
            vx: 0,
            y: 390,
            vy: 0,
            scale: i === 0 ? 1.08 : 0.86,
            angle: 0,
            vAngle: 0,
            flipScaleX: 1,
          }));
        }
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  useEffect(() => {
    const s = animRef.current;
    if (s.hangers.length !== dresses.length) {
      s.hangers = dresses.map((_, i) => ({
        x: i === s.activeIdx ? -155 : 110 + i * 64,
        vx: 0,
        y: 390,
        vy: 0,
        scale: i === s.activeIdx ? 1.08 : 0.86,
        angle: 0,
        vAngle: 0,
        flipScaleX: 1,
      }));
    }
  }, [dresses]);

  // Preload ultra-high-res images
  useEffect(() => {
    dresses.forEach((item) => {
      [item.frontImageUrl, item.backImageUrl].forEach((url) => {
        if (url && !loadedImagesRef.current[url]) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = url;
          img.onload = () => {
            loadedImagesRef.current[url] = img;
          };
        }
      });
    });
  }, [dresses]);

  const saveDresses = (updated: DressItem[]) => {
    setDresses(updated);
    localStorage.setItem('norah_luxury_rack_v2', JSON.stringify(updated));
  };

  const selectDress = useCallback((idx: number) => {
    const s = animRef.current;
    const prevIdx = s.activeIdx;
    s.activeIdx = idx;
    s.side = 'front';
    s.targetFlip = 1;
    s.textAlpha = 0;
    s.textSlideY = 26;
    s.reelPhase = 'rack-browse';
    s.phaseTimer = 0;

    // Realistic clink & sway impulse on hangers
    s.hangers.forEach((h, i) => {
      if (i === idx) {
        h.vAngle = idx >= prevIdx ? -1.35 : 1.35;
      } else {
        h.vAngle = (Math.random() - 0.5) * 0.7;
      }
    });

    setActiveIndex(idx);
    setViewSide('front');
  }, []);

  const toggleSide = useCallback((targetSide?: 'front' | 'back') => {
    const s = animRef.current;
    const nextSide = targetSide || (s.side === 'front' ? 'back' : 'front');
    s.side = nextSide;
    s.targetFlip = nextSide === 'front' ? 1 : -1;
    if (s.hangers[s.activeIdx]) {
      s.hangers[s.activeIdx].vAngle += 0.6;
    }
    setViewSide(nextSide);
  }, []);

  // Draw Architectural Luxury Boutique Clothing Rack
  const drawClothingRack = (
    ctx: CanvasRenderingContext2D,
    centerX: number,
    barY: number,
    opacity: number
  ) => {
    if (opacity <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = opacity;

    const rackHalfW = 420;
    const legBottomY = barY + 710;

    // Soft architectural floor shadow
    const shadowGrad = ctx.createRadialGradient(
      centerX,
      legBottomY + 10,
      20,
      centerX,
      legBottomY + 10,
      rackHalfW + 40
    );
    shadowGrad.addColorStop(0, 'rgba(0,0,0,0.06)');
    shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(centerX - rackHalfW - 40, legBottomY - 10, (rackHalfW + 40) * 2, 40);

    // Matte Obsidian & Brushed Brass Details
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Left A-Frame
    ctx.beginPath();
    ctx.moveTo(centerX - rackHalfW + 24, barY);
    ctx.lineTo(centerX - rackHalfW - 12, legBottomY);
    ctx.moveTo(centerX - rackHalfW + 24, barY);
    ctx.lineTo(centerX - rackHalfW + 58, legBottomY);
    ctx.stroke();

    // Right A-Frame
    ctx.beginPath();
    ctx.moveTo(centerX + rackHalfW - 24, barY);
    ctx.lineTo(centerX + rackHalfW - 58, legBottomY);
    ctx.moveTo(centerX + rackHalfW - 24, barY);
    ctx.lineTo(centerX + rackHalfW + 12, legBottomY);
    ctx.stroke();

    // Horizontal Rail Bar
    const barGrad = ctx.createLinearGradient(0, barY - 6, 0, barY + 6);
    barGrad.addColorStop(0, '#71717a');
    barGrad.addColorStop(0.45, '#18181b');
    barGrad.addColorStop(1, '#52525b');
    ctx.strokeStyle = barGrad;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(centerX - rackHalfW - 24, barY);
    ctx.lineTo(centerX + rackHalfW + 24, barY);
    ctx.stroke();

    // Luxury Brass End Caps
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.arc(centerX - rackHalfW - 24, barY, 7, 0, Math.PI * 2);
    ctx.arc(centerX + rackHalfW + 24, barY, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  // Draw High-Res Garment on Boutique Hanger
  const drawHangerAndGarment = (
    ctx: CanvasRenderingContext2D,
    item: DressItem,
    x: number,
    y: number,
    scale: number,
    angle: number,
    flipScaleX: number,
    isFocused: boolean
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale * flipScaleX, scale);

    // Brushed Chrome Hook
    ctx.strokeStyle = '#71717a';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -24, 16, Math.PI * 0.85, Math.PI * 2.25);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(0, 10);
    ctx.stroke();

    // Luxury Walnut / Matte Black Hanger Shoulders
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(75, 18, 138, 52);
    ctx.quadraticCurveTo(142, 60, 132, 64);
    ctx.lineTo(0, 22);
    ctx.lineTo(-132, 64);
    ctx.quadraticCurveTo(-142, 60, -138, 52);
    ctx.quadraticCurveTo(-75, 18, 0, 6);
    ctx.closePath();
    ctx.fill();

    // Front or Back Image
    const useBack = flipScaleX < 0;
    const imgUrl = useBack && item.backImageUrl ? item.backImageUrl : item.frontImageUrl;
    const img = loadedImagesRef.current[imgUrl];

    if (img && img.complete && img.naturalWidth > 0) {
      const maxW = 480;
      const maxH = 640;
      const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
      const drawW = img.naturalWidth * ratio;
      const drawH = img.naturalHeight * ratio;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Studio ambient occlusion shadow
      ctx.shadowColor = isFocused ? 'rgba(0,0,0,0.13)' : 'rgba(0,0,0,0.05)';
      ctx.shadowBlur = isFocused ? 32 : 14;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 18;

      if (useBack && !item.backImageUrl) {
        ctx.filter = 'brightness(0.95) contrast(1.03)';
      }

      ctx.drawImage(img, -drawW / 2, 42, drawW, drawH);
      ctx.filter = 'none';
    }

    ctx.restore();
  };

  // Master 1080x1920 60FPS Luxury Fashion Film Render Loop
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

      // 2. Luxury Fashion Film Sequencer
      const introDur = 1.1;
      const perDressDur = 3.9;
      const outroDur = 1.4;

      if (s.mode === 'reel' || s.mode === 'recording') {
        s.phaseTimer += dt;
        s.totalElapsed += dt;

        if (s.reelPhase === 'brand-intro') {
          s.introAlpha = Math.min(1, s.phaseTimer * 2.5);
          s.cameraZoom = 1.03 - Math.min(0.03, (s.phaseTimer / introDur) * 0.03);
          if (s.phaseTimer >= introDur) {
            s.introAlpha = 0;
            selectDress(0);
          }
        } else if (s.reelPhase === 'brand-outro') {
          s.outroAlpha = Math.min(1, s.phaseTimer * 2.2);
          if (s.phaseTimer >= outroDur) {
            const wasRec = s.mode === 'recording';
            s.mode = 'idle';
            s.reelPhase = 'rack-browse';
            s.outroAlpha = 0;
            s.cameraZoom = 1;
            setIsRecording(false);
            setIsPlayingReel(false);
            if (wasRec) {
              window.dispatchEvent(new Event('norah-luxury-stop-rec'));
            }
          }
        } else {
          // Garment Showcase Choreography
          if (s.phaseTimer < 1.25) {
            s.reelPhase = 'rack-browse';
            s.cameraZoom += (1.0 - s.cameraZoom) * Math.min(1, dt * 4);
          } else if (s.phaseTimer < 2.35) {
            if (s.reelPhase !== 'lift-focus') {
              s.reelPhase = 'lift-focus';
              if (s.hangers[s.activeIdx]) s.hangers[s.activeIdx].vAngle = -0.45;
            }
            s.cameraZoom += (1.035 - s.cameraZoom) * Math.min(1, dt * 3);
          } else if (s.phaseTimer < 3.3) {
            if (s.reelPhase !== 'turn-back') {
              s.reelPhase = 'turn-back';
              s.side = 'back';
              s.targetFlip = -1;
              setViewSide('back');
            }
          } else if (s.phaseTimer < perDressDur) {
            if (s.reelPhase !== 'turn-front') {
              s.reelPhase = 'turn-front';
              s.side = 'front';
              s.targetFlip = 1;
              setViewSide('front');
            }
          } else {
            const nextIdx = s.activeIdx + 1;
            if (nextIdx >= dresses.length) {
              s.reelPhase = 'brand-outro';
              s.phaseTimer = 0;
              s.outroAlpha = 0;
            } else {
              selectDress(nextIdx);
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

      // Apply subtle cinema camera zoom
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(s.cameraZoom, s.cameraZoom);
      ctx.translate(-W / 2, -H / 2);

      // 3. Rack & Hanger Spring-Damper Physics
      const isLifted =
        s.reelPhase === 'lift-focus' ||
        s.reelPhase === 'turn-back' ||
        s.reelPhase === 'turn-front';
      const targetRackOpacity = isLifted ? 0.12 : 1;
      s.rackOpacity += (targetRackOpacity - s.rackOpacity) * Math.min(1, dt * 6);

      const rackCenterX = W / 2;
      const rackBarY = 390;

      drawClothingRack(ctx, rackCenterX, rackBarY, s.rackOpacity);

      const renderOrder = dresses
        .map((item, idx) => ({ item, idx }))
        .sort((a, b) => (a.idx === s.activeIdx ? 1 : b.idx === s.activeIdx ? -1 : b.idx - a.idx));

      renderOrder.forEach(({ item, idx }) => {
        const h = s.hangers[idx];
        if (!h) return;

        const isFocused = idx === s.activeIdx;
        let targetX = 0;
        let targetY = rackBarY;
        let targetScale = 0.85;

        if (isFocused) {
          if (isLifted) {
            targetX = W / 2 - 155;
            targetY = 350;
            targetScale = 1.25;
          } else {
            targetX = W / 2 - 175;
            targetY = rackBarY;
            targetScale = 1.08;
          }
        } else {
          const offsetRank =
            idx > s.activeIdx ? idx - s.activeIdx : dresses.length - s.activeIdx + idx;
          targetX = W / 2 + 85 + offsetRank * 58;
          targetY = rackBarY;
          targetScale = 0.85;
        }

        const k = 125;
        const damp = 15.5;
        const ax = (targetX - h.x) * k;
        h.vx = (h.vx + ax * dt) * Math.exp(-damp * dt);
        h.x += h.vx * dt;

        const ay = (targetY - h.y) * k;
        h.vy = (h.vy + ay * dt) * Math.exp(-damp * dt);
        h.y += h.vy * dt;

        h.scale += (targetScale - h.scale) * Math.min(1, dt * 8);

        const swayForce =
          (-h.vx * 0.00035 + Math.sin(time / 700 + idx) * 0.011 - h.angle) * 65;
        h.vAngle = (h.vAngle + swayForce * dt) * Math.exp(-7.5 * dt);
        h.angle += h.vAngle * dt;

        const desiredFlip = isFocused ? s.targetFlip : 1;
        h.flipScaleX += (desiredFlip - h.flipScaleX) * Math.min(1, dt * 9.5);

        ctx.save();
        if (!isFocused) ctx.globalAlpha = s.rackOpacity;
        drawHangerAndGarment(
          ctx,
          item,
          h.x,
          h.y,
          h.scale,
          h.angle,
          h.flipScaleX,
          isFocused
        );
        ctx.restore();
      });

      // 4. Editorial Brand Header & Side Layout
      s.textAlpha = Math.min(1, s.textAlpha + dt * 3.2);
      s.textSlideY += (0 - s.textSlideY) * Math.min(1, dt * 9);

      const activeItem = dresses[s.activeIdx] || dresses[0];

      // Top Luxury Editorial Masthead
      ctx.save();
      ctx.fillStyle = '#111827';
      ctx.font = '600 36px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('N O R A H', W / 2, 108);

      ctx.fillStyle = '#71717a';
      ctx.font = '500 16px sans-serif';
      ctx.fillText('W E S T E R N   C O L L E C T I O N', W / 2, 140);

      // Look Counter (e.g. LOOK 01 / 03)
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '600 15px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(
        `LOOK 0${s.activeIdx + 1} / 0${dresses.length}`,
        W - 72,
        136
      );

      ctx.strokeStyle = '#f4f4f5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(72, 172);
      ctx.lineTo(W - 72, 172);
      ctx.stroke();
      ctx.restore();

      // Right-Side Luxury Editorial Typography
      if (activeItem) {
        ctx.save();
        ctx.globalAlpha = s.textAlpha;
        const rightColX = 635;
        const baseTextY = 530 + s.textSlideY;

        ctx.fillStyle = '#18181b';
        ctx.font = '600 54px Georgia, serif';
        ctx.textAlign = 'left';
        ctx.fillText(activeItem.name, rightColX, baseTextY);

        ctx.fillStyle = '#3f3f46';
        ctx.font = 'italic 44px Georgia, serif';
        ctx.fillText(activeItem.subtitle || 'Collection', rightColX, baseTextY + 54);

        ctx.fillStyle = '#18181b';
        ctx.font = '600 30px sans-serif';
        ctx.fillText(activeItem.price, rightColX, baseTextY + 114);

        ctx.strokeStyle = '#e4e4e7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rightColX, baseTextY + 142);
        ctx.lineTo(W - 65, baseTextY + 142);
        ctx.stroke();

        ctx.fillStyle = '#52525b';
        ctx.font = '400 22px sans-serif';
        const words = (activeItem.description || '').split(' ');
        let line = '';
        let lineY = baseTextY + 182;
        words.forEach((word) => {
          const testLine = line + word + ' ';
          if (ctx.measureText(testLine).width > 375) {
            ctx.fillText(line, rightColX, lineY);
            line = word + ' ';
            lineY += 32;
          } else {
            line = testLine;
          }
        });
        ctx.fillText(line, rightColX, lineY);

        // Size Pills Row
        const sizeY = lineY + 48;
        ctx.fillStyle = '#71717a';
        ctx.font = '600 17px sans-serif';
        ctx.fillText('AVAILABLE SIZES', rightColX, sizeY);

        const sizes = activeItem.sizes || ['S', 'M', 'L', 'XL'];
        sizes.forEach((sz, idx) => {
          const boxX = rightColX + idx * 68;
          const boxY = sizeY + 18;
          const isSel = sz === selectedSize;

          ctx.fillStyle = isSel ? '#18181b' : '#fafafa';
          ctx.strokeStyle = isSel ? '#18181b' : '#d4d4d8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, 56, 46, 10);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isSel ? '#ffffff' : '#27272a';
          ctx.font = '600 19px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(sz, boxX + 28, boxY + 30);
          ctx.textAlign = 'left';
        });

        // Front / Back Pill Indicator
        const pillX = 235;
        const pillY = 1235;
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
      ctx.fillText('@NORAHWESTERNCOLLECTION', W / 2, 1845);
      ctx.restore();

      ctx.restore(); // End camera zoom transform

      // 5. Luxury Brand Title Card Intro Overlay
      if (s.introAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = s.introAlpha;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = '#111827';
        ctx.font = '600 68px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('N O R A H', W / 2, H / 2 - 20);

        ctx.fillStyle = '#71717a';
        ctx.font = '500 22px sans-serif';
        ctx.fillText('W E S T E R N   C O L L E C T I O N', W / 2, H / 2 + 34);

        ctx.strokeStyle = '#d4d4d8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(W / 2 - 90, H / 2 + 74);
        ctx.lineTo(W / 2 + 90, H / 2 + 74);
        ctx.stroke();

        ctx.fillStyle = '#a1a1aa';
        ctx.font = 'italic 26px Georgia, serif';
        ctx.fillText('Curated Lookbook', W / 2, H / 2 + 122);
        ctx.restore();
      }

      // 6. Luxury Brand Finale Outro Card Overlay
      if (s.outroAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = s.outroAlpha;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = '#111827';
        ctx.font = '600 64px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('N O R A H', W / 2, H / 2 - 40);

        ctx.fillStyle = '#52525b';
        ctx.font = '500 22px sans-serif';
        ctx.fillText('W E S T E R N   C O L L E C T I O N', W / 2, H / 2 + 12);

        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(W / 2 - 230, H / 2 + 65, 460, 68, 34);
        ctx.stroke();

        ctx.fillStyle = '#18181b';
        ctx.font = '600 22px sans-serif';
        ctx.fillText('SHOP THE COLLECTION', W / 2, H / 2 + 107);

        ctx.fillStyle = '#71717a';
        ctx.font = '500 20px sans-serif';
        ctx.fillText('@NORAHWESTERNCOLLECTION', W / 2, H / 2 + 195);
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [dresses, selectedSize, selectDress]);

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
      videoBitsPerSecond: 12000000, // 12 Mbps Studio Master Quality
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
      a.download = `NORAH_LUXURY_REEL_${Date.now()}.${mimeType.includes('mp4') ? 'mp4' : 'webm'}`;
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
    animRef.current.reelPhase = 'rack-browse';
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
      s.reelPhase = 'rack-browse';
      s.introAlpha = 0;
      s.outroAlpha = 0;
      setIsPlayingReel(false);
    } else {
      s.activeIdx = 0;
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
    selectDress(updated.length - 1);
    setShowManage(false);
  };

  const handleDeleteDress = (id: string) => {
    if (dresses.length <= 1) return;
    const updated = dresses.filter((d) => d.id !== id);
    saveDresses(updated);
    selectDress(0);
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

      {/* Interactive Clothing Rack 9:16 Pure White Frame */}
      <div className="relative w-full max-w-md aspect-[9/16] bg-white rounded-3xl border border-neutral-200/80 shadow-sm overflow-hidden flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={1080}
          height={1920}
          onClick={() => {
            if (!isPlayingReel && !isRecording) {
              selectDress((activeIndex + 1) % dresses.length);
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
                    selectedSize === sz
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-600 hover:bg-neutral-100'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>

            <button
              onClick={() => selectDress((activeIndex + 1) % dresses.length)}
              className="bg-neutral-900 text-white shadow-xs px-3.5 py-1.5 rounded-full text-[11px] font-semibold active:scale-95"
            >
              Next →
            </button>
          </div>
        )}
      </div>

      {/* Manage Rack Inventory Modal */}
      {showManage && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 max-h-[88vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base text-neutral-900">Clothing Rack Inventory</h3>
              <button
                onClick={() => setShowManage(false)}
                className="text-neutral-500 hover:text-neutral-900 text-sm font-semibold px-2 py-1"
              >
                ✕ Close
              </button>
            </div>

            <form onSubmit={handleAddDress} className="space-y-3 bg-neutral-50 p-3.5 rounded-2xl mb-5">
              <p className="text-xs font-semibold text-neutral-800">
                Add New Outfit to Rack (Transparent PNG Recommended)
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
                  placeholder="Sizes (XS, S, M, L)"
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
                + Hang on Rack
              </button>
            </form>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                On the Rack ({dresses.length})
              </p>
              {dresses.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between bg-white border border-neutral-100 p-2 rounded-xl"
                >
                  <div
                    onClick={() => {
                      selectDress(idx);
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
