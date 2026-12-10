import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface QuotaRpcResult {
  used?: number;
  limit?: number;
  remaining?: number;
  period?: string;
  error?: string;
}

export async function GET() {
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

  const { data, error } = await supabase.rpc("get_carto_quota_avora", { p_limit: 2000 });
  if (error || !data) {
    return NextResponse.json(
      { ok: false, error: "No se pudo consultar la cuota del mapa" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  const quota = data as QuotaRpcResult;
  if (quota.error) {
    return NextResponse.json(
      { ok: false, error: quota.error },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const hasKey = Boolean(process.env.CARTO_API_KEY?.trim());
  const used = typeof quota.used === "number" ? quota.used : 0;
  const limit = typeof quota.limit === "number" ? quota.limit : 2000;
  const remaining = typeof quota.remaining === "number" ? quota.remaining : Math.max(0, limit - used);
  const period = quota.period || new Date().toISOString().slice(0, 7);

  return NextResponse.json(
    {
      ok: true,
      hasKey,
      used,
      limit,
      remaining,
      period,
      provider: hasKey && remaining > 0 ? "carto" : "openfreemap",
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
