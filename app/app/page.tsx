'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';

interface DressItem {
  id: string;
  name: string;
  price: string;
  tag: string;
  imageUrl: string;
}

const DEFAULT_DRESSES: DressItem[] = [
  {
    id: '1',
    name: 'Classic Blue Washed Tee',
    price: '₹899',
    tag: 'NEW ARRIVAL',
    imageUrl: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1200&q=100',
  },
  {
    id: '2',
    name: 'Oversized Ivory Linen Shirt',
    price: '₹1,299',
    tag: 'BESTSELLER',
    imageUrl: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=1200&q=100',
  },
  {
    id: '3',
    name: 'Urban Olive Cargo Top',
    price: '₹1,099',
    tag: 'LIMITED EDITION',
    imageUrl: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=1200&q=100',
  },
];

export default function NorahBoutiqueStudio() {
  const [dresses, setDresses] = useState<DressItem[]>(DEFAULT_DRESSES);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlayingReel, setIsPlayingReel] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [showManage, setShowManage] = useState(false);

  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newTag, setNewTag] = useState('NEW COLLECTION');
  const [newImage, setNewImage] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImagesRef = useRef<Record<string, HTMLImageElement>>({});

  // Physics & Animation State
  const animStateRef = useRef({
    index: 0,
    prevIndex: 0,
    posX: 0,
    velX: 0,
    prevPosX: -1200,
    swingAngle: 0,
    swingVel: 0,
    labelAlpha: 1,
    labelOffsetX: 0,
    lastTime: 0,
    elapsedInSlide: 0,
    mode: 'idle' as 'idle' | 'reel' | 'recording',
  });

  // Load saved inventory
  useEffect(() => {
    const saved = localStorage.getItem('norah_studio_dresses_v4');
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
  }, []);

  // Preload all dress images at full native resolution
  useEffect(() => {
    dresses.forEach((item) => {
      if (!loadedImagesRef.current[item.imageUrl]) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = item.imageUrl;
        img.onload = () => {
          loadedImagesRef.current[item.imageUrl] = img;
        };
      }
    });
  }, [dresses]);

  const saveDresses = (updated: DressItem[]) => {
    setDresses(updated);
    localStorage.setItem('norah_studio_dresses_v4', JSON.stringify(updated));
  };

  const triggerSlideTransition = useCallback(
    (nextIdx: number) => {
      const s = animStateRef.current;
      s.prevIndex = s.index;
      s.prevPosX = s.posX;
      s.index = nextIdx;
      s.posX = 950; // Enter cleanly from right
      s.velX = 0;
      s.swingAngle = -0.22;
      s.swingVel = 0;
      s.labelAlpha = 0;
      s.labelOffsetX = -60;
      s.elapsedInSlide = 0;
      setCurrentIndex(nextIdx);
    },
    []
  );

  // Draw realistic wooden/chrome hanger
  const drawHanger = (ctx: CanvasRenderingContext2D, centerX: number, topY: number) => {
    ctx.save();
    ctx.translate(centerX, topY);

    // Chrome Hook
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -58, 26, Math.PI * 0.85, Math.PI * 2.25);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -32);
    ctx.lineTo(0, -8);
    ctx.stroke();

    // Wooden Shoulders
    const woodGrad = ctx.createLinearGradient(-190, 0, 190, 0);
    woodGrad.addColorStop(0, '#d6bc9c');
    woodGrad.addColorStop(0.5, '#ebd6bc');
    woodGrad.addColorStop(1, '#cfa97e');

    ctx.fillStyle = woodGrad;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(110, 4, 210, 56);
    ctx.quadraticCurveTo(216, 68, 200, 74);
    ctx.lineTo(0, 12);
    ctx.lineTo(-200, 74);
    ctx.quadraticCurveTo(-216, 68, -210, 56);
    ctx.quadraticCurveTo(-110, 4, 0, -14);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  };

  // Draw a single hanging garment with physics
  const drawGarment = (
    ctx: CanvasRenderingContext2D,
    item: DressItem,
    x: number,
    y: number,
    angle: number
  ) => {
    const img = loadedImagesRef.current[item.imageUrl];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Draw Hanger at pivot
    drawHanger(ctx, 0, 0);

    if (img && img.complete && img.naturalWidth > 0) {
      const maxW = 740;
      const maxH = 980;
      const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
      const drawW = img.naturalWidth * ratio;
      const drawH = img.naturalHeight * ratio;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Subtle studio drop shadow for depth on pure white
      ctx.shadowColor = 'rgba(0, 0, 0, 0.08)';
      ctx.shadowBlur = 36;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 22;

      ctx.drawImage(img, -drawW / 2, 48, drawW, drawH);
    }

    ctx.restore();
  };

  // Main 1080x1920 60FPS Studio Render Loop
  useEffect(() => {
    let animationFrameId: number;

    const render = (time: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = animStateRef.current;
      if (!s.lastTime) s.lastTime = time;
      const dt = Math.min((time - s.lastTime) / 1000, 0.05);
      s.lastTime = time;
      s.elapsedInSlide += dt;

      const W = 1080;
      const H = 1920;

      // 1. Pure White Studio Background (No yellow tint, no bottom podium)
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      // 2. Spring-Damper Physics for crisp arrival & settle
      const stiffness = 135;
      const damping = 16.5;
      const forceX = (0 - s.posX) * stiffness;
      s.velX = (s.velX + forceX * dt) * Math.exp(-damping * dt);
      s.posX += s.velX * dt;

      // Outgoing garment slide out
      if (s.prevPosX > -1200) {
        s.prevPosX -= 2200 * dt;
      }

      // Natural Pendulum Swing Physics
      const idleSway = Math.sin(time / 650) * 0.014;
      const targetSwing = -s.velX * 0.00018 + idleSway;
      const swingForce = (targetSwing - s.swingAngle) * 75;
      s.swingVel = (s.swingVel + swingForce * dt) * Math.exp(-8.5 * dt);
      s.swingAngle += s.swingVel * dt;

      // Side Label Entrance Animation (once garment nears center)
      if (Math.abs(s.posX) < 260) {
        s.labelAlpha = Math.min(1, s.labelAlpha + dt * 3.5);
        s.labelOffsetX += (0 - s.labelOffsetX) * Math.min(1, dt * 10);
      }

      // Auto-advance during Reel or Recording
      const slideDuration = 2.6;
      if ((s.mode === 'reel' || s.mode === 'recording') && s.elapsedInSlide >= slideDuration) {
        const nextIdx = (s.index + 1) % dresses.length;
        if (s.mode === 'recording' && nextIdx === 0) {
          // Stop recording cleanly after all dresses finish
          s.mode = 'idle';
          setIsRecording(false);
          setIsPlayingReel(false);
          window.dispatchEvent(new Event('norah-stop-recording'));
        } else {
          triggerSlideTransition(nextIdx);
        }
      }

      if (s.mode === 'recording') {
        const totalDuration = dresses.length * slideDuration;
        const currentTotal = s.index * slideDuration + s.elapsedInSlide;
        setRecordProgress(Math.min(99, Math.round((currentTotal / totalDuration) * 100)));
      }

      // 3. Draw Outgoing & Active Garments Centered
      const pivotY = 420 + Math.sin(time / 600) * 6;
      if (s.prevPosX > -1150 && dresses[s.prevIndex]) {
        drawGarment(ctx, dresses[s.prevIndex], W / 2 + s.prevPosX, pivotY, 0.14);
      }

      const activeItem = dresses[s.index] || dresses[0];
      if (activeItem) {
        drawGarment(ctx, activeItem, W / 2 + s.posX, pivotY, s.swingAngle);
      }

      // 4. Top Brand Header (Crisp & Centered)
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 270, 88, 540, 128, 34);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#111827';
      ctx.font = '600 44px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('✨ NORAH ✨', W / 2, 148);

      ctx.fillStyle = '#B45309';
      ctx.font = '600 20px sans-serif';
      ctx.fillText('W E S T E R N   C O L L E C T I O N', W / 2, 188);
      ctx.restore();

      // 5. Professional Side Animated Dress Info Card (Never blocks the dress)
      if (activeItem) {
        ctx.save();
        ctx.globalAlpha = s.labelAlpha;
        const cardX = 56 + s.labelOffsetX;
        const cardY = 1460;
        const cardW = 470;
        const cardH = 195;

        // Card Background with soft shadow
        ctx.shadowColor = 'rgba(0, 0, 0, 0.07)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 10;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, 24);
        ctx.fill();

        // Left Gold Accent Bar
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, 12, cardH, [24, 0, 0, 24]);
        ctx.fill();

        // Tag Pill
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.roundRect(cardX + 34, cardY + 24, 210, 34, 17);
        ctx.fill();

        ctx.fillStyle = '#B45309';
        ctx.font = 'bold 17px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(activeItem.tag.toUpperCase(), cardX + 50, cardY + 47);

        // Dress Name
        ctx.fillStyle = '#111827';
        ctx.font = '600 28px sans-serif';
        const displayName =
          activeItem.name.length > 24 ? activeItem.name.slice(0, 24) + '...' : activeItem.name;
        ctx.fillText(displayName, cardX + 34, cardY + 104);

        // Dress Price
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 38px sans-serif';
        ctx.fillText(activeItem.price, cardX + 34, cardY + 158);
        ctx.restore();
      }

      // 6. Bottom Watermark
      ctx.save();
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '600 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('@NORAHWESTERNCOLLECTION', W / 2, 1845);
      ctx.restore();

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [dresses, triggerSlideTransition]);

  // Lag-Free 60FPS Video Recorder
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
      videoBitsPerSecond: 10000000, // 10 Mbps Ultra Crisp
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
      a.download = `NORAH_REEL_${Date.now()}.${mimeType.includes('mp4') ? 'mp4' : 'webm'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setTimeout(() => setRecordProgress(0), 1200);
    };

    const handleStopEvent = () => {
      if (recorder.state !== 'inactive') recorder.stop();
      window.removeEventListener('norah-stop-recording', handleStopEvent);
    };
    window.addEventListener('norah-stop-recording', handleStopEvent);

    // Start cleanly from first dress
    const s = animStateRef.current;
    s.index = 0;
    s.prevPosX = -1200;
    s.posX = 950;
    s.velX = 0;
    s.swingAngle = -0.22;
    s.labelAlpha = 0;
    s.labelOffsetX = -60;
    s.elapsedInSlide = 0;
    s.mode = 'recording';
    setCurrentIndex(0);

    recorder.start(100);
    setIsRecording(true);
    setIsPlayingReel(true);
  };

  const stopRecording = () => {
    animStateRef.current.mode = 'idle';
    setIsRecording(false);
    setIsPlayingReel(false);
    window.dispatchEvent(new Event('norah-stop-recording'));
  };

  const toggleReel = () => {
    const s = animStateRef.current;
    if (isPlayingReel) {
      s.mode = 'idle';
      setIsPlayingReel(false);
    } else {
      triggerSlideTransition(0);
      s.mode = 'reel';
      setIsPlayingReel(true);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddDress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newImage) return;
    const item: DressItem = {
      id: Date.now().toString(),
      name: newName,
      price: newPrice || '₹999',
      tag: newTag || 'NEW IN',
      imageUrl: newImage,
    };
    const updated = [...dresses, item];
    saveDresses(updated);
    setNewName('');
    setNewPrice('');
    setNewImage(null);
    triggerSlideTransition(updated.length - 1);
    setShowManage(false);
  };

  const handleDeleteDress = (id: string) => {
    if (dresses.length <= 1) return;
    const updated = dresses.filter((d) => d.id !== id);
    saveDresses(updated);
    triggerSlideTransition(0);
  };

  return (
    <div className="min-h-screen bg-white text-neutral-900 flex flex-col items-center justify-between p-3 select-none">
      {/* Top Controls Bar */}
      <div className="w-full max-w-md flex items-center justify-between gap-2 py-2 z-20">
        <button
          onClick={toggleReel}
          disabled={isRecording}
          className="flex-1 bg-amber-400 hover:bg-amber-500 disabled:opacity-50 active:scale-95 transition text-neutral-950 font-semibold text-xs py-2.5 px-3 rounded-full shadow-sm flex items-center justify-center gap-1.5"
        >
          <span>{isPlayingReel && !isRecording ? '⏸ Pause' : '▶ Start Reel'}</span>
        </button>

        <button
          onClick={isRecording ? stopRecording : startRecording}
          className={`flex-1 ${
            isRecording ? 'bg-red-600 animate-pulse' : 'bg-rose-600 hover:bg-rose-700'
          } active:scale-95 transition text-white font-semibold text-xs py-2.5 px-3 rounded-full shadow-sm flex items-center justify-center gap-1.5`}
        >
          <span>
            {isRecording
              ? `⏹ Saving ${recordProgress}%`
              : recordProgress === 100
              ? '✓ Saved!'
              : '🎥 Record Reel'}
          </span>
        </button>

        <button
          onClick={() => setShowManage(true)}
          disabled={isRecording}
          className="bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 active:scale-95 transition text-white font-medium text-xs py-2.5 px-4 rounded-full shadow-sm"
        >
          ⚙ Manage
        </button>
      </div>

      {/* Main 9:16 Pure White Full-HD Studio Canvas */}
      <div
        onClick={() => {
          if (!isPlayingReel && !isRecording) {
            triggerSlideTransition((currentIndex + 1) % dresses.length);
          }
        }}
        className="relative w-full max-w-md aspect-[9/16] bg-white rounded-3xl border border-neutral-100 shadow-sm overflow-hidden flex items-center justify-center cursor-pointer"
      >
        <canvas
          ref={canvasRef}
          width={1080}
          height={1920}
          className="w-full h-full object-contain bg-white"
        />

        {!isPlayingReel && !isRecording && (
          <div className="absolute bottom-14 bg-neutral-50/90 border border-neutral-200 px-4 py-1.5 rounded-full text-[11px] text-neutral-600 pointer-events-none">
            Tap dress for next • Press Record Reel
          </div>
        )}
      </div>

      {/* Inventory Management Modal */}
      {showManage && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 max-h-[85vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base text-neutral-900">Manage Collection</h3>
              <button
                onClick={() => setShowManage(false)}
                className="text-neutral-500 hover:text-neutral-900 text-sm font-semibold px-2 py-1"
              >
                ✕ Close
              </button>
            </div>

            <form onSubmit={handleAddDress} className="space-y-3 bg-neutral-50 p-3.5 rounded-2xl mb-5">
              <p className="text-xs font-semibold text-neutral-700">
                Add High-Quality Dress (PNG Transparent Best)
              </p>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                required
                className="w-full text-xs text-neutral-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-neutral-900 file:text-white"
              />
              <input
                type="text"
                placeholder="Dress Name (e.g., Denim Jacket)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                className="w-full text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Price (e.g., ₹1,199)"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
                />
                <input
                  type="text"
                  placeholder="Badge (e.g., NEW)"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-amber-500 hover:bg-amber-600 text-neutral-950 font-semibold text-xs py-2.5 rounded-xl transition"
              >
                + Add to Studio
              </button>
            </form>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                Current Items ({dresses.length})
              </p>
              {dresses.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between bg-white border border-neutral-100 p-2 rounded-xl"
                >
                  <div
                    onClick={() => {
                      triggerSlideTransition(idx);
                      setShowManage(false);
                    }}
                    className="flex items-center gap-3 cursor-pointer flex-1"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-10 h-10 object-contain rounded-lg bg-neutral-50"
                    />
                    <div>
                      <p className="text-xs font-semibold text-neutral-900">{item.name}</p>
                      <p className="text-[11px] text-neutral-500">{item.price}</p>
                    </div>
                  </div>
                  {dresses.length > 1 && (
                    <button
                      onClick={() => handleDeleteDress(item.id)}
                      className="text-xs text-red-500 hover:text-red-700 px-2.5 py-1 font-medium"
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
