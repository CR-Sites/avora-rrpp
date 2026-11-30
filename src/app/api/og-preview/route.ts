import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchTargetOpenGraph, isValidPublicHttpUrl } from "@/lib/og-scraper";

export async function GET(request: NextRequest) {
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
    return NextResponse.json({ ok: false, error: "Sin permisos de administrador" }, { status: 403 });
  }

  const rawUrl = request.nextUrl.searchParams.get("url")?.trim() || "";
  if (!rawUrl) {
    return NextResponse.json({ ok: false, error: "Falta el parámetro url" }, { status: 400 });
  }

  const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  if (!isValidPublicHttpUrl(normalized)) {
    return NextResponse.json(
      { ok: false, error: "La URL ingresada no es pública o no es válida" },
      { status: 400 }
    );
  }

  const og = await fetchTargetOpenGraph(normalized, 3500);
  return NextResponse.json({
    ok: true,
    ...og,
  });
}
