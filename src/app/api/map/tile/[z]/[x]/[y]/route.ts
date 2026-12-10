import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface CachedTile {
  data: Buffer;
  contentType: string;
}

interface ConsumeQuotaResult {
  allowed?: boolean;
  used?: number;
  limit?: number;
  remaining?: number;
  period?: string;
  error?: string;
}

const MAX_CACHE_ENTRIES = 250;
const tileCache = new Map<string, CachedTile>();

function getCachedTile(key: string): CachedTile | undefined {
  const hit = tileCache.get(key);
  if (!hit) return undefined;
  // Refresh LRU order
  tileCache.delete(key);
  tileCache.set(key, hit);
  return hit;
}

function setCachedTile(key: string, value: CachedTile) {
  if (tileCache.has(key)) {
    tileCache.delete(key);
  } else if (tileCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = tileCache.keys().next().value;
    if (oldestKey !== undefined) {
      tileCache.delete(oldestKey);
    }
  }
  tileCache.set(key, value);
}

function parseStrictInt(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ z: string; x: string; y: string }> }
) {
  const { z: rawZ, x: rawX, y: rawY } = await context.params;
  const z = parseStrictInt(rawZ);
  const x = parseStrictInt(rawX);
  const y = parseStrictInt(rawY);

  if (z === null || x === null || y === null || z < 0 || z > 14) {
    return NextResponse.json({ ok: false, error: "Coordenadas de tile inválidas" }, { status: 400 });
  }

  const maxCoord = (1 << z) - 1;
  if (x < 0 || x > maxCoord || y < 0 || y > maxCoord) {
    return NextResponse.json({ ok: false, error: "Coordenadas fuera de rango" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ ok: false, error: "No autenticado" }, { status: 401 });
  }

  const { data: adminRow } = await supabase
    .from("admins_avora")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!adminRow) {
    return NextResponse.json(
      { ok: false, error: "Sin permisos de administrador" },
      { status: 403 }
    );
  }

  const cacheKey = `${z}/${x}/${y}`;
  const cached = getCachedTile(cacheKey);
  if (cached) {
    return new NextResponse(new Uint8Array(cached.data), {
      status: 200,
      headers: {
        "Content-Type": cached.contentType,
        "Cache-Control": "private, max-age=2592000, immutable",
        "X-Avora-Tile-Cache": "HIT",
      },
    });
  }

  const apiKey = process.env.CARTO_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "CARTO_API_KEY no configurada" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data: quotaData, error: quotaError } = await supabase.rpc(
    "consume_carto_quota_avora",
    { p_limit: 2000 }
  );

  const quota = quotaData as ConsumeQuotaResult | null;
  if (quotaError || !quota || !quota.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "carto_quota_exceeded",
        used: quota?.used ?? 2000,
        limit: quota?.limit ?? 2000,
      },
      {
        status: 429,
        headers: {
          "X-Avora-Carto-Quota": "exceeded",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const upstreamUrl = `https://basemaps.cartocdn.com/rastertiles/dark_all/${z}/${x}/${y}.png?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const upstreamRes = await fetch(upstreamUrl, {
      method: "GET",
      signal: controller.signal,
    });

    if (!upstreamRes.ok) {
      return NextResponse.json(
        { ok: false, error: "Error al obtener tile de CARTO" },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    const contentType = upstreamRes.headers.get("content-type") || "image/png";
    const arrayBuffer = await upstreamRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    setCachedTile(cacheKey, { data: buffer, contentType });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=2592000, immutable",
        "X-Avora-Tile-Cache": "MISS",
        "X-Avora-Carto-Used": String(quota.used ?? 0),
        "X-Avora-Carto-Limit": String(quota.limit ?? 2000),
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Timeout al consultar CARTO" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  } finally {
    clearTimeout(timer);
  }
}
