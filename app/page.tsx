"use client";

import React, { useState, useRef, useEffect, Suspense } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  OrbitControls,
  RoundedBox,
  useTexture,
  Environment,
  ContactShadows,
} from "@react-three/drei";
import * as THREE from "three";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getFirestore,
  doc as firestoreDoc,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import {
  Sparkles,
  X,
  Plus,
  FileText,
  Trash2,
  Image as ImageIcon,
  Settings,
  Lock,
  Upload,
  Play,
  Square,
  Video,
  Download,
  RotateCcw,
} from "lucide-react";

const firebaseConfig = {
  apiKey: "AIzaSyBDqjzx6qGWOC6793RnK9XGggCQIbLu36U",
  authDomain: "norah-boutique-9f76f.firebaseapp.com",
  projectId: "norah-boutique-9f76f",
  storageBucket: "norah-boutique-9f76f.firebasestorage.app",
  messagingSenderId: "718067810733",
  appId: "1:718067810733:web:64dc7921a6c36fd16d2124",
};

function getBoutiqueDocRef() {
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  return firestoreDoc(getFirestore(app), "boutique", "reelStudio3d");
}

const LOCAL_CACHE_KEY = "norah_reel_studio_items_v1";
const LOCAL_LOGO_KEY = "norah_reel_studio_logo_v1";
const MAX_DOC_BYTES = 950_000;
const PHOTO_MAX_CHARS = 320_000;
const PHOTO_SIZES = [1400, 1200, 1000, 800];

const PHOTO_HEIGHT = 2.05;
const PLACEHOLDER_HEIGHT = 1.85;
const WHITE_THRESHOLD = 246;
const SOFT_EDGE_START = 238;

interface StoreItem {
  id: number;
  sku: string;
  name: string;
  category: string;
  size: string;
  price: number;
  stock: number;
  color: string;
  image?: string;
}

const DEFAULT_ITEMS: StoreItem[] = [
  {
    id: 1,
    sku: "NWC-101",
    name: "Western Maxi Dress",
    category: "WESTERN COUTURE",
    size: "Free Size",
    price: 2899,
    stock: 8,
    color: "#d97706",
    image: "",
  },
  {
    id: 2,
    sku: "NWC-102",
    name: "Denim Crop Jacket",
    category: "CASUAL LUXE",
    size: "S, M, L",
    price: 2499,
    stock: 4,
    color: "#2563eb",
    image: "",
  },
  {
    id: 3,
    sku: "NWC-103",
    name: "Party Wear Gown",
    category: "EVENING EDIT",
    size: "Free Size",
    price: 3299,
    stock: 5,
    color: "#059669",
    image: "",
  },
];

const ADMIN_PIN = "884825";

function writeLocalCache(items: StoreItem[], logo: string) {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(items));
    localStorage.setItem(LOCAL_LOGO_KEY, logo);
  } catch (e) {
    console.warn("Local cache write failed", e);
  }
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image"));
    };
    img.src = url;
  });
}

function removeWhiteBackground(imageData: ImageData) {
  const { data, width: w, height: h } = imageData;
  const total = w * h;

  const isCandidate = new Uint8Array(total);
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (
      a === 0 ||
      (r > WHITE_THRESHOLD && g > WHITE_THRESHOLD && b > WHITE_THRESHOLD)
    ) {
      isCandidate[p] = 1;
    }
  }

  const removed = new Uint8Array(total);
  const stack = new Int32Array(total);
  let sp = 0;
  const push = (p: number) => {
    if (isCandidate[p] && !removed[p]) {
      removed[p] = 1;
      stack[sp++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }

  while (sp > 0) {
    const p = stack[--sp];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (y > 0) push(p - w);
    if (y < h - 1) push(p + w);
  }

  for (let p = 0; p < total; p++) {
    if (removed[p]) data[p * 4 + 3] = 0;
  }

  for (let p = 0; p < total; p++) {
    if (removed[p]) continue;

    const x = p % w;
    const y = (p - x) / w;
    const touchesBackground =
      (x > 0 && removed[p - 1]) ||
      (x < w - 1 && removed[p + 1]) ||
      (y > 0 && removed[p - w]) ||
      (y < h - 1 && removed[p + w]);
    if (!touchesBackground) continue;

    const i = p * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const whiteness = Math.min(r, g, b);
    if (whiteness <= SOFT_EDGE_START) continue;

    const t = Math.min(
      1,
      Math.max(
        0,
        (whiteness - SOFT_EDGE_START) / (WHITE_THRESHOLD - SOFT_EDGE_START)
      )
    );
    const alpha = 1 - t;
    if (alpha <= 0.02) {
      data[i + 3] = 0;
      continue;
    }

    const unmix = (c: number) =>
      Math.min(255, Math.max(0, (c - 255 * (1 - alpha)) / alpha));
    data[i] = unmix(r);
    data[i + 1] = unmix(g);
    data[i + 2] = unmix(b);
    data[i + 3] = Math.round(alpha * 255);
  }
}

async function processTransparentImage(
  file: File,
  maxAllowedChars = PHOTO_MAX_CHARS
): Promise<string | null> {
  const img = await loadImageFromFile(file);
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  if (!srcW || !srcH) throw new Error("Empty image");
  const srcMax = Math.max(srcW, srcH);

  let previousSide = -1;
  for (const maxSide of PHOTO_SIZES) {
    if (previousSide !== -1 && srcMax <= maxSide) continue;
    previousSide = maxSide;

    const scale = Math.min(1, maxSide / srcMax);
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas not supported");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const imageData = ctx.getImageData(0, 0, w, h);
    removeWhiteBackground(imageData);
    ctx.putImageData(imageData, 0, 0);

    const png = canvas.toDataURL("image/png");
    if (png.length <= maxAllowedChars) return png;

    const webp = canvas.toDataURL("image/webp", 0.92);
    if (webp.startsWith("data:image/webp") && webp.length <= maxAllowedChars) {
      return webp;
    }
  }

  return null;
}

function WoodenHanger3D() {
  const hookCurve = React.useMemo(() => {
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.24, 0),
      new THREE.Vector3(0, 0.34, 0),
      new THREE.Vector3(-0.045, 0.41, 0),
      new THREE.Vector3(0.015, 0.47, 0),
      new THREE.Vector3(0.085, 0.43, 0),
      new THREE.Vector3(0.075, 0.37, 0),
    ]);
  }, []);

  return (
    <group position={[0, 1.98, 0]}>
      <mesh>
        <tubeGeometry args={[hookCurve, 32, 0.009, 12, false]} />
        <meshStandardMaterial color="#e5e7eb" metalness={0.95} roughness={0.12} />
      </mesh>
      <mesh position={[0.075, 0.37, 0]}>
        <sphereGeometry args={[0.014, 16, 16]} />
        <meshStandardMaterial color="#e5e7eb" metalness={0.95} roughness={0.12} />
      </mesh>
      <mesh position={[0, 0.235, 0]}>
        <cylinderGeometry args={[0.014, 0.016, 0.025, 16]} />
        <meshStandardMaterial color="#d1d5db" metalness={0.9} roughness={0.15} />
      </mesh>
      <mesh position={[0, 0.175, 0]}>
        <cylinderGeometry args={[0.055, 0.085, 0.11, 24]} />
        <meshStandardMaterial color="#dfb07e" roughness={0.42} metalness={0.04} />
      </mesh>
      <group position={[-0.25, 0.08, 0]} rotation={[0, 0, 0.38]}>
        <RoundedBox args={[0.54, 0.052, 0.032]} radius={0.015} smoothness={4}>
          <meshStandardMaterial color="#e3b685" roughness={0.4} metalness={0.04} />
        </RoundedBox>
        <mesh position={[-0.19, 0.024, 0]}>
          <boxGeometry args={[0.035, 0.018, 0.04]} />
          <meshStandardMaterial color="#b88450" roughness={0.6} />
        </mesh>
      </group>
      <group position={[0.25, 0.08, 0]} rotation={[0, 0, -0.38]}>
        <RoundedBox args={[0.54, 0.052, 0.032]} radius={0.015} smoothness={4}>
          <meshStandardMaterial color="#d9a874" roughness={0.4} metalness={0.04} />
        </RoundedBox>
        <mesh position={[0.19, 0.024, 0]}>
          <boxGeometry args={[0.035, 0.018, 0.04]} />
          <meshStandardMaterial color="#b88450" roughness={0.6} />
        </mesh>
      </group>
      <mesh position={[0, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.014, 0.014, 0.94, 20]} />
        <meshStandardMaterial color="#d9a874" roughness={0.38} metalness={0.04} />
      </mesh>
    </group>
  );
}

function TexturedDressPlane({
  imageUrl,
  onSelect,
}: {
  imageUrl: string;
  onSelect: () => void;
}) {
  const texture = useTexture(imageUrl);
  const { gl } = useThree();
  const [dimensions, setDimensions] = useState<[number, number]>([
    1.4,
    PHOTO_HEIGHT,
  ]);

  useEffect(() => {
    if (!texture) return;
    const maxAniso = gl.capabilities.getMaxAnisotropy();

    texture.anisotropy = Math.min(16, maxAniso);
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.colorSpace = THREE.SRGBColorSpace;

    if (texture.image) {
      const img = texture.image as HTMLImageElement;
      if (img.width && img.height) {
        const aspect = img.width / img.height;
        const calculatedWidth = Math.min(
          Math.max(PHOTO_HEIGHT * aspect, 0.9),
          1.9
        );
        setDimensions([calculatedWidth, PHOTO_HEIGHT]);
      }
    }
    texture.needsUpdate = true;
  }, [texture, gl]);

  return (
    <mesh
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <planeGeometry args={dimensions} />
      <meshBasicMaterial
        map={texture}
        transparent
        alphaTest={0.05}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}

function PlaceholderGarment({
  color,
  onSelect,
}: {
  color: string;
  onSelect: () => void;
}) {
  return (
    <RoundedBox
      args={[1.18, PLACEHOLDER_HEIGHT, 0.14]}
      radius={0.06}
      smoothness={4}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <meshStandardMaterial color={color} roughness={0.45} metalness={0.1} />
    </RoundedBox>
  );
}

function StudioDressUnit({
  item,
  homePosition,
  isFocused,
  isHiddenByFocus,
  isReelPlaying,
  onSelect,
}: {
  item: StoreItem;
  homePosition: [number, number, number];
  isFocused: boolean;
  isHiddenByFocus: boolean;
  isReelPlaying: boolean;
  onSelect: (item: StoreItem) => void;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const spinRef = useRef<THREE.Group>(null);
  const focusTimerRef = useRef(0);

  const hasPhoto = !!item.image && item.image.trim() !== "";
  const garmentHeight = hasPhoto ? PHOTO_HEIGHT : PLACEHOLDER_HEIGHT;
  const garmentCenterY = 2.02 - garmentHeight / 2;

  useEffect(() => {
    if (isFocused) {
      focusTimerRef.current = 0;
    }
  }, [isFocused]);

  useFrame((state, delta) => {
    if (!rootRef.current || !spinRef.current) return;

    const targetX = isFocused
      ? -0.35
      : isHiddenByFocus
      ? homePosition[0] * 4.5
      : homePosition[0];

    const targetY = isFocused ? 0.08 : homePosition[1];
    const targetZ = isFocused ? 1.85 : isHiddenByFocus ? -4.5 : homePosition[2];
    const targetScale = isFocused ? 1.16 : isHiddenByFocus ? 0.001 : 0.88;

    rootRef.current.position.x = THREE.MathUtils.lerp(
      rootRef.current.position.x,
      targetX,
      0.08
    );
    rootRef.current.position.y = THREE.MathUtils.lerp(
      rootRef.current.position.y,
      targetY,
      0.08
    );
    rootRef.current.position.z = THREE.MathUtils.lerp(
      rootRef.current.position.z,
      targetZ,
      0.08
    );

    const nextScale = THREE.MathUtils.lerp(
      rootRef.current.scale.x,
      targetScale,
      0.1
    );
    rootRef.current.scale.setScalar(nextScale);
    rootRef.current.visible = nextScale > 0.03;

    if (isFocused) {
      focusTimerRef.current += delta;
      spinRef.current.rotation.y =
        focusTimerRef.current * (isReelPlaying ? 1.35 : 0.85);
      spinRef.current.position.y = Math.sin(state.clock.elapsedTime * 2) * 0.03;
    } else {
      spinRef.current.rotation.y = THREE.MathUtils.lerp(
        spinRef.current.rotation.y,
        Math.sin(state.clock.elapsedTime * 0.8 + item.id) * 0.12,
        0.08
      );
      spinRef.current.position.y = 0;
    }
  });

  return (
    <group ref={rootRef} position={homePosition}>
      <group ref={spinRef}>
        <WoodenHanger3D />

        <group position={[0, garmentCenterY, 0]}>
          {hasPhoto ? (
            <Suspense
              fallback={
                <PlaceholderGarment
                  color={item.color}
                  onSelect={() => onSelect(item)}
                />
              }
            >
              <TexturedDressPlane
                imageUrl={item.image as string}
                onSelect={() => onSelect(item)}
              />
            </Suspense>
          ) : (
            <PlaceholderGarment
              color={item.color}
              onSelect={() => onSelect(item)}
            />
          )}
        </group>
      </group>

      <mesh position={[0, -0.34, 0]} receiveShadow>
        <cylinderGeometry args={[0.72, 0.82, 0.12, 48]} />
        <meshStandardMaterial color="#fffbeb" roughness={0.3} metalness={0.08} />
      </mesh>
      <mesh position={[0, -0.27, 0]}>
        <cylinderGeometry args={[0.73, 0.73, 0.022, 48]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.25} metalness={0.85} />
      </mesh>
    </group>
  );
}

export default function NorahReelStudio3D() {
  const [items, setItems] = useState<StoreItem[]>(DEFAULT_ITEMS);
  const [storeLogo, setStoreLogo] = useState<string>("");
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [isReelPlaying, setIsReelPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);

  const [showAdmin, setShowAdmin] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("WESTERN COLLECTION");
  const [newSize, setNewSize] = useState("Free Size");
  const [newSku, setNewSku] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newStock, setNewStock] = useState("");
  const [newImage, setNewImage] = useState("");

  const studioStageRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const itemsRef = useRef<StoreItem[]>(DEFAULT_ITEMS);
  const logoRef = useRef<string>("");

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    logoRef.current = storeLogo;
  }, [storeLogo]);

  useEffect(() => {
    let fallbackItems: StoreItem[] = DEFAULT_ITEMS;
    let fallbackLogo = "";
    try {
      const saved = localStorage.getItem(LOCAL_CACHE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          fallbackItems = parsed;
        }
      }
      const savedLogo = localStorage.getItem(LOCAL_LOGO_KEY);
      if (savedLogo) fallbackLogo = savedLogo;
    } catch (e) {
      console.error("Failed to load local fallback", e);
    }
    setItems(fallbackItems);
    setStoreLogo(fallbackLogo);

    const ref = getBoutiqueDocRef();
    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const remoteItems = data?.items;
          const remoteLogo = typeof data?.logo === "string" ? data.logo : "";
          if (Array.isArray(remoteItems)) {
            setItems(remoteItems as StoreItem[]);
            setStoreLogo(remoteLogo);
            writeLocalCache(remoteItems as StoreItem[], remoteLogo);
          }
        } else if (!snap.metadata.fromCache) {
          setDoc(ref, { items: fallbackItems, logo: fallbackLogo }).catch((e) =>
            console.error("Failed to seed Firestore document", e)
          );
        }
      },
      (error) => {
        console.error("Firestore sync error", error);
      }
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!isReelPlaying || items.length === 0) return;

    const stepDuration = 4800;
    const timer = setInterval(() => {
      setFocusedIndex((prev) => {
        if (prev === null) return 0;
        if (prev + 1 < items.length) {
          return prev + 1;
        } else {
          setIsReelPlaying(false);
          if (
            mediaRecorderRef.current &&
            mediaRecorderRef.current.state === "recording"
          ) {
            mediaRecorderRef.current.stop();
          }
          return null;
        }
      });
    }, stepDuration);

    return () => clearInterval(timer);
  }, [isReelPlaying, items.length]);

  const startReelShowcase = (withRecording = false) => {
    if (items.length === 0) return;
    setRecordedVideoUrl(null);
    setFocusedIndex(0);
    setIsReelPlaying(true);

    if (withRecording) {
      startCanvasRecording();
    }
  };

  const stopReelShowcase = () => {
    setIsReelPlaying(false);
    setFocusedIndex(null);
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const startCanvasRecording = () => {
    try {
      const canvas = studioStageRef.current?.querySelector("canvas");
      if (!canvas) return;

      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 6_000_000,
      });

      recordedChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        setRecordedVideoUrl(url);
        setIsRecording(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Video recording failed:", err);
      alert(
        "Direct recording is not supported on this browser. You can use your phone's Screen Recorder while pressing Start Reel!"
      );
    }
  };

  const syncStudioData = async (
    updatedItems: StoreItem[],
    updatedLogo: string
  ): Promise<boolean> => {
    const payload = { items: updatedItems, logo: updatedLogo };
    const bytes = new TextEncoder().encode(JSON.stringify(payload)).length;
    if (bytes > MAX_DOC_BYTES) {
      alert("Images are too large to sync. Please use slightly smaller photos.");
      return false;
    }

    itemsRef.current = updatedItems;
    logoRef.current = updatedLogo;
    setItems(updatedItems);
    setStoreLogo(updatedLogo);
    writeLocalCache(updatedItems, updatedLogo);

    try {
      await setDoc(getBoutiqueDocRef(), payload);
      return true;
    } catch (e) {
      console.error("Failed to sync to Firestore", e);
      return false;
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    setProcessing(true);
    try {
      const cleaned = await processTransparentImage(file, 180_000);
      if (!cleaned) {
        alert("Logo image is too large. Please pick a smaller image.");
        return;
      }
      await syncStudioData(itemsRef.current, cleaned);
    } catch (err) {
      console.error("Logo upload failed", err);
    } finally {
      setProcessing(false);
    }
  };

  const handleRemoveLogo = async () => {
    await syncStudioData(itemsRef.current, "");
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    itemId?: number
  ) => {
    const input = e.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    setProcessing(true);
    try {
      const cleaned = await processTransparentImage(file, PHOTO_MAX_CHARS);
      if (!cleaned) {
        alert("This photo is too detailed. Please upload a slightly smaller image.");
        return;
      }

      if (itemId !== undefined) {
        const updated = itemsRef.current.map((item) =>
          item.id === itemId ? { ...item, image: cleaned } : item
        );
        await syncStudioData(updated, logoRef.current);
      } else {
        setNewImage(cleaned);
      }
    } catch (err) {
      console.error("Photo processing failed", err);
    } finally {
      setProcessing(false);
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newPrice) return;
    const current = itemsRef.current;
    const nextItem: StoreItem = {
      id: Date.now(),
      sku: newSku || `NWC-${100 + current.length + 1}`,
      name: newName,
      category: newCategory || "WESTERN COLLECTION",
      size: newSize || "Free Size",
      price: Number(newPrice),
      stock: Number(newStock) || 5,
      color: "#d97706",
      image: newImage,
    };
    const ok = await syncStudioData([...current, nextItem], logoRef.current);
    if (!ok) return;
    setNewName("");
    setNewCategory("WESTERN COLLECTION");
    setNewSize("Free Size");
    setNewSku("");
    setNewPrice("");
    setNewStock("");
    setNewImage("");
  };

  const handleDeleteItem = (id: number) => {
    const updated = itemsRef.current.filter((item) => item.id !== id);
    syncStudioData(updated, logoRef.current);
    setFocusedIndex(null);
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput === ADMIN_PIN) {
      setIsUnlocked(true);
      setPinError(false);
    } else {
      setPinError(true);
    }
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("NORAH WESTERN COLLECTION - STOCK REPORT", 14, 20);
    autoTable(doc, {
      startY: 30,
      head: [["SKU", "Dress Name", "Category", "Size", "Price", "Stock"]],
      body: items.map((i) => [
        i.sku,
        i.name,
        i.category || "Western",
        i.size || "Free Size",
        `Rs. ${i.price}`,
        `${i.stock} pcs`,
      ]),
    });
    doc.save("Norah_Reel_Collection.pdf");
  };

  const focusedItem =
    focusedIndex !== null && items[focusedIndex] ? items[focusedIndex] : null;

  const spacing = 2.25;
  const startX = -((items.length - 1) * spacing) / 2;

  return (
    <div className="min-h-screen w-full bg-neutral-950 flex flex-col items-center justify-center p-2 sm:p-4 select-none">
      <div className="w-full max-w-[430px] flex items-center justify-between gap-2 mb-2.5 px-1">
        <div className="flex items-center gap-1.5">
          {!isReelPlaying ? (
            <>
              <button
                onClick={() => startReelShowcase(false)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-bold shadow-lg transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Start Reel
              </button>
              <button
                onClick={() => startReelShowcase(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-lg transition cursor-pointer"
                title="Plays and records video automatically"
              >
                <Video className="w-3.5 h-3.5" />
                Record
              </button>
            </>
          ) : (
            <button
              onClick={stopReelShowcase}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-lg animate-pulse cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              {isRecording ? "Stop Recording" : "Stop Reel"}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {focusedIndex !== null && !isReelPlaying && (
            <button
              onClick={() => setFocusedIndex(null)}
              className="p-2 rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition cursor-pointer"
              title="Reset View"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setShowAdmin(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-medium border border-neutral-700 transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-amber-400" />
            Manage
          </button>
        </div>
      </div>

      {recordedVideoUrl && (
        <div className="w-full max-w-[430px] mb-2.5 px-3 py-2 rounded-2xl bg-emerald-950/90 border border-emerald-500/40 flex items-center justify-between text-xs text-emerald-100">
          <span className="font-medium">Reel Video Ready!</span>
          <div className="flex items-center gap-2">
            <a
              href={recordedVideoUrl}
              download="Norah_Western_Reel.webm"
              className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-500 text-neutral-950 font-bold hover:bg-emerald-400"
            >
              <Download className="w-3.5 h-3.5" />
              Save Video
            </a>
            <button
              onClick={() => setRecordedVideoUrl(null)}
              className="p-1 text-emerald-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div
        ref={studioStageRef}
        style={{
          background:
            "radial-gradient(circle at 50% 25%, #ffffff 0%, #fefce8 55%, #fef3c7 100%)",
        }}
        className="relative w-full max-w-[430px] aspect-[9/16] rounded-[28px] overflow-hidden shadow-[0_25px_70px_rgba(0,0,0,0.65)] border border-amber-200/60"
      >
        <div className="absolute top-6 left-0 right-0 z-20 flex flex-col items-center pointer-events-none px-4">
          {storeLogo ? (
            <div className="px-4 py-1.5 rounded-2xl bg-white/65 backdrop-blur-md border border-amber-200/60 shadow-sm flex items-center justify-center">
              <img
                src={storeLogo}
                alt="Store Logo"
                className="h-12 sm:h-14 max-w-[210px] object-contain"
              />
            </div>
          ) : (
            <div className="px-5 py-2 rounded-2xl bg-white/75 backdrop-blur-md border border-amber-200/80 shadow-sm flex flex-col items-center">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span className="font-serif text-lg sm:text-xl font-bold tracking-[0.22em] text-neutral-900">
                  NORAH
                </span>
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <span className="text-[9px] font-semibold tracking-[0.34em] text-amber-800 uppercase mt-0.5">
                WESTERN COLLECTION
              </span>
            </div>
          )}
        </div>

        {isRecording && (
          <div className="absolute top-6 right-5 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-600 text-white text-[10px] font-bold tracking-wider shadow">
            <span className="w-2 h-2 rounded-full bg-white animate-ping" />
            REC
          </div>
        )}

        <Canvas
          shadows
          gl={{ preserveDrawingBuffer: true, antialias: true }}
          dpr={[1, 2]}
          camera={{ position: [0, 1.15, 6.4], fov: 40 }}
          onPointerMissed={() => {
            if (!isReelPlaying) setFocusedIndex(null);
          }}
        >
          <ambientLight intensity={1.25} color="#fffbeb" />
          <directionalLight
            position={[3, 8, 5]}
            intensity={1.35}
            color="#ffffff"
            castShadow
          />
          <directionalLight
            position={[-4, 4, 3]}
            intensity={0.65}
            color="#fef3c7"
          />
          <Environment preset="studio" />

          <group position={[0, -0.45, 0]}>
            {items.map((item, idx) => (
              <StudioDressUnit
                key={item.id}
                item={item}
                homePosition={[startX + idx * spacing, 0, 0]}
                isFocused={focusedIndex === idx}
                isHiddenByFocus={focusedIndex !== null && focusedIndex !== idx}
                isReelPlaying={isReelPlaying}
                onSelect={() => {
                  if (!isReelPlaying) {
                    setFocusedIndex(focusedIndex === idx ? null : idx);
                  }
                }}
              />
            ))}

            <ContactShadows
              position={[0, -0.41, 0]}
              opacity={0.28}
              scale={14}
              blur={2.6}
              far={4}
              color="#92400e"
            />
          </group>

          <OrbitControls
            enablePan={false}
            enableZoom={false}
            minPolarAngle={Math.PI / 2.4}
            maxPolarAngle={Math.PI / 1.95}
          />
        </Canvas>

        {focusedItem && (
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2 z-20 w-[162px] sm:w-[174px] pointer-events-none">
            <div className="p-3.5 rounded-2xl bg-white/88 backdrop-blur-xl border border-amber-300/80 shadow-[0_18px_40px_rgba(146,64,14,0.16)] flex flex-col gap-2.5 transition-all duration-500">
              <div className="inline-flex items-center self-start px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300/70">
                <span className="text-[8.5px] font-extrabold tracking-[0.16em] text-amber-900 uppercase">
                  {focusedItem.category || "WESTERN WEAR"}
                </span>
              </div>

              <h2 className="font-serif text-[15px] leading-snug font-bold text-neutral-900 border-b border-amber-200/80 pb-2">
                {focusedItem.name}
              </h2>

              <div className="space-y-1.5 text-xs">
                <div className="flex flex-col">
                  <span className="text-[9px] uppercase tracking-widest text-neutral-400 font-semibold">
                    Size
                  </span>
                  <span className="text-xs font-bold text-neutral-800">
                    {focusedItem.size || "Free Size"}
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="text-[9px] uppercase tracking-widest text-neutral-400 font-semibold">
                    Stock
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      focusedItem.stock > 0
                        ? "text-emerald-700"
                        : "text-rose-600"
                    }`}
                  >
                    {focusedItem.stock > 0
                      ? `${focusedItem.stock} Available`
                      : "Sold Out"}
                  </span>
                </div>

                <div className="pt-1 border-t border-amber-200/70 flex items-baseline justify-between">
                  <span className="text-[9px] uppercase tracking-widest text-neutral-400 font-semibold">
                    Price
                  </span>
                  <span className="text-sm font-black text-amber-800">
                    ₹{focusedItem.price}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="absolute bottom-4 left-0 right-0 z-20 flex flex-col items-center pointer-events-none">
          {!isReelPlaying && focusedIndex === null && (
            <span className="px-3.5 py-1 rounded-full bg-white/75 backdrop-blur-sm border border-amber-200 text-[10px] font-medium text-amber-900 mb-1.5 shadow-sm">
              Tap any dress or press Start Reel
            </span>
          )}
          <span className="text-[9px] font-semibold tracking-[0.28em] text-amber-900/60 uppercase">
            @NORAHWESTERNCOLLECTION
          </span>
        </div>
      </div>

      {showAdmin && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg max-h-[88vh] overflow-y-auto p-6 shadow-2xl text-neutral-900">
            <div className="flex items-center justify-between border-b pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-600" />
                <h3 className="font-bold text-base">
                  Reel Studio Brand & Dress Manager
                </h3>
              </div>
              <button
                onClick={() => setShowAdmin(false)}
                className="p-1.5 rounded-full hover:bg-neutral-100 text-neutral-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!isUnlocked ? (
              <form onSubmit={handlePinSubmit} className="space-y-4 py-4">
                <p className="text-xs text-neutral-500">
                  Enter Admin PIN to manage logo and reel dresses:
                </p>
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Enter PIN (884825)"
                  className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 text-sm focus:outline-none focus:border-amber-600"
                />
                {pinError && (
                  <p className="text-xs text-red-600">
                    Incorrect PIN. Try again.
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-neutral-900 text-white text-sm font-semibold hover:bg-neutral-800"
                >
                  Unlock Manager
                </button>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {storeLogo ? (
                      <img
                        src={storeLogo}
                        alt="Logo Preview"
                        className="w-12 h-12 rounded-xl object-contain bg-white p-1 border border-amber-200"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-white border border-amber-200 flex items-center justify-center text-[10px] font-bold text-amber-800 text-center">
                        NO LOGO
                      </div>
                    )}
                    <div>
                      <h4 className="text-xs font-bold text-amber-950">
                        Shop Logo (Top Center)
                      </h4>
                      <p className="text-[11px] text-amber-800/80">
                        Upload your shop logo image
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      {processing ? "..." : storeLogo ? "Change" : "Upload"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>
                    {storeLogo && (
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        className="p-1.5 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50"
                        title="Remove Logo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <form
                  onSubmit={handleAddItem}
                  className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-3"
                >
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-700">
                    + Add New Dress to Reel
                  </h4>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      placeholder="Dress Name *"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      required
                      className="px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Category (e.g. Party Wear)"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Size (e.g. Free Size / M, L)"
                      value={newSize}
                      onChange={(e) => setNewSize(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white"
                    />
                    <input
                      type="number"
                      placeholder="Price (₹) *"
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      required
                      className="px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white"
                    />
                    <input
                      type="number"
                      placeholder="Stock Count"
                      value={newStock}
                      onChange={(e) => setNewStock(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white"
                    />
                    <input
                      type="text"
                      placeholder="SKU (Optional)"
                      value={newSku}
                      onChange={(e) => setNewSku(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-neutral-300 text-xs bg-white"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-medium cursor-pointer hover:bg-neutral-50">
                      <Upload className="w-3.5 h-3.5 text-amber-600" />
                      {processing
                        ? "Processing..."
                        : newImage
                        ? "Photo Ready ✓"
                        : "Upload Dress Photo"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleImageUpload(e)}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={processing}
                      className="flex items-center gap-1 px-4 py-2 rounded-lg bg-neutral-900 text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Dress
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                      Reel Lineup ({items.length})
                    </h4>
                    <button
                      onClick={exportPDF}
                      className="flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline"
                    >
                      <FileText className="w-3.5 h-3.5" /> Export PDF
                    </button>
                  </div>

                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-200 bg-white"
                      >
                        <div className="flex items-center gap-2.5">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-10 h-12 object-contain rounded bg-amber-50 p-0.5"
                            />
                          ) : (
                            <div
                              className="w-10 h-12 rounded"
                              style={{ backgroundColor: item.color }}
                            />
                          )}
                          <div>
                            <p className="text-xs font-bold">{item.name}</p>
                            <p className="text-[11px] text-neutral-500">
                              {item.category} • {item.size} • ₹{item.price} •{" "}
                              {item.stock} Left
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <label className="px-2.5 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-[11px] font-medium cursor-pointer flex items-center gap-1">
                            <ImageIcon className="w-3 h-3" />
                            {item.image ? "Change" : "Photo"}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleImageUpload(e, item.id)}
                              className="hidden"
                            />
                          </label>
                          <button
                            onClick={() => handleDeleteItem(item.id)}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
