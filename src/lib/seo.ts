import type { FaqEntry, SiteSettings } from './content';

export interface RobotsOptions {
  deployEnv?: string;
  forceNoIndex?: boolean;
}

export interface OpenGraphMetaParams {
  settings: SiteSettings;
  title: string;
  description: string;
  pathname: string;
  imagePath?: string;
  originOverride?: string;
}

export interface OpenGraphMeta {
  title: string;
  description: string;
  url: string;
  image: string;
  imageType?: string;
  type: 'website';
  siteName: string;
  locale: 'en_IN';
}

function inferImageMimeType(imageUrl: string): string | undefined {
  const cleanUrl = imageUrl.split(/[?#]/, 1)[0].trim().toLowerCase();
  if (cleanUrl.endsWith('.webp')) return 'image/webp';
  if (cleanUrl.endsWith('.png')) return 'image/png';
  if (cleanUrl.endsWith('.jpg') || cleanUrl.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  return undefined;
}

function hasUsableValue(value?: string | null): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 && !trimmed.includes('PLACEHOLDER');
}

export function isProductionEnv(deployEnv?: string): boolean {
  return (deployEnv ?? '').trim().toLowerCase() === 'production';
}

export function getRobotsContent(options?: RobotsOptions): string {
  if (options?.forceNoIndex === true || !isProductionEnv(options?.deployEnv)) {
    return 'noindex, nofollow';
  }
  return 'index, follow';
}

export function buildSiteOrigin(domain: string): string {
  const cleanDomain = domain
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  return `https://${cleanDomain}`;
}

export function buildCanonicalUrl(domain: string, pathname: string): string {
  const trimmed = pathname.trim();
  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const collapsed = withLeadingSlash.replace(/\/{2,}/g, '/');
  const normalizedPath =
    collapsed.length > 1 ? collapsed.replace(/\/+$/, '') : '/';
  return `${buildSiteOrigin(domain)}${normalizedPath}`;
}

export function buildAbsoluteAssetUrl(
  domain: string,
  assetPath: string,
): string {
  const trimmed = assetPath.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const cleanPath = trimmed.replace(/^\/+/, '');
  return `${buildSiteOrigin(domain)}/${cleanPath}`;
}

export function buildOpenGraphMeta(params: OpenGraphMetaParams): OpenGraphMeta {
  const resolvedImagePath =
    params.imagePath && params.imagePath.trim().length > 0
      ? params.imagePath
      : params.settings.defaultSharingImage;

  const trimmedOverride = params.originOverride?.trim();
  const imageDomain =
    trimmedOverride && trimmedOverride.length > 0
      ? trimmedOverride
      : params.settings.domain;
  const image =
    resolvedImagePath.trim().length > 0
      ? buildAbsoluteAssetUrl(imageDomain, resolvedImagePath)
      : '';
  const imageType = image.length > 0 ? inferImageMimeType(image) : undefined;

  const meta: OpenGraphMeta = {
    title: params.title,
    description: params.description,
    url: buildCanonicalUrl(params.settings.domain, params.pathname),
    image,
    type: 'website',
    siteName: params.settings.businessName,
    locale: 'en_IN',
  };

  if (imageType) {
    meta.imageType = imageType;
  }

  return meta;
}

export function buildLocalBusinessJsonLd(
  settings: SiteSettings,
): Record<string, unknown> {
  const address: Record<string, string> = {
    '@type': 'PostalAddress',
    addressCountry: 'IN',
  };

  if (hasUsableValue(settings.address.street)) {
    address.streetAddress = settings.address.street.trim();
  }
  if (hasUsableValue(settings.address.city)) {
    address.addressLocality = settings.address.city.trim();
  }
  if (hasUsableValue(settings.address.state)) {
    address.addressRegion = settings.address.state.trim();
  }
  if (hasUsableValue(settings.address.pinCode)) {
    address.postalCode = settings.address.pinCode.trim();
  }

  const areaServed = settings.districtsServed
    .map((district) => district.trim())
    .filter((district) => district.length > 0)
    .map((district) => ({
      '@type': 'AdministrativeArea',
      name: district,
    }));

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['EmergencyService', 'LocalBusiness'],
    name: settings.businessName,
    description: settings.oneLineStatement,
    url: buildSiteOrigin(settings.domain),
    address,
    areaServed,
    openingHours: settings.is24x7
      ? 'Mo-Su 00:00-23:59'
      : settings.businessHoursText,
  };

  if (hasUsableValue(settings.primaryPhone)) {
    jsonLd.telephone = settings.primaryPhone.trim();
  }

  if (hasUsableValue(settings.email)) {
    jsonLd.email = settings.email.trim();
  }

  if (hasUsableValue(settings.logo)) {
    jsonLd.logo = buildAbsoluteAssetUrl(settings.domain, settings.logo);
  }

  if (hasUsableValue(settings.defaultSharingImage)) {
    jsonLd.image = buildAbsoluteAssetUrl(
      settings.domain,
      settings.defaultSharingImage,
    );
  }

  const sameAsCandidates: Array<string | undefined> = [
    ...settings.socialLinks.map((social) => social.url),
    settings.googleBusinessProfileUrl,
  ];
  const sameAs = sameAsCandidates
    .filter((url): url is string => hasUsableValue(url))
    .map((url) => url.trim());

  if (sameAs.length > 0) {
    jsonLd.sameAs = sameAs;
  }

  return jsonLd;
}

export function buildFaqPageJsonLd(faqs: FaqEntry[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question.trim(),
      acceptedAnswer: {
        '@type': 'Answer',
        text:
          faq.detail && faq.detail.trim().length > 0
            ? `${faq.directAnswer.trim()} ${faq.detail.trim()}`
            : faq.directAnswer.trim(),
      },
    })),
  };
}

export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
