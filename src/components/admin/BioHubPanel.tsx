"use client";

import React, { useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { BioProfileAvora, GuestlistAvora, LinkAvora } from "@/types/avora";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface Props {
  profile: BioProfileAvora;
  links: LinkAvora[];
  guestlists: GuestlistAvora[];
  onRefresh: () => void;
}

function canvasToSquareAvatarBlob(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 400;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("No se pudo inicializar el editor de imagen.");

        const scale = Math.max(size / img.width, size / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const drawX = (size - drawW) / 2;
        const drawY = (size - drawH) / 2;
        ctx.drawImage(img, drawX, drawY, drawW, drawH);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (blob) resolve(blob);
            else reject(new Error("No se pudo comprimir la foto de perfil."));
          },
          "image/jpeg",
          0.86
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Archivo de imagen inválido. Usá JPG, PNG o WebP."));
    };
    img.src = objectUrl;
  });
}

export default function BioHubPanel({ profile, links, guestlists, onRefresh }: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [displayName, setDisplayName] = useState(profile.display_name);
  const [roleBadge, setRoleBadge] = useState(profile.role_badge);
  const [bioSubtitle, setBioSubtitle] = useState(profile.bio_subtitle);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url || "");
  const [instagramHandle, setInstagramHandle] = useState(profile.instagram_handle);
  const [whatsappPhone, setWhatsappPhone] = useState(profile.whatsapp_phone);
  const [whatsappCtaLabel, setWhatsappCtaLabel] = useState(profile.whatsapp_cta_label);
  const [whatsappPrefill, setWhatsappPrefill] = useState(profile.whatsapp_prefill_message);
  const [showGroupCard, setShowGroupCard] = useState(profile.show_group_card);
  const [groupCardTitle, setGroupCardTitle] = useState(profile.group_card_title);
  const [groupCardSubtitle, setGroupCardSubtitle] = useState(profile.group_card_subtitle);
  const [producers, setProducers] = useState<string[]>(
    profile.producers?.length ? profile.producers : ["Circus", "The Stable"]
  );
  const [newProducer, setNewProducer] = useState("");

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleCopyBioUrl = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/ian`);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const blob = await canvasToSquareAvatarBlob(file);
      const uniquePart =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID().slice(0, 8)
          : Math.random().toString(36).slice(2, 10);
      const path = `avatars/${Date.now()}-${uniquePart}.jpg`;

      const supabase = createSupabaseBrowserClient();
      const { error: uploadErr } = await supabase.storage
        .from("avora-media")
        .upload(path, blob, {
          contentType: "image/jpeg",
          cacheControl: "31536000",
          upsert: false,
        });

      if (uploadErr) throw uploadErr;

      const { data: pub } = supabase.storage.from("avora-media").getPublicUrl(path);
      setAvatarUrl(pub.publicUrl);
      setFeedback({
        ok: true,
        msg: "Foto de perfil optimizada. Recordá apretar 'Guardar Perfil' para publicarla en /ian.",
      });
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : "No se pudo subir la foto de perfil.",
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleAddProducer = () => {
    const clean = newProducer.trim();
    if (!clean) return;
    if (!producers.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      setProducers((prev) => [...prev, clean]);
    }
    setNewProducer("");
  };

  const handleRemoveProducer = (target: string) => {
    setProducers((prev) => prev.filter((p) => p !== target));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const cleanIg = instagramHandle.trim().replace(/^@+/, "");
      const { error } = await supabase
        .from("bio_profile_avora")
        .update({
          display_name: displayName.trim() || "Ian Fernández",
          role_badge: roleBadge.trim() || "PR Oficial",
          bio_subtitle: bioSubtitle.trim(),
          avatar_url: avatarUrl.trim() || null,
          instagram_handle: cleanIg || "ianfernandezzz",
          whatsapp_phone: whatsappPhone.trim() || "5492216059050",
          whatsapp_cta_label: whatsappCtaLabel.trim() || "Mesas VIP & Consultas",
          whatsapp_prefill_message: whatsappPrefill.trim(),
          show_group_card: showGroupCard,
          group_card_title: groupCardTitle.trim() || "Grupo Oficial de Difusión",
          group_card_subtitle: groupCardSubtitle.trim(),
          producers,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);

      if (error) throw error;
      setFeedback({
        ok: true,
        msg: "Perfil de /ian actualizado y publicado en vivo.",
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : "No se pudo guardar el perfil.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleLink = async (
    link: LinkAvora,
    patch: Partial<Pick<LinkAvora, "show_in_bio" | "is_featured_bio" | "producer">>
  ) => {
    setTogglingId(`link-${link.id}`);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase
        .from("links_avora")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", link.id);
      onRefresh();
    } finally {
      setTogglingId(null);
    }
  };

  const handleQuickToggleGuestlist = async (
    list: GuestlistAvora,
    patch: Partial<Pick<GuestlistAvora, "show_in_bio" | "is_featured_bio" | "producer">>
  ) => {
    setTogglingId(`list-${list.id}`);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase
        .from("guestlists_avora")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", list.id);
      onRefresh();
    } finally {
      setTogglingId(null);
    }
  };

  const activeLinks = links.filter((l) => l.is_active);
  const activeGuestlists = guestlists.filter((g) => g.is_open && g.status === "active");

  return (
    <div className="space-y-6">
      {/* Top Public Bio-Hub Banner */}
      <div className="rounded-2xl border border-violet-500/35 bg-gradient-to-r from-violet-950/35 via-avora-surface to-cyan-950/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-300">
            <Sparkles className="w-4 h-4 text-violet-400" />
            <span>Link Principal para Instagram & WhatsApp</span>
          </div>
          <h2 className="text-lg font-bold text-white">Hub Público de Ian Fernández (/ian)</h2>
          <p className="text-xs text-zinc-400">
            Reemplaza a Linktree con tu estética propia, filtros por productora, captura de leads y
            seguimiento de clics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyBioUrl}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2.5 text-xs font-semibold text-white transition-colors"
          >
            {copiedUrl ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Link Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar /ian</span>
              </>
            )}
          </button>

          <a
            href="/ian"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-avora-border bg-avora-bg hover:bg-zinc-900 px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Abrir /ian</span>
          </a>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs ${
            feedback.ok
              ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-200"
              : "border-red-500/40 bg-red-950/30 text-red-200"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left Column: Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-3 rounded-2xl border border-avora-border bg-avora-surface p-5 space-y-5 text-xs"
        >
          <h3 className="text-sm font-bold text-white border-b border-avora-border pb-3">
            Perfil, Foto y Botones de Contacto
          </h3>

          {/* Avatar Uploader */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="w-20 h-20 rounded-full border-2 border-violet-500/50 bg-avora-bg overflow-hidden flex items-center justify-center shrink-0">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <span className="text-lg font-bold text-violet-300">IF</span>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarUpload}
              className="hidden"
            />

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 hover:bg-violet-500/25 disabled:opacity-50 px-3.5 py-2 font-semibold text-violet-200 transition-colors"
                >
                  {uploadingAvatar ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Subiendo...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>{avatarUrl ? "Cambiar Foto" : "Subir Foto de Perfil"}</span>
                    </>
                  )}
                </button>

                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl("")}
                    className="inline-flex items-center gap-1 rounded-xl border border-avora-border bg-avora-bg hover:border-red-500/40 hover:text-red-300 px-3 py-2 text-zinc-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Quitar</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-zinc-500">
                Se recorta automáticamente en formato cuadrado 400x400 px liviano.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                Nombre Público
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-avora-border bg-avora-bg px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                Etiqueta Superior
              </label>
              <input
                type="text"
                value={roleBadge}
                onChange={(e) => setRoleBadge(e.target.value)}
                placeholder="PR Oficial"
                className="w-full rounded-xl border border-avora-border bg-avora-bg px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                Bio / Subtítulo
              </label>
              <input
                type="text"
                value={bioSubtitle}
                onChange={(e) => setBioSubtitle(e.target.value)}
                placeholder="Circus • The Stable • La Plata"
                className="w-full rounded-xl border border-avora-border bg-avora-bg px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                Instagram (@usuario)
              </label>
              <input
                type="text"
                value={instagramHandle}
                onChange={(e) => setInstagramHandle(e.target.value)}
                placeholder="ianfernandezzz"
                className="w-full rounded-xl border border-avora-border bg-avora-bg px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                WhatsApp Directo
              </label>
              <input
                type="text"
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                placeholder="5492216059050"
                className="w-full rounded-xl border border-avora-border bg-avora-bg px-3.5 py-2.5 text-sm font-mono text-white focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                Texto Botón WhatsApp
              </label>
              <input
                type="text"
                value={whatsappCtaLabel}
                onChange={(e) => setWhatsappCtaLabel(e.target.value)}
                className="w-full rounded-xl border border-avora-border bg-avora-bg px-3.5 py-2.5 text-xs text-white focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                Mensaje Pre-armado WhatsApp
              </label>
              <input
                type="text"
                value={whatsappPrefill}
                onChange={(e) => setWhatsappPrefill(e.target.value)}
                className="w-full rounded-xl border border-avora-border bg-avora-bg px-3.5 py-2.5 text-xs text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Group Card Config */}
          <div className="rounded-xl border border-avora-border bg-avora-bg/60 p-3.5 space-y-3">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showGroupCard}
                onChange={(e) => setShowGroupCard(e.target.checked)}
                className="rounded border-zinc-700 bg-zinc-900 text-emerald-500"
              />
              <span className="font-semibold text-zinc-200">
                Mostrar tarjeta destacada de acceso al Grupo Oficial (/unirse)
              </span>
            </label>

            {showGroupCard && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-zinc-400 mb-1">Título tarjeta grupo</label>
                  <input
                    type="text"
                    value={groupCardTitle}
                    onChange={(e) => setGroupCardTitle(e.target.value)}
                    className="w-full rounded-lg border border-avora-border bg-avora-bg px-3 py-2 text-xs text-white focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Subtítulo tarjeta grupo</label>
                  <input
                    type="text"
                    value={groupCardSubtitle}
                    onChange={(e) => setGroupCardSubtitle(e.target.value)}
                    className="w-full rounded-lg border border-avora-border bg-avora-bg px-3 py-2 text-xs text-white focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Producers / Filter Chips */}
          <div className="rounded-xl border border-avora-border bg-avora-bg/60 p-3.5 space-y-3">
            <div>
              <p className="font-semibold uppercase tracking-wider text-zinc-300">
                Productoras / Filtros en /ian
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Se muestran como botones de filtro arriba de los eventos.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {producers.map((prod) => (
                <span
                  key={prod}
                  className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/35 bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-200"
                >
                  <span>{prod}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveProducer(prod)}
                    className="text-violet-300 hover:text-white"
                    title={`Quitar ${prod}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newProducer}
                onChange={(e) => setNewProducer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddProducer();
                  }
                }}
                placeholder="Agregar productora o ciclo..."
                className="flex-1 rounded-lg border border-avora-border bg-avora-bg px-3 py-2 text-xs text-white focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddProducer}
                className="inline-flex items-center gap-1 rounded-lg border border-avora-border bg-avora-surface hover:bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar</span>
              </button>
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-avora-border">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500 disabled:opacity-50 px-5 py-2.5 text-xs font-semibold text-white transition-all"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "Guardando..." : "Guardar Perfil"}</span>
            </button>
          </div>
        </form>

        {/* Right Column: Quick Bio Event Manager */}
        <div className="lg:col-span-2 rounded-2xl border border-avora-border bg-avora-surface p-5 space-y-4">
          <div className="border-b border-avora-border pb-3">
            <h3 className="text-sm font-bold text-white">Eventos y Listas en /ian</h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Activá o destacá en 1 clic lo que se muestra en tu perfil público.
            </p>
          </div>

          {activeLinks.length === 0 && activeGuestlists.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-xs font-medium text-zinc-300">
                No hay links ni listas activas todavía
              </p>
              <p className="text-[11px] text-zinc-500">
                Creá tus fechas en &quot;Links de Compra&quot; o &quot;Listas / Free&quot; y van a
                aparecer automáticamente acá y en /ian.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
              {activeGuestlists.map((g) => {
                const busy = togglingId === `list-${g.id}`;
                return (
                  <div
                    key={g.id}
                    className="rounded-xl border border-avora-border bg-avora-bg/70 p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-block rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 mb-1">
                          Lista Free
                        </span>
                        <p className="font-semibold text-white truncate">{g.title}</p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleQuickToggleGuestlist(g, {
                              is_featured_bio: !g.is_featured_bio,
                            })
                          }
                          title={g.is_featured_bio ? "Quitar destacado" : "Destacar arriba en /ian"}
                          className={`rounded-lg border p-1.5 transition-colors ${
                            g.is_featured_bio
                              ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                              : "border-avora-border bg-avora-surface text-zinc-500 hover:text-zinc-200"
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleQuickToggleGuestlist(g, { show_in_bio: !g.show_in_bio })
                          }
                          title={g.show_in_bio ? "Ocultar de /ian" : "Mostrar en /ian"}
                          className={`rounded-lg border p-1.5 transition-colors ${
                            g.show_in_bio
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                              : "border-avora-border bg-avora-surface text-zinc-500 hover:text-zinc-200"
                          }`}
                        >
                          {g.show_in_bio ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <select
                      value={g.producer || ""}
                      disabled={busy}
                      onChange={(e) =>
                        handleQuickToggleGuestlist(g, {
                          producer: e.target.value || null,
                        })
                      }
                      className="w-full rounded-lg border border-avora-border bg-avora-surface px-2.5 py-1.5 text-[11px] text-zinc-200 focus:border-violet-500 focus:outline-none"
                    >
                      <option value="">Sin productora asignada</option>
                      {producers.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}

              {activeLinks.map((l) => {
                const busy = togglingId === `link-${l.id}`;
                return (
                  <div
                    key={l.id}
                    className="rounded-xl border border-avora-border bg-avora-bg/70 p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-block rounded bg-violet-500/15 border border-violet-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-violet-300 mb-1">
                          Link /go/{l.slug}
                        </span>
                        <p className="font-semibold text-white truncate">{l.title}</p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleQuickToggleLink(l, {
                              is_featured_bio: !l.is_featured_bio,
                            })
                          }
                          title={l.is_featured_bio ? "Quitar destacado" : "Destacar arriba en /ian"}
                          className={`rounded-lg border p-1.5 transition-colors ${
                            l.is_featured_bio
                              ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                              : "border-avora-border bg-avora-surface text-zinc-500 hover:text-zinc-200"
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleQuickToggleLink(l, { show_in_bio: !l.show_in_bio })
                          }
                          title={l.show_in_bio ? "Ocultar de /ian" : "Mostrar en /ian"}
                          className={`rounded-lg border p-1.5 transition-colors ${
                            l.show_in_bio
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                              : "border-avora-border bg-avora-surface text-zinc-500 hover:text-zinc-200"
                          }`}
                        >
                          {l.show_in_bio ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <select
                      value={l.producer || ""}
                      disabled={busy}
                      onChange={(e) =>
                        handleQuickToggleLink(l, {
                          producer: e.target.value || null,
                        })
                      }
                      className="w-full rounded-lg border border-avora-border bg-avora-surface px-2.5 py-1.5 text-[11px] text-zinc-200 focus:border-violet-500 focus:outline-none"
                    >
                      <option value="">Sin productora asignada</option>
                      {producers.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
