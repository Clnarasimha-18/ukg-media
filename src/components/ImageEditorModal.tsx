import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crop, RotateCw, RotateCcw, Sun, Contrast, X, Check } from 'lucide-react';

interface ImageEditorModalProps {
  open: boolean;
  imageSrc: string;
  fileName: string;
  onSave: (editedFile: File) => void;
  onClose: () => void;
}

type AspectOption = 'original' | '1:1' | '4:5' | '16:9' | '9:16';

const ASPECT_OPTIONS: { value: AspectOption; label: string; ratio?: number }[] = [
  { value: 'original', label: 'Original' },
  { value: '1:1', label: '1:1', ratio: 1 },
  { value: '4:5', label: '4:5', ratio: 4 / 5 },
  { value: '16:9', label: '16:9', ratio: 16 / 9 },
  { value: '9:16', label: '9:16', ratio: 9 / 16 },
];

export const ImageEditorModal: React.FC<ImageEditorModalProps> = ({
  open,
  imageSrc,
  fileName,
  onSave,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [aspect, setAspect] = useState<AspectOption>('original');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !imageSrc) return;
    setRotation(0);
    setBrightness(100);
    setContrast(100);
    setAspect('original');
    setLoaded(false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      setLoaded(true);
    };
    img.src = imageSrc;
  }, [open, imageSrc]);

  useEffect(() => {
    if (!loaded || !imgRef.current || !canvasRef.current) return;
    drawToCanvas(canvasRef.current, imgRef.current, rotation, brightness, contrast, aspect, 900);
  }, [loaded, rotation, brightness, contrast, aspect]);

  const drawToCanvas = (
    canvas: HTMLCanvasElement,
    img: HTMLImageElement,
    deg: number,
    br: number,
    ct: number,
    asp: AspectOption,
    maxDim: number
  ) => {
    const isSwapped = deg % 180 !== 0;
    const srcW = isSwapped ? img.naturalHeight : img.naturalWidth;
    const srcH = isSwapped ? img.naturalWidth : img.naturalHeight;

    let cropW = srcW;
    let cropH = srcH;
    const opt = ASPECT_OPTIONS.find((o) => o.value === asp);
    if (opt?.ratio) {
      const currentRatio = srcW / srcH;
      if (currentRatio > opt.ratio) {
        cropW = srcH * opt.ratio;
      } else {
        cropH = srcW / opt.ratio;
      }
    }

    const scale = Math.min(1, maxDim / Math.max(cropW, cropH));
    canvas.width = Math.max(1, Math.round(cropW * scale));
    canvas.height = Math.max(1, Math.round(cropH * scale));

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.filter = `brightness(${br}%) contrast(${ct}%)`;
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.drawImage(
      img,
      (-img.naturalWidth * scale) / 2,
      (-img.naturalHeight * scale) / 2,
      img.naturalWidth * scale,
      img.naturalHeight * scale
    );
    ctx.restore();
  };

  const handleApply = async () => {
    if (!imgRef.current) return;
    setSaving(true);
    try {
      const outCanvas = document.createElement('canvas');
      drawToCanvas(outCanvas, imgRef.current, rotation, brightness, contrast, aspect, 2000);
      const blob = await new Promise<Blob | null>((resolve) =>
        outCanvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
      );
      if (blob) {
        const cleanName = fileName.replace(/\.[^.]+$/, '') + '-edited.jpg';
        onSave(new File([blob], cleanName, { type: 'image/jpeg' }));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="flex flex-col w-full max-w-4xl max-h-[92vh] rounded-2xl border border-white/12 bg-[#101014] overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Crop className="h-4.5 w-4.5 text-[var(--brand-accent)]" />
                <h3 className="font-display font-semibold text-white">Edit Image</h3>
              </div>
              <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid flex-1 min-h-0 grid-cols-1 lg:grid-cols-[1fr_280px]">
              <div className="flex items-center justify-center bg-[#060608] p-6 overflow-auto min-h-[280px]">
                {loaded ? (
                  <canvas ref={canvasRef} className="max-h-[60vh] max-w-full rounded-lg border border-white/10 shadow-xl" />
                ) : (
                  <div className="text-sm text-[#9a9891]">Loading preview...</div>
                )}
              </div>

              <div className="border-t lg:border-t-0 lg:border-l border-white/10 p-5 space-y-5 overflow-y-auto">
                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-[#9a9891] mb-2">
                    Crop Aspect Ratio
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {ASPECT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setAspect(opt.value)}
                        className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                          aspect === opt.value
                            ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]'
                            : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-[#9a9891] mb-2">
                    Rotate ({rotation}°)
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRotation((r) => (r + 270) % 360)}
                      className="btn-secondary flex-1 py-2 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Left
                    </button>
                    <button
                      type="button"
                      onClick={() => setRotation((r) => (r + 90) % 360)}
                      className="btn-secondary flex-1 py-2 text-xs"
                    >
                      <RotateCw className="h-3.5 w-3.5" /> Right
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-[#9a9891] mb-1.5">
                    <span className="inline-flex items-center gap-1.5"><Sun className="h-3.5 w-3.5" /> Brightness</span>
                    <span className="font-mono-tech text-white">{brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={160}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="w-full accent-[var(--brand-accent)]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-[#9a9891] mb-1.5">
                    <span className="inline-flex items-center gap-1.5"><Contrast className="h-3.5 w-3.5" /> Contrast</span>
                    <span className="font-mono-tech text-white">{contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={160}
                    value={contrast}
                    onChange={(e) => setContrast(Number(e.target.value))}
                    className="w-full accent-[var(--brand-accent)]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setRotation(0);
                    setBrightness(100);
                    setContrast(100);
                    setAspect('original');
                  }}
                  className="text-xs text-[#9a9891] hover:text-white underline underline-offset-4"
                >
                  Reset adjustments
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-white/10 px-5 py-3.5 bg-[#0c0c0f]">
              <button type="button" onClick={onClose} className="btn-secondary">
                Cancel
              </button>
              <button type="button" onClick={handleApply} className="btn-primary" disabled={saving || !loaded}>
                <Check className="h-4 w-4" />
                {saving ? 'Applying...' : 'Apply Edits'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
