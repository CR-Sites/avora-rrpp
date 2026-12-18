"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  MapPin,
  Search,
  Share2,
  Ticket,
  Users,
} from "lucide-react";
import type { PublicBioHubData } from "@/types/avora";
import { formatArEventBadge } from "@/lib/datetime";
import {
  buildInstagramUrl,
  buildWaMeMessageUrl,
  detectTicketingPlatform,
} from "@/lib/telemetry";
import { InstagramSvg, WhatsAppSvg } from "./AvoraIcons";

interface Props {
  data: PublicBioHubData;
}

interface UnifiedBioEvent {
  uid: string;
  kind: "ticket" | "guestlist";
  title: string;
  subtitle: string | null;
  href: string;
  imageUrl: string | null;
  producer: string | null;
  venue: string | null;
  eventDate: string | null;
  tagLabel: string | null;
  platformBadge: string;
  spotsText: string | null;
  isFeatured: boolean;
  sortOrder: number;
}

function getInitials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function PublicBioHub({ data }: Props) {
  const { profile, is_group_open, links, guestlists } = data;

  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedShare, setCopiedShare] = useState(false);

  const allItems = useMemo<UnifiedBioEvent[]>(() => {
    const ticketItems: UnifiedBioEvent[] = links.map((l) => ({
      uid: `link-${l.id}`,
      kind: "ticket",
      title: l.og_title || l.title,
      subtitle: l.og_description || l.event_name || null,
      href: `/go/${l.slug}?src=bio`,
      imageUrl: l.og_image_url || null,
      producer: l.producer || null,
      venue: l.venue || null,
      eventDate: l.event_date || null,
      tagLabel: l.tag_label || null,
      platformBadge: detectTicketingPlatform(l.target_url),
      spotsText: null,
      isFeatured: Boolean(l.is_featured_bio),
      sortOrder: l.bio_sort_order ?? 0,
    }));

    const guestlistItems: UnifiedBioEvent[] = guestlists.map((g) => {
      const womenRem =
        g.women_cap !== null ? Math.max(0, g.women_cap - g.women_count) : null;
      const menRem =
        g.men_cap !== null ? Math.max(0, g.men_cap - g.men_count) : null;
      let spotsText: string | null = null;
      if (womenRem !== null && menRem !== null) {
        spotsText = `${womenRem + menRem} lugares disponibles`;
      } else if (womenRem !== null) {
        spotsText = `${womenRem} lugares free`;
      } else if (menRem !== null) {
        spotsText = `${menRem} lugares disponibles`;
      }

      return {
        uid: `list-${g.id}`,
        kind: "guestlist",
        title: g.title,
        subtitle: `${g.women_label} / ${g.men_label}`,
        href: `/lista/${g.slug}`,
        imageUrl: g.og_image_url || null,
        producer: g.producer || null,
        venue: g.venue || null,
        eventDate: g.event_date || null,
        tagLabel: "Lista Free",
        platformBadge: "Lista Free",
        spotsText,
        isFeatured: Boolean(g.is_featured_bio),
        sortOrder: 0,
      };
    });

    return [...ticketItems, ...guestlistItems].sort((a, b) => {
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      if (a.eventDate && b.eventDate && a.eventDate !== b.eventDate) {
        return a.eventDate.localeCompare(b.eventDate);
      }
      if (a.eventDate && !b.eventDate) return -1;
      if (!a.eventDate && b.eventDate) return 1;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.kind === "guestlist" && b.kind !== "guestlist" ? -1 : 0;
    });
  }, [links, guestlists]);

  const filterTabs = useMemo(() => {
    const baseProducers = Array.isArray(profile.producers) ? profile.producers : [];
    const dynamicProducers = allItems
      .map((i) => i.producer)
      .filter((p): p is string => Boolean(p && p.trim().length > 0));
    const uniqueProducers = Array.from(
      new Set([...baseProducers, ...dynamicProducers].map((p) => p.trim()).filter(Boolean))
    );

    const tabs: Array<{ id: string; label: string }> = [{ id: "all", label: "Todos" }];
    if (guestlists.length > 0) {
      tabs.push({ id: "__guestlists__", label: "Listas Free" });
    }
    for (const prod of uniqueProducers) {
      tabs.push({ id: prod, label: prod });
    }
    return tabs;
  }, [profile.producers, allItems, guestlists.length]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (activeFilter === "__guestlists__" && item.kind !== "guestlist") return false;
      if (
        activeFilter !== "all" &&
        activeFilter !== "__guestlists__" &&
        (item.producer || "").toLowerCase() !== activeFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.subtitle || "").toLowerCase().includes(q) ||
        (item.venue || "").toLowerCase().includes(q) ||
        (item.producer || "").toLowerCase().includes(q) ||
        (item.tagLabel || "").toLowerCase().includes(q)
      );
    });
  }, [allItems, activeFilter, searchQuery]);

  const heroItem = useMemo(() => {
    if (activeFilter !== "all" || searchQuery.trim().length > 0) return null;
    if (allItems.length === 0) return null;
    return allItems[0];
  }, [allItems, activeFilter, searchQuery]);

  const listItems = useMemo(() => {
    if (!heroItem) return filteredItems;
    return filteredItems.filter((i) => i.uid !== heroItem.uid);
  }, [filteredItems, heroItem]);

  const handleShareProfile = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (!url) return;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: profile.display_name,
          text: profile.bio_subtitle,
          url,
        });
        return;
      }
    } catch {
      // Fallback to clipboard copy if dismissed or unsupported
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const waVipUrl = buildWaMeMessageUrl(
    profile.whatsapp_phone,
    profile.whatsapp_prefill_message
  );
  const igUrl = buildInstagramUrl(profile.instagram_handle);
  const cleanIgLabel = `@${profile.instagram_handle.replace(/^@+/, "")}`;

  return (
    <main className="min-h-screen bg-[#09090b] bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.045),transparent_55%)] text-white font-sans px-4 pt-6 pb-16">
      <div className="w-full max-w-[520px] mx-auto space-y-5">
        {/* Top Minimal Utility Row */}
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={handleShareProfile}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#111113] hover:border-white/25 hover:bg-[#161619] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white transition-colors"
          >
            {copiedShare ? (
              <>
                <Check className="w-3.5 h-3.5 text-white" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 text-zinc-400" />
                <span>Compartir</span>
              </>
            )}
          </button>
        </div>

        {/* Sober Profile Header */}
        <section className="flex flex-col items-center text-center pt-1 pb-1">
          <div className="w-[88px] h-[88px] rounded-full border border-white/15 bg-[#141417] overflow-hidden flex items-center justify-center mb-4">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatar_url}
                alt={profile.display_name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xl font-semibold tracking-tight text-zinc-200">
                {getInitials(profile.display_name)}
              </span>
            )}
          </div>

          <h1 className="text-[22px] sm:text-2xl font-semibold tracking-tight text-white">
            {profile.display_name}
          </h1>

          <p className="mt-1.5 text-[11px] uppercase tracking-[0.14em] text-zinc-400 font-medium">
            {profile.bio_subtitle}
          </p>

          {/* Primary Contact Action Row */}
          <div className="grid grid-cols-2 gap-2.5 w-full mt-5">
            <a
              href={igUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-[#111113] hover:border-white/25 hover:bg-[#161619] px-3.5 py-3 text-xs font-medium text-zinc-200 hover:text-white transition-all"
            >
              <InstagramSvg className="w-4 h-4 text-zinc-400 group-hover:text-white transition-colors shrink-0" />
              <span className="truncate">{cleanIgLabel}</span>
            </a>

            <a
              href={waVipUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-[#111113] hover:border-white/25 hover:bg-[#161619] px-3.5 py-3 text-xs font-medium text-zinc-200 hover:text-white transition-all"
            >
              <WhatsAppSvg className="w-4 h-4 text-zinc-400 group-hover:text-white transition-colors shrink-0" />
              <span className="truncate">
                {profile.whatsapp_cta_label || "Mesas VIP & Consultas"}
              </span>
            </a>
          </div>
        </section>

        {/* Official WhatsApp Diffusion Group Card -> /unirse */}
        {profile.show_group_card && is_group_open && (
          <Link
            href="/unirse"
            className="group block rounded-2xl border border-white/10 bg-[#111113] hover:border-white/25 hover:bg-[#161619] p-4 transition-all"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl border border-white/10 bg-white/[0.05] flex items-center justify-center text-white shrink-0">
                  <WhatsAppSvg className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {profile.group_card_title || "Grupo Oficial de Difusión"}
                  </p>
                  <p className="text-xs text-zinc-400 line-clamp-2 mt-0.5 leading-relaxed">
                    {profile.group_card_subtitle}
                  </p>
                </div>
              </div>

              <span className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-white group-hover:bg-zinc-200 text-zinc-950 font-semibold px-3.5 py-2 text-xs transition-colors">
                <span>Unirme</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>
        )}

        {/* Featured Hero Spotlight Card */}
        {heroItem && (
          <section className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                {heroItem.isFeatured ? "Evento Destacado" : "Próxima Fecha"}
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                {heroItem.platformBadge}
              </span>
            </div>

            <Link
              href={heroItem.href}
              className="group block rounded-2xl border border-white/12 bg-[#111113] hover:border-white/30 overflow-hidden transition-all"
            >
              {heroItem.imageUrl && (
                <div className="aspect-[1200/630] w-full bg-zinc-950 overflow-hidden relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={heroItem.imageUrl}
                    alt={heroItem.title}
                    className="w-full h-full object-cover group-hover:scale-[1.015] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111113] via-transparent to-transparent opacity-70" />
                </div>
              )}

              <div className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const badge = formatArEventBadge(heroItem.eventDate);
                    if (!badge) return null;
                    return (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-white/[0.07] border border-white/10 px-2.5 py-1 text-[11px] font-mono font-medium text-zinc-200">
                        <Calendar className="w-3 h-3 text-zinc-400" />
                        <span>{badge.full}</span>
                      </span>
                    );
                  })()}

                  {heroItem.producer && (
                    <span className="inline-flex items-center rounded-lg bg-white/[0.06] border border-white/10 px-2.5 py-1 text-[11px] font-medium text-zinc-300">
                      {heroItem.producer}
                    </span>
                  )}

                  {heroItem.tagLabel && (
                    <span className="inline-flex items-center rounded-lg border border-white/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      {heroItem.tagLabel}
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-white leading-snug">
                    {heroItem.title}
                  </h2>
                  {heroItem.venue && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-zinc-400">
                      <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <span>{heroItem.venue}</span>
                    </p>
                  )}
                  {!heroItem.venue && heroItem.subtitle && (
                    <p className="mt-1 text-xs text-zinc-400 line-clamp-2">{heroItem.subtitle}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-zinc-400">
                    {heroItem.spotsText
                      ? heroItem.spotsText
                      : heroItem.kind === "guestlist"
                      ? "Registro rápido en lista"
                      : `Acceso vía ${heroItem.platformBadge}`}
                  </span>

                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-white group-hover:bg-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors">
                    {heroItem.kind === "guestlist" ? (
                      <Users className="w-3.5 h-3.5" />
                    ) : (
                      <Ticket className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {heroItem.kind === "guestlist" ? "Anotarme en Lista" : "Sacar Entrada"}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          </section>
        )}

        {/* Filter Chips + Optional Search */}
        {allItems.length > 0 && (
          <section className="space-y-3 pt-1">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {filterTabs.map((tab) => {
                const selected = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFilter(tab.id)}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      selected
                        ? "bg-white text-zinc-950"
                        : "border border-white/10 bg-[#111113] text-zinc-400 hover:text-white hover:border-white/25"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {allItems.length > 5 && (
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar DJ, fecha o lugar..."
                  className="w-full rounded-xl border border-white/10 bg-[#111113] pl-9 pr-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-white/30 focus:outline-none"
                />
              </div>
            )}
          </section>
        )}

        {/* Chronological Event Cards List or Clean Editorial Empty State */}
        {allItems.length === 0 ? (
          <section className="rounded-2xl border border-white/[0.07] bg-[#111113]/70 px-5 py-6 text-center space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
              Próximas fechas
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-sm mx-auto">
              Sin fechas cargadas por el momento. Las próximas fechas se anuncian primero en el
              grupo.
            </p>
          </section>
        ) : listItems.length === 0 && !heroItem ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#111113] p-6 text-center space-y-2">
            <p className="text-sm font-medium text-zinc-300">
              No hay fechas para este filtro todavía
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveFilter("all");
                setSearchQuery("");
              }}
              className="text-xs font-semibold text-white hover:underline"
            >
              Ver todas las fechas
            </button>
          </div>
        ) : (
          <section className="space-y-2.5">
            {listItems.map((item) => {
              const badge = formatArEventBadge(item.eventDate);
              return (
                <Link
                  key={item.uid}
                  href={item.href}
                  className="group flex items-center gap-3.5 rounded-2xl border border-white/[0.08] bg-[#111113] hover:border-white/25 hover:bg-[#161619] p-3 transition-all"
                >
                  {/* Left: Flyer thumbnail OR monochrome calendar tile */}
                  <div className="w-16 h-16 rounded-xl overflow-hidden border border-white/10 bg-white/[0.03] shrink-0 flex items-center justify-center">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : badge ? (
                      <div className="flex flex-col items-center justify-center leading-none text-center">
                        <span className="text-[10px] font-mono uppercase text-zinc-400">
                          {badge.weekday}
                        </span>
                        <span className="text-lg font-semibold font-mono text-white my-0.5">
                          {badge.day}
                        </span>
                        <span className="text-[10px] font-mono uppercase text-zinc-400">
                          {badge.month}
                        </span>
                      </div>
                    ) : item.kind === "guestlist" ? (
                      <Users className="w-5 h-5 text-zinc-300" />
                    ) : (
                      <Ticket className="w-5 h-5 text-zinc-300" />
                    )}
                  </div>

                  {/* Middle: Event info */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {badge && (
                        <span className="font-mono text-[10px] font-medium text-zinc-300">
                          {badge.full}
                        </span>
                      )}
                      {badge && (item.producer || item.tagLabel) && (
                        <span className="text-zinc-600 text-[10px]">•</span>
                      )}
                      {item.producer && (
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                          {item.producer}
                        </span>
                      )}
                      {item.tagLabel && item.kind !== "guestlist" && (
                        <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-zinc-300">
                          {item.tagLabel}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-semibold text-white leading-snug truncate">
                      {item.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                      {item.venue && (
                        <span className="inline-flex items-center gap-1 truncate max-w-[170px]">
                          <MapPin className="w-3 h-3 text-zinc-500 shrink-0" />
                          <span className="truncate">{item.venue}</span>
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          item.kind === "guestlist"
                            ? "bg-white text-zinc-950"
                            : "bg-white/[0.07] text-zinc-300 border border-white/10"
                        }`}
                      >
                        {item.platformBadge}
                      </span>
                    </div>
                  </div>

                  {/* Right chevron */}
                  <div className="w-8 h-8 rounded-xl border border-white/10 bg-white/[0.03] group-hover:border-white/25 group-hover:text-white flex items-center justify-center text-zinc-400 shrink-0 transition-colors">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                </Link>
              );
            })}
          </section>
        )}
      </div>
    </main>
  );
}
