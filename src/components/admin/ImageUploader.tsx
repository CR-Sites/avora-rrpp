"use client";

import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  ImageIcon,
  Link2,
  Loader2,
  Smartphone,
  Trash2,
  Upload,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface Props {
  folder: "links" | "guestlists";
  value: string;
  onChange: (url: string) => void;
  previewTitle?: string;
  previewDescription?: string;
  previewDomain?: string;
}

const TARGET_WIDTH = 1200;
const TARGET_HEIGHT = 630;
const MAX_WHATSAPP_BYTES = 290_000;

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("No se pudo generar la imagen optimizada."));
      },
      "image/jpeg",
      quality
    );
  });
}

async function optimizeImageForWhatsApp(file: File): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("No pudimos leer esa imagen. Probá con JPG, PNG o WebP."));
      el.src = objectUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = TARGET_WIDTH;
    canvas.height = TARGET_HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("El navegador no pudo inicializar el editor de imagen.");
    }

    ctx.fillStyle = "#09090b";
    ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);

    const srcRatio = img.width / Math.max(1, img.height);
    const targetRatio = TARGET_WIDTH / TARGET_HEIGHT; // ~1.904

    if (srcRatio < 1.5) {
      // Portrait / square flyers (e.g. 9:16 stories or 4:5 Instagram posts):
      // Draw blurred dimmed cover background + centered uncropped sharp flyer
      const coverScale = Math.max(TARGET_WIDTH / img.width, TARGET_HEIGHT / img.height);
      const bgW = img.width * coverScale;
      const bgH = img.height * coverScale;
      const bgX = (TARGET_WIDTH - bgW) / 2;
      const bgY = (TARGET_HEIGHT - bgH) / 2;

      ctx.save();
      try {
        ctx.filter = "blur(24px) brightness(0.45)";
      } catch {
        // Fallback when ctx.filter is unavailable
      }
      ctx.drawImage(img, bgX, bgY, bgW, bgH);
      ctx.restore();

      // Dark tint overlay to keep high contrast even if canvas filter was ignored
      ctx.fillStyle = "rgba(9, 9, 11, 0.52)";
      ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);

      const containScale = Math.min(TARGET_WIDTH / img.width, TARGET_HEIGHT / img.height);
      const fgW = img.width * containScale;
      const fgH = img.height * containScale;
      const fgX = (TARGET_WIDTH - fgW) / 2;
      const fgY = (TARGET_HEIGHT - fgH) / 2;

      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
      ctx.shadowBlur = 32;
      ctx.drawImage(img, fgX, fgY, fgW, fgH);
      ctx.restore();
    } else {
      // Landscape flyers: center-crop smoothly to 1200x630
      const scale =
        srcRatio > targetRatio
          ? TARGET_HEIGHT / img.height
          : TARGET_WIDTH / img.width;
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const drawX = (TARGET_WIDTH - drawW) / 2;
      const drawY = (TARGET_HEIGHT - drawH) / 2;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
    }

    let blob = await canvasToJpegBlob(canvas, 0.84);
    if (blob.size > MAX_WHATSAPP_BYTES) {
      blob = await canvasToJpegBlob(canvas, 0.72);
    }
    if (blob.size > MAX_WHATSAPP_BYTES) {
      blob = await canvasToJpegBlob(canvas, 0.6);
    }
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function ImageUploader({
  folder,
  value,
  onChange,
  previewTitle,
  previewDescription,
  previewDomain,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lastKb, setLastKb] = useState<number | null>(null);
  const [showManualUrl, setShowManualUrl] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadError(null);
    setUploading(true);
    try {
      const optimizedBlob = await optimizeImageForWhatsApp(file);
      const uniquePart =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID().slice(0, 8)
          : Math.random().toString(36).slice(2, 10);
      const filePath = `${folder}/${Date.now()}-${uniquePart}.jpg`;

      const supabase = createSupabaseBrowserClient();
      const { error: uploadErr } = await supabase.storage
        .from("avora-media")
        .upload(filePath, optimizedBlob, {
          contentType: "image/jpeg",
          cacheControl: "31536000",
          upsert: false,
        });

      if (uploadErr) {
        throw uploadErr;
      }

      const { data: pub } = supabase.storage.from("avora-media").getPublicUrl(filePath);
      setLastKb(Math.max(1, Math.round(optimizedBlob.size / 1024)));
      onChange(pub.publicUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "No se pudo subir la imagen. Intentá de nuevo."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-zinc-400 font-medium">
          Imagen / Flyer para WhatsApp (Adaptación automática 1200x630)
        </label>
        <button
          type="button"
          onClick={() => setShowManualUrl((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-cyan-300 transition-colors"
        >
          <Link2 className="w-3 h-3" />
          <span>{showManualUrl ? "Ocultar URL manual" : "Pegar URL manual"}</span>
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/15 hover:bg-violet-500/25 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-violet-200 transition-colors"
        >
          {uploading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Optimizando y subiendo...</span>
            </>
          ) : (
            <>
              <Upload className="w-3.5 h-3.5" />
              <span>{value ? "Cambiar Imagen / Flyer" : "Subir Flyer desde Galería o PC"}</span>
            </>
          )}
        </button>

        {value && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => {
              onChange("");
              setLastKb(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-avora-border bg-avora-bg hover:border-red-500/40 hover:text-red-300 px-3 py-2 text-xs text-zinc-400 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Quitar</span>
          </button>
        )}
      </div>

      {lastKb !== null && value && (
        <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>1200x630 • {lastKb} KB • Optimizada para carga rápida en WhatsApp móvil</span>
        </div>
      )}

      {uploadError && (
        <p className="rounded-lg border border-red-500/40 bg-red-950/30 px-2.5 py-1.5 text-[11px] text-red-200">
          {uploadError}
        </p>
      )}

      {showManualUrl && (
        <input
          type="url"
          placeholder="https://.../flyer.jpg"
          value={value}
          onChange={(e) => {
            setLastKb(null);
            onChange(e.target.value);
          }}
          className="w-full rounded-lg border border-avora-border bg-avora-bg px-3 py-2 text-xs text-white focus:border-violet-500 focus:outline-none"
        />
      )}

      {/* Live WhatsApp Mobile Link Card Preview */}
      {value && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/90 overflow-hidden max-w-sm">
          <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-zinc-800/80 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            <Smartphone className="w-3 h-3 text-emerald-400" />
            <span>Así se verá al compartirlo en WhatsApp</span>
          </div>
          <div className="aspect-[1200/630] w-full bg-zinc-900 overflow-hidden relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt="Vista previa de flyer en WhatsApp"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-2.5 bg-zinc-900/90 space-y-0.5 border-t border-zinc-800/80">
            <p className="text-xs font-semibold text-white truncate">
              {previewTitle || "Título del evento"}
            </p>
            {previewDescription && (
              <p className="text-[11px] text-zinc-400 line-clamp-2">{previewDescription}</p>
            )}
            {previewDomain && (
              <p className="text-[10px] font-mono text-zinc-500 truncate pt-0.5">
                {previewDomain}
              </p>
            )}
          </div>
        </div>
      )}

      {!value && (
        <p className="text-[11px] text-zinc-500 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <span>
            Si subís un flyer vertical (9:16 de historia), se centra con fondo blur oscuro para no recortar caras ni horarios.
          </span>
        </p>
      )}
    </div>
  );
}
