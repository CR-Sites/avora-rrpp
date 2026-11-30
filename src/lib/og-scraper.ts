export interface ScrapedOpenGraph {
  title: string | null;
  description: string | null;
  image: string | null;
}

const EMPTY_OG: ScrapedOpenGraph = {
  title: null,
  description: null,
  image: null,
};

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (
    host === "localhost" ||
    host === "::1" ||
    host === "0.0.0.0" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    return true;
  }

  // IPv4 private / loopback / link-local / CGNAT blocks
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  // IPv6 unique local / link-local
  if (host.startsWith("fe80:") || host.startsWith("fc") || host.startsWith("fd")) {
    return true;
  }

  return false;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseMetaTags(html: string): Map<string, string> {
  const metaMap = new Map<string, string>();
  const metaRegex = /<meta\b([^>]*?)\/?>/gi;
  const attrRegex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

  let match: RegExpExecArray | null;
  while ((match = metaRegex.exec(html)) !== null) {
    const attrsStr = match[1];
    let keyName: string | null = null;
    let content: string | null = null;

    let attrMatch: RegExpExecArray | null;
    attrRegex.lastIndex = 0;
    while ((attrMatch = attrRegex.exec(attrsStr)) !== null) {
      const attrName = attrMatch[1].toLowerCase();
      const attrVal = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? "";
      if (attrName === "property" || attrName === "name" || attrName === "itemprop") {
        keyName = attrVal.trim().toLowerCase();
      } else if (attrName === "content") {
        content = decodeHtmlEntities(attrVal);
      }
    }

    if (keyName && content && !metaMap.has(keyName)) {
      metaMap.set(keyName, content);
    }
  }

  return metaMap;
}

function extractTitleTag(html: string): string | null {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!m || !m[1]) return null;
  const decoded = decodeHtmlEntities(m[1]);
  return decoded || null;
}

function resolveAbsoluteUrl(rawUrl: string | undefined | null, baseUrl: string): string | null {
  if (!rawUrl) return null;
  const cleaned = rawUrl.trim();
  if (!cleaned) return null;
  try {
    const resolved = new URL(cleaned, baseUrl);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      return null;
    }
    if (isPrivateOrBlockedHost(resolved.hostname)) {
      return null;
    }
    return resolved.toString();
  } catch {
    return null;
  }
}

export function isValidPublicHttpUrl(targetUrl: string): boolean {
  try {
    const parsed = new URL(targetUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    return !isPrivateOrBlockedHost(parsed.hostname);
  } catch {
    return false;
  }
}

export async function fetchTargetOpenGraph(
  targetUrl: string,
  timeoutMs = 2500
): Promise<ScrapedOpenGraph> {
  if (!targetUrl || !isValidPublicHttpUrl(targetUrl)) {
    return EMPTY_OG;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(targetUrl.trim(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "WhatsApp/2.23.20.0",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "es-AR,es;q=0.9,en;q=0.8",
      },
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return EMPTY_OG;
    }

    const finalUrl = res.url || targetUrl.trim();
    if (!isValidPublicHttpUrl(finalUrl)) {
      return EMPTY_OG;
    }

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("text/html") && !contentType.toLowerCase().includes("xhtml")) {
      return EMPTY_OG;
    }

    // Read up to 120 KB so huge pages never stall metadata generation
    let html = "";
    if (res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8", { fatal: false });
      let totalBytes = 0;
      const MAX_BYTES = 122880;
      while (totalBytes < MAX_BYTES) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          html += decoder.decode(value, { stream: true });
          if (html.toLowerCase().includes("</head>")) {
            break;
          }
        }
      }
      html += decoder.decode();
      try {
        await reader.cancel();
      } catch {
        // Ignore stream cancel errors
      }
    } else {
      html = (await res.text()).slice(0, 122880);
    }

    const meta = parseMetaTags(html);

    const title =
      meta.get("og:title") ||
      meta.get("twitter:title") ||
      extractTitleTag(html) ||
      null;

    const description =
      meta.get("og:description") ||
      meta.get("twitter:description") ||
      meta.get("description") ||
      null;

    const image =
      resolveAbsoluteUrl(meta.get("og:image:secure_url"), finalUrl) ||
      resolveAbsoluteUrl(meta.get("og:image"), finalUrl) ||
      resolveAbsoluteUrl(meta.get("twitter:image"), finalUrl) ||
      resolveAbsoluteUrl(meta.get("twitter:image:src"), finalUrl) ||
      null;

    return { title, description, image };
  } catch {
    return EMPTY_OG;
  } finally {
    clearTimeout(timer);
  }
}
