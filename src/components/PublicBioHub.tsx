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
  Sparkles,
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
import {
  InstagramSvg,
  SonicPulseSvg,
  VerifiedBadgeSvg,
  WhatsAppSvg,
} from "./AvoraIcons";

interface Props {
  data: PublicBioHubData;
}

interface UnifiedBioEvent {
  uid: string;
  kind: "ticket" | "guestlist";
  title: string;
  subtitle: string | null;
  href: string;
  isExternal: boolean;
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
      isExternal: false,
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
        isExternal: false,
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
      // Fallback to clipboard copy if user dismissed or share unsupported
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
    <main className="avora-mesh min-h-screen px-4 pt-5 pb-14">
      <div className="w-full max-w-[540px] mx-auto space-y-5">
        {/* Top Floating Utility Row */}
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-950/30 backdrop-blur-md px-3 py-1">
            <SonicPulseSvg className="w-3.5 h-3.5 text-violet-400" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-violet-200">
              {profile.role_badge || "PR Oficial"}
            </span>
          </div>

          <button
            type="button"
            onClick={handleShareProfile}
            className="inline-flex items-center gap-1.5 rounded-full border border-avora-border bg-avora-surface/80 hover:bg-zinc-900 backdrop-blur-md px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors"
          >
            {copiedShare ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copiado</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>Compartir</span>
              </>
            )}
          </button>
        </div>

        {/* Profile Hero Header */}
        <section className="flex flex-col items-center text-center pt-1 pb-1">
          <div className="relative mb-3.5">
            <div className="absolute -inset-1 rounded-full bg-gradient-to-tr from-violet-600 via-cyan-500 to-violet-400 opacity-75 blur-sm" />
            <div className="relative w-24 h-24 rounded-full p-[2.5px] bg-gradient-to-tr from-violet-500 via-cyan-400 to-violet-500">
              <div className="w-full h-full rounded-full overflow-hidden bg-zinc-950 flex items-center justify-center">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatar_url}
                    alt={profile.display_name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-2xl font-bold tracking-tight bg-gradient-to-br from-violet-300 to-cyan-300 bg-clip-text text-transparent">
                    {getInitials(profile.display_name)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5">
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-white">
              {profile.display_name}
            </h1>
            <VerifiedBadgeSvg className="w-5 h-5 shrink-0" />
          </div>

          <p className="mt-1 text-sm text-zinc-400 font-medium tracking-wide">
            {profile.bio_subtitle}
          </p>

          {/* Primary Contact Action Row */}
          <div className="grid grid-cols-2 gap-2.5 w-full mt-5">
            <a
              href={igUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-center gap-2 rounded-2xl border border-avora-border bg-avora-surface/85 hover:border-violet-500/50 hover:bg-zinc-900/90 backdrop-blur-md px-3.5 py-3 text-xs font-semibold text-zinc-100 transition-all"
            >
              <InstagramSvg className="w-4 h-4 text-violet-400 group-hover:scale-110 transition-transform" />
              <span className="truncate">{cleanIgLabel}</span>
            </a>

            <a
              href={waVipUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-950/25 hover:border-emerald-400/60 hover:bg-emerald-950/40 backdrop-blur-md px-3.5 py-3 text-xs font-semibold text-emerald-200 transition-all"
            >
              <WhatsAppSvg className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
              <span className="truncate">
                {profile.whatsapp_cta_label || "Mesas VIP & Consultas"}
              </span>
            </a>
          </div>
        </section>

        {/* Official WhatsApp Diffusion Group Card -> routes via /unirse CRM gate */}
        {profile.show_group_card && is_group_open && (
          <Link
            href="/unirse"
            className="group block rounded-2xl border border-emerald-500/35 bg-gradient-to-r from-emerald-950/45 via-avora-surface/95 to-cyan-950/35 hover:border-emerald-400/60 p-4 transition-all shadow-lg shadow-black/40"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400 shrink-0">
                  <WhatsAppSvg className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-white truncate">
                      {profile.group_card_title || "Grupo Oficial de Difusión"}
                    </p>
                  </div>
                  <p className="text-xs text-zinc-400 line-clamp-2 mt-0.5 leading-relaxed">
                    {profile.group_card_subtitle}
                  </p>
                </div>
              </div>

              <span className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-emerald-500 group-hover:bg-emerald-400 text-zinc-950 font-bold px-3 py-2 text-xs transition-colors">
                <span>Unirme</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>
        )}

        {/* Featured Hero Spotlight Card */}
        {heroItem && (
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                <span>{heroItem.isFeatured ? "Evento Destacado" : "Próxima Fecha"}</span>
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                {heroItem.platformBadge}
              </span>
            </div>

            <Link
              href={heroItem.href}
              className="group block rounded-2xl border border-violet-500/40 bg-avora-surface/95 hover:border-cyan-400/60 overflow-hidden shadow-2xl shadow-black/60 transition-all"
            >
              {heroItem.imageUrl && (
                <div className="aspect-[1200/630] w-full bg-zinc-950 overflow-hidden relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={heroItem.imageUrl}
                    alt={heroItem.title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-avora-surface via-transparent to-transparent opacity-80" />
                </div>
              )}

              <div className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const badge = formatArEventBadge(heroItem.eventDate);
                    if (!badge) return null;
                    return (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/15 border border-cyan-500/35 px-2.5 py-1 text-[11px] font-mono font-semibold text-cyan-300">
                        <Calendar className="w-3 h-3" />
                        <span>{badge.full}</span>
                      </span>
                    );
                  })()}

                  {heroItem.producer && (
                    <span className="inline-flex items-center rounded-lg bg-violet-500/15 border border-violet-500/30 px-2.5 py-1 text-[11px] font-semibold text-violet-200">
                      {heroItem.producer}
                    </span>
                  )}

                  {heroItem.tagLabel && (
                    <span className="inline-flex items-center rounded-lg bg-zinc-800 border border-zinc-700 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-200">
                      {heroItem.tagLabel}
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-white leading-snug group-hover:text-cyan-200 transition-colors">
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
                      : `Acceso oficial vía ${heroItem.platformBadge}`}
                  </span>

                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 group-hover:from-violet-500 group-hover:to-cyan-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-violet-600/20 transition-all">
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
                        ? "bg-gradient-to-r from-violet-600 to-cyan-600 text-white shadow-sm"
                        : "border border-avora-border bg-avora-surface/80 text-zinc-400 hover:text-white"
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
                  className="w-full rounded-xl border border-avora-border bg-avora-surface/85 pl-9 pr-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
                />
              </div>
            )}
          </section>
        )}

        {/* Chronological Event Cards List */}
        {allItems.length === 0 ? (
          <section className="rounded-2xl border border-avora-border bg-avora-surface/90 backdrop-blur-xl p-6 text-center space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center mx-auto text-violet-300">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-white">
                Próximas fechas en preparación
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed max-w-sm mx-auto">
                Unite al grupo oficial o escribime directo por WhatsApp para enterarte antes que
                nadie de preventas, listas free y mesas VIP.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              {is_group_open && (
                <Link
                  href="/unirse"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500 py-2.5 px-4 text-xs font-semibold text-white transition-all"
                >
                  <WhatsAppSvg className="w-4 h-4" />
                  <span>Entrar al Grupo</span>
                </Link>
              )}
              <a
                href={waVipUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-avora-border bg-avora-bg hover:bg-zinc-900 py-2.5 px-4 text-xs font-semibold text-zinc-200 transition-colors"
              >
                <span>Consultar por WhatsApp</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </section>
        ) : listItems.length === 0 && !heroItem ? (
          <div className="rounded-2xl border border-avora-border bg-avora-surface/80 p-6 text-center space-y-2">
            <p className="text-sm font-medium text-zinc-300">
              No hay fechas para este filtro todavía
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveFilter("all");
                setSearchQuery("");
              }}
              className="text-xs font-semibold text-cyan-400 hover:underline"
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
                  className="group flex items-center gap-3.5 rounded-2xl border border-avora-border bg-avora-surface/90 hover:border-violet-500/50 hover:bg-zinc-900/90 p-3 transition-all"
                >
                  {/* Left: Flyer thumbnail OR crisp calendar tile */}
                  <div className="w-16 h-16 rounded-xl overflow-hidden border border-avora-border bg-avora-bg shrink-0 flex items-center justify-center">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : badge ? (
                      <div className="flex flex-col items-center justify-center leading-none text-center">
                        <span className="text-[10px] font-mono uppercase text-violet-300">
                          {badge.weekday}
                        </span>
                        <span className="text-lg font-bold font-mono text-white my-0.5">
                          {badge.day}
                        </span>
                        <span className="text-[10px] font-mono uppercase text-cyan-300">
                          {badge.month}
                        </span>
                      </div>
                    ) : item.kind === "guestlist" ? (
                      <Users className="w-6 h-6 text-violet-400" />
                    ) : (
                      <Ticket className="w-6 h-6 text-cyan-400" />
                    )}
                  </div>

                  {/* Middle: Event info */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {badge && (
                        <span className="font-mono text-[10px] font-semibold text-cyan-300">
                          {badge.full}
                        </span>
                      )}
                      {badge && (item.producer || item.tagLabel) && (
                        <span className="text-zinc-700 text-[10px]">•</span>
                      )}
                      {item.producer && (
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                          {item.producer}
                        </span>
                      )}
                      {item.tagLabel && item.kind !== "guestlist" && (
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-zinc-300">
                          {item.tagLabel}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-white leading-snug truncate group-hover:text-cyan-200 transition-colors">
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
                            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                            : "bg-zinc-800/90 text-zinc-300 border border-zinc-700/70"
                        }`}
                      >
                        {item.platformBadge}
                      </span>
                    </div>
                  </div>

                  {/* Right chevron */}
                  <div className="w-8 h-8 rounded-xl border border-avora-border bg-avora-bg/80 group-hover:border-cyan-500/50 group-hover:text-cyan-300 flex items-center justify-center text-zinc-400 shrink-0 transition-colors">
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
