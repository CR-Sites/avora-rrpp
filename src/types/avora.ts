export interface InterestOption {
  id: string;
  label: string;
  category: string;
  is_active?: boolean;
  sort_order: number;
  created_at?: string;
}

export interface PublicFormConfig {
  brand_name: string;
  brand_tagline: string;
  form_title: string;
  form_subtitle: string;
  is_registration_open: boolean;
  require_bombo_email: boolean;
  welcome_button_label: string;
  interests: InterestOption[];
}

export interface SettingsAvora {
  id: number;
  brand_name: string;
  brand_tagline: string;
  form_title: string;
  form_subtitle: string;
  whatsapp_invite_url: string;
  is_registration_open: boolean;
  require_bombo_email: boolean;
  welcome_button_label: string;
  updated_at: string;
}

export interface MemberAvora {
  id: string;
  full_name: string;
  whatsapp_phone: string;
  whatsapp_raw: string | null;
  bombo_email: string;
  instagram_handle: string | null;
  interest_ids: string[];
  interest_labels: string[];
  visitor_token: string;
  anon_visitor_id: string | null;
  notes: string | null;
  join_count: number;
  ip_address: string | null;
  country: string | null;
  country_code: string | null;
  region: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  isp: string | null;
  timezone: string | null;
  language: string | null;
  user_agent: string | null;
  browser: string | null;
  os: string | null;
  device_type: string | null;
  in_app_source: string | null;
  screen_resolution: string | null;
  viewport_size: string | null;
  connection_type: string | null;
  platform: string | null;
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  raw_telemetry: Record<string, unknown>;
  created_at: string;
  last_seen_at: string;
}

export interface LinkAvora {
  id: string;
  slug: string;
  title: string;
  event_name: string | null;
  target_url: string;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  is_active: boolean;
  show_in_bio: boolean;
  is_featured_bio: boolean;
  producer: string | null;
  event_date: string | null;
  venue: string | null;
  tag_label: string | null;
  bio_sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ClickAvora {
  id: string;
  link_id: string;
  member_id: string | null;
  visitor_token: string | null;
  anon_visitor_id: string | null;
  is_bot: boolean;
  bot_name: string | null;
  ip_address: string | null;
  country: string | null;
  country_code: string | null;
  region: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  isp: string | null;
  timezone: string | null;
  language: string | null;
  user_agent: string | null;
  browser: string | null;
  os: string | null;
  device_type: string | null;
  in_app_source: string | null;
  screen_resolution: string | null;
  viewport_size: string | null;
  connection_type: string | null;
  platform: string | null;
  referrer: string | null;
  query_params: Record<string, string>;
  raw_telemetry: Record<string, unknown>;
  client_enriched: boolean;
  clicked_at: string;
  members_avora?: {
    id: string;
    full_name: string;
    whatsapp_phone: string;
    bombo_email: string;
    interest_labels: string[];
  } | null;
  links_avora?: {
    id: string;
    slug: string;
    title: string;
    event_name: string | null;
    target_url: string;
  } | null;
}

export interface AdminAvora {
  user_id: string;
  email: string;
  role: string;
  created_at: string;
}

export interface ClientTelemetryPayload {
  screen_resolution?: string;
  viewport_size?: string;
  timezone?: string;
  language?: string;
  connection_type?: string;
  platform?: string;
  visitor_token?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  referrer?: string;
  extra?: Record<string, unknown>;
}

export type GuestlistCategory = "dama_free" | "hombre_consumo";
export type GuestlistStatus = "active" | "closed" | "archived";

export interface GuestlistAvora {
  id: string;
  slug: string;
  title: string;
  event_date: string | null;
  rrpp_name: string;
  description: string | null;
  sheet_url: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  women_label: string;
  men_label: string;
  women_cap: number | null;
  men_cap: number | null;
  is_open: boolean;
  status: GuestlistStatus;
  show_in_bio: boolean;
  is_featured_bio: boolean;
  producer: string | null;
  venue: string | null;
  created_at: string;
  updated_at: string;
}

export interface GuestlistEntryAvora {
  id: string;
  guestlist_id: string;
  member_id: string | null;
  category: GuestlistCategory;
  rrpp_name: string;
  first_name: string;
  last_name: string;
  dni: string;
  bombo_email: string;
  instagram_handle: string | null;
  whatsapp_phone: string | null;
  synced_to_sheet: boolean;
  synced_at: string | null;
  notes: string | null;
  ip_address: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  os: string | null;
  browser: string | null;
  device_type: string | null;
  in_app_source: string | null;
  created_at: string;
}

export interface PublicGuestlistConfig {
  id: string;
  slug: string;
  title: string;
  event_date: string | null;
  rrpp_name: string;
  description: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  women_label: string;
  men_label: string;
  women_cap: number | null;
  men_cap: number | null;
  women_count: number;
  men_count: number;
  is_open: boolean;
  status: GuestlistStatus;
  brand_name: string;
  prefill: {
    full_name: string;
    bombo_email: string;
    whatsapp_phone: string;
    instagram_handle: string | null;
  } | null;
}

export interface BioProfileAvora {
  id: number;
  slug: string;
  display_name: string;
  role_badge: string;
  bio_subtitle: string;
  avatar_url: string | null;
  instagram_handle: string;
  whatsapp_phone: string;
  whatsapp_cta_label: string;
  whatsapp_prefill_message: string;
  group_card_title: string;
  group_card_subtitle: string;
  show_group_card: boolean;
  producers: string[];
  updated_at: string;
}

export interface PublicBioHubLink {
  id: string;
  slug: string;
  title: string;
  event_name: string | null;
  target_url: string;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  producer: string | null;
  event_date: string | null;
  venue: string | null;
  tag_label: string | null;
  is_featured_bio: boolean;
  bio_sort_order: number;
}

export interface PublicBioHubGuestlist {
  id: string;
  slug: string;
  title: string;
  event_date: string | null;
  description: string | null;
  og_image_url: string | null;
  women_label: string;
  men_label: string;
  women_cap: number | null;
  men_cap: number | null;
  women_count: number;
  men_count: number;
  producer: string | null;
  venue: string | null;
  is_featured_bio: boolean;
}

export interface PublicBioHubData {
  profile: BioProfileAvora;
  is_group_open: boolean;
  links: PublicBioHubLink[];
  guestlists: PublicBioHubGuestlist[];
}
