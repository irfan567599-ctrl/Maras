'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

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
    imageUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="800" height="900" viewBox="0 0 800 900"><path d="M240 120 Q400 185 560 120 L730 260 L635 370 L565 310 L565 790 L235 790 L235 310 L165 370 L70 260 Z" fill="%235b79b8"/></svg>',
  },
  {
    id: '2',
    name: 'Oversized Ivory Linen Shirt',
    price: '₹1,299',
    tag: 'BESTSELLER',
    imageUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="800" height="900" viewBox="0 0 800 900"><path d="M240 120 Q400 185 560 120 L730 260 L635 370 L565 310 L565 790 L235 790 L235 310 L165 370 L70 260 Z" fill="%23d8cbb8"/></svg>',
  },
  {
    id: '3',
    name: 'Urban Olive Cargo Top',
    price: '₹1,099',
    tag: 'LIMITED EDITION',
    imageUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="800" height="900" viewBox="0 0 800 900"><path d="M240 120 Q400 185 560 120 L730 260 L635 370 L565 310 L565 790 L235 790 L235 310 L165 370 L70 260 Z" fill="%23556b4e"/></svg>',
  },
];

function GarmentModel({
  item,
  transitionState,
  onTap,
}: {
  item: DressItem;
  transitionState: 'entering' | 'active' | 'exiting';
  onTap: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const clothRef = useRef<THREE.Mesh>(null);
  const { gl } = useThree();

  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [aspect, setAspect] = useState<number>(0.85);

  useEffect(() => {
    let isMounted = true;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(item.imageUrl, (tex) => {
      if (!isMounted) return;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = gl.capabilities.getMaxAnisotropy();
      tex.generateMipmaps = true;
      tex.needsUpdate = true;

      if (tex.image && tex.image.width && tex.image.height) {
        setAspect(tex.image.width / tex.image.height);
      }
      setTexture(tex);
    });
    return () => {
      isMounted = false;
    };
  }, [item.imageUrl, gl]);

  const posX = useRef(transitionState === 'entering' ? 4.5 : 0);
  const velX = useRef(0);
  const swingAngle = useRef(0);
  const swingVel = useRef(0);

  useEffect(() => {
    if (transitionState === 'entering') {
      posX.current = 4.4;
      velX.current = 0;
      swingAngle.current = -0.32;
      swingVel.current = 0;
    }
  }, [item.id, transitionState]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.04);
    const t = state.clock.getElapsedTime();

    let targetX = 0;
    if (transitionState === 'exiting') {
      targetX = -4.6;
    }

    const stiffness = transitionState === 'exiting' ? 105 : 120;
    const damping = transitionState === 'exiting' ? 15 : 16;

    const forceX = (targetX - posX.current) * stiffness;
    velX.current = (velX.current + forceX * dt) * Math.exp(-damping * dt);
    posX.current += velX.current * dt;

    const targetSwing = -velX.current * 0.075 + Math.sin(t * 1.6) * 0.015;
    const swingForce = (targetSwing - swingAngle.current) * 70;
    swingVel.current = (swingVel.current + swingForce * dt) * Math.exp(-8.0 * dt);
    swingAngle.current += swingVel.current * dt;

    if (groupRef.current) {
      groupRef.current.position.x = posX.current;
      groupRef.current.position.y = 0.05 + Math.sin(t * 1.8) * 0.02;
      groupRef.current.rotation.z = swingAngle.current;
      groupRef.current.rotation.y = Math.sin(t * 1.1) * 0.05 - velX.current * 0.045;
    }
  });

  const width = 2.4;
  const height = Math.min(Math.max(width / aspect, 2.2), 3.15);

  return (
    <group ref={groupRef} onClick={onTap}>
      {/* Realistic Wooden & Chrome Hanger */}
      <group position={[0, height / 2 + 0.34, 0]}>
        <mesh position={[0, 0.28, 0]}>
          <torusGeometry args={[0.11, 0.018, 16, 32, Math.PI * 1.35]} />
          <meshStandardMaterial color="#d4d4d8" metalness={0.9} roughness={0.15} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.16, 16]} />
          <meshStandardMaterial color="#d4d4d8" metalness={0.9} roughness={0.15} />
        </mesh>
        <mesh position={[-0.36, -0.02, 0]} rotation={[0, 0, 0.32]}>
          <boxGeometry args={[0.78, 0.065, 0.045]} />
          <meshStandardMaterial color="#e7d5be" roughness={0.45} />
        </mesh>
        <mesh position={[0.36, -0.02, 0]} rotation={[0, 0, -0.32]}>
          <boxGeometry args={[0.78, 0.065, 0.045]} />
          <meshStandardMaterial color="#e7d5be" roughness={0.45} />
        </mesh>
      </group>

      {/* High-Resolution Garment Display (No Podium / Pure White Studio) */}
      {texture && (
        <mesh ref={clothRef} position={[0, 0, 0]}>
          <planeGeometry args={[width, height, 24, 24]} />
          <meshBasicMaterial
            map={texture}
            transparent={true}
            alphaTest={0.05}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
}

export default function NorahBoutiqueStudio() {
  const [dresses, setDresses] = useState<DressItem[]>(DEFAULT_DRESSES);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [transitionState, setTransitionState] = useState<'entering' | 'active' | 'exiting'>('active');
  const [isPlayingReel, setIsPlayingReel] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [labelVisible, setLabelVisible] = useState(true);

  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newTag, setNewTag] = useState('NEW COLLECTION');
  const [newImage, setNewImage] = useState<string | null>(null);

  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const reelTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

  const saveDresses = (updated: DressItem[]) => {
    setDresses(updated);
    localStorage.setItem('norah_studio_dresses_v4', JSON.stringify(updated));
  };

  const goToNextDress = (targetIdx?: number) => {
    setLabelVisible(false);
    setTransitionState('exiting');

    setTimeout(() => {
      setCurrentIndex((prev) =>
        typeof targetIdx === 'number' ? targetIdx : (prev + 1) % dresses.length
      );
      setTransitionState('entering');

      setTimeout(() => {
        setTransitionState('active');
        setLabelVisible(true);
      }, 220);
    }, 320);
  };

  useEffect(() => {
    if (!isPlayingReel) {
      if (reelTimerRef.current) clearInterval(reelTimerRef.current);
      return;
    }

    reelTimerRef.current = setInterval(() => {
      setLabelVisible(false);
      setTransitionState('exiting');

      setTimeout(() => {
        setCurrentIndex((prev) => {
          const next = (prev + 1) % dresses.length;
          if (next === 0 && isRecording) {
            setTimeout(() => stopRecording(), 2200);
          }
          return next;
        });
        setTransitionState('entering');

        setTimeout(() => {
          setTransitionState('active');
          setLabelVisible(true);
        }, 180);
      }, 300);
    }, 2800);

    return () => {
      if (reelTimerRef.current) clearInterval(reelTimerRef.current);
    };
  }, [isPlayingReel, dresses.length, isRecording]);

  const startRecording = () => {
    const canvas = canvasContainerRef.current?.querySelector('canvas');
    if (!canvas) return;

    recordedChunksRef.current = [];
    setCurrentIndex(0);
    setLabelVisible(false);
    setTransitionState('entering');

    setTimeout(() => {
      setTransitionState('active');
      setLabelVisible(true);
    }, 180);

    try {
      const stream = canvas.captureStream(60);
      const mimeType = MediaRecorder.isTypeSupported('video/mp4')
        ? 'video/mp4'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 10000000,
      });

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `NORAH_REEL_${Date.now()}.${mimeType.includes('mp4') ? 'mp4' : 'webm'}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(100);
      setIsRecording(true);
      setIsPlayingReel(true);
    } catch (err) {
      alert('Recording is not supported on this browser.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setIsPlayingReel(false);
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
    setCurrentIndex(updated.length - 1);
    setShowManage(false);
  };

  const handleDeleteDress = (id: string) => {
    if (dresses.length <= 1) return;
    const updated = dresses.filter((d) => d.id !== id);
    saveDresses(updated);
    setCurrentIndex(0);
  };

  const activeDress = dresses[currentIndex] || dresses[0];

  return (
    <div className="min-h-screen bg-neutral-950 flex flex-col items-center justify-center p-2 sm:p-4 select-none">
      {/* Top Controls Bar */}
      <div className="w-full max-w-[400px] flex items-center justify-between gap-2 mb-3">
        <button
          onClick={() => {
            if (isPlayingReel) {
              setIsPlayingReel(false);
            } else {
              setCurrentIndex(0);
              setIsPlayingReel(true);
            }
          }}
          className="flex-1 bg-amber-400 hover:bg-amber-500 active:scale-95 transition text-neutral-950 font-semibold text-xs py-2.5 px-3 rounded-full shadow-sm flex items-center justify-center gap-1.5"
        >
          {isPlayingReel ? '⏸ Pause' : '▶ Start Reel'}
        </button>

        <button
          onClick={isRecording ? stopRecording : startRecording}
          className={`flex-1 ${
            isRecording ? 'bg-red-600 animate-pulse' : 'bg-rose-600 hover:bg-rose-700'
          } active:scale-95 transition text-white font-semibold text-xs py-2.5 px-3 rounded-full shadow-sm flex items-center justify-center gap-1.5`}
        >
          {isRecording ? '⏹ Stop & Save' : '🎥 Record'}
        </button>

        <button
          onClick={() => setShowManage(true)}
          className="bg-neutral-800 hover:bg-neutral-700 active:scale-95 transition text-white font-medium text-xs py-2.5 px-4 rounded-full shadow-sm border border-neutral-700"
        >
          ⚙ Manage
        </button>
      </div>

      {/* Main 9:16 Pure White Studio Frame */}
      <div
        ref={canvasContainerRef}
        className="relative w-full max-w-[400px] aspect-[9/16] bg-white rounded-3xl overflow-hidden shadow-2xl border border-neutral-200"
      >
        {/* Top Brand Header */}
        <div className="absolute top-6 inset-x-0 z-10 flex flex-col items-center pointer-events-none">
          <div className="bg-white/95 backdrop-blur-sm border border-neutral-200 px-6 py-2.5 rounded-2xl shadow-sm text-center">
            <h1 className="text-base font-bold tracking-[0.22em] text-neutral-900">
              ✨ NORAH ✨
            </h1>
            <p className="text-[9px] font-semibold tracking-[0.28em] text-neutral-500 mt-0.5">
              WESTERN COLLECTION
            </p>
          </div>
        </div>

        {/* Professional Side Animated Dress Info Card (Never blocks the dress) */}
        <div
          className={`absolute left-4 bottom-20 z-10 pointer-events-none transition-all duration-500 ease-out ${
            labelVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-8'
          }`}
        >
          <div className="bg-white/95 backdrop-blur-md border border-neutral-200/90 shadow-lg rounded-2xl px-3.5 py-2.5 max-w-[215px]">
            <span className="inline-block text-[9px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-neutral-900 text-white mb-1">
              {activeDress.tag}
            </span>
            <h2 className="text-xs font-bold text-neutral-900 leading-snug">
              {activeDress.name}
            </h2>
            <p className="text-sm font-extrabold text-neutral-800 mt-0.5">
              {activeDress.price}
            </p>
          </div>
        </div>

        {/* High-DPI Pure White 3D Canvas (No Podium / No Yellow Tint) */}
        <div className="w-full h-full bg-white">
          <Canvas
            dpr={[2, 3]}
            gl={{
              antialias: true,
              preserveDrawingBuffer: true,
              toneMapping: THREE.NoToneMapping,
            }}
            camera={{ position: [0, 0.05, 5.2], fov: 42 }}
          >
            <color attach="background" args={['#ffffff']} />
            <ambientLight intensity={1.1} />
            <directionalLight position={[2, 5, 4]} intensity={0.7} />

            <GarmentModel
              item={activeDress}
              transitionState={transitionState}
              onTap={() => {
                if (!isPlayingReel) goToNextDress();
              }}
            />
          </Canvas>
        </div>

        {/* Bottom Minimalist Watermark */}
        <div className="absolute bottom-4 inset-x-0 z-10 flex flex-col items-center pointer-events-none gap-1.5">
          {!isPlayingReel && !isRecording && (
            <span className="text-[10px] font-medium text-neutral-500 bg-neutral-100 border border-neutral-200 px-3 py-1 rounded-full">
              Tap dress for next • Press Start Reel
            </span>
          )}
          <p className="text-[9px] font-semibold tracking-[0.25em] text-neutral-400">
            @NORAHWESTERNCOLLECTION
          </p>
        </div>
      </div>

      {/* Inventory Management Modal */}
      {showManage && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-neutral-900">Manage Collection</h3>
              <button
                onClick={() => setShowManage(false)}
                className="text-neutral-500 hover:text-neutral-900 text-sm font-semibold px-2 py-1"
              >
                ✕ Close
              </button>
            </div>

            {/* Add New High-Quality Dress */}
            <form onSubmit={handleAddDress} className="space-y-3 bg-neutral-50 p-3.5 rounded-2xl border border-neutral-200 mb-5">
              <p className="text-xs font-bold text-neutral-800">
                Add New Dress (High Quality PNG/JPG)
              </p>

              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                required
                className="w-full text-xs text-neutral-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-neutral-900 file:text-white hover:file:bg-neutral-700"
              />

              <input
                type="text"
                placeholder="Dress Name (e.g., Denim Jacket)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                className="w-full text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white text-neutral-900"
              />

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Price (e.g., ₹1,199)"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white text-neutral-900"
                />
                <input
                  type="text"
                  placeholder="Badge (e.g., NEW)"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  className="w-1/2 text-xs border border-neutral-200 rounded-xl px-3 py-2 bg-white text-neutral-900"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold py-2.5 rounded-xl transition"
              >
                + Add to Studio
              </button>
            </form>

            {/* Current Dresses List */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-neutral-700">
                Current Items ({dresses.length})
              </p>
              {dresses.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-2 rounded-xl border border-neutral-200 bg-white"
                >
                  <div
                    onClick={() => {
                      setCurrentIndex(idx);
                      setShowManage(false);
                    }}
                    className="flex items-center gap-3 cursor-pointer flex-1"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-10 h-12 object-contain bg-neutral-50 rounded-lg border border-neutral-100"
                    />
                    <div>
                      <p className="text-xs font-bold text-neutral-900">{item.name}</p>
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
