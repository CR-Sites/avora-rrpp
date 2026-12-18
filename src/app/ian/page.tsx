import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import PublicBioHub from "@/components/PublicBioHub";
import type { PublicBioHubData } from "@/types/avora";

export const dynamic = "force-dynamic";

const FALLBACK_BIO_DATA: PublicBioHubData = {
  profile: {
    id: 1,
    slug: "ian",
    display_name: "Ian Fernández",
    role_badge: "PR Oficial",
    bio_subtitle: "Circus • The Stable • La Plata",
    avatar_url: null,
    instagram_handle: "ianfernandezzz",
    whatsapp_phone: "5492216059050",
    whatsapp_cta_label: "Mesas VIP & Consultas",
    whatsapp_prefill_message:
      "Hola Ian! Te consulto por entradas / mesas VIP para las próximas fechas.",
    group_card_title: "Grupo Oficial de Difusión",
    group_card_subtitle:
      "Preventas exclusivas, listas free y novedades de Circus y The Stable",
    show_group_card: true,
    producers: ["Circus", "The Stable"],
    updated_at: new Date().toISOString(),
  },
  is_group_open: true,
  links: [],
  guestlists: [],
};

async function loadBioHubData(): Promise<PublicBioHubData> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_public_bio_hub_avora");
    if (!error && data && typeof data === "object") {
      return data as PublicBioHubData;
    }
  } catch {
    // Fallback gracefully
  }
  return FALLBACK_BIO_DATA;
}

export async function generateMetadata(): Promise<Metadata> {
  const data = await loadBioHubData();
  const { profile, links, guestlists } = data;

  const title = `${profile.display_name} — ${profile.bio_subtitle}`;
  const description = `Entradas oficiales, listas free y mesas VIP — ${profile.bio_subtitle}`;

  const previewImage =
    links.find((l) => l.is_featured_bio && l.og_image_url)?.og_image_url ||
    guestlists.find((g) => g.is_featured_bio && g.og_image_url)?.og_image_url ||
    profile.avatar_url ||
    links.find((l) => l.og_image_url)?.og_image_url ||
    guestlists.find((g) => g.og_image_url)?.og_image_url ||
    null;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: previewImage ? [{ url: previewImage }] : undefined,
    },
    twitter: {
      card: previewImage ? "summary_large_image" : "summary",
      title,
      description,
      images: previewImage ? [previewImage] : undefined,
    },
  };
}

export default async function IanBioHubPage() {
  const data = await loadBioHubData();
  return <PublicBioHub data={data} />;
}
