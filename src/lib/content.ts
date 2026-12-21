export interface ClaimItem {
  type: 'years_of_service' | 'fleet_size' | 'trips_served' | 'events_served';
  label: string;
  value: string;
  showOnSite: boolean;
  proofNote: string;
  lastVerifiedDate: string;
  asOfMonthYear?: string;
}

export interface PublicClaim {
  type: ClaimItem['type'];
  label: string;
  value: string;
  asOfMonthYear?: string;
}

export interface AffiliationItem {
  name: string;
  proofNote: string;
  lastVerifiedDate: string;
  showOnSite: boolean;
}

export interface PublicAffiliation {
  name: string;
}

export interface LicenceItem {
  nameOrNumber: string;
  issuingAuthority: string;
  validUntil: string;
  proofNote: string;
  showOnSite: boolean;
}

export interface PublicLicence {
  nameOrNumber: string;
  issuingAuthority: string;
  validUntil: string;
}

export interface Address {
  street: string;
  locality: string;
  city: string;
  district: string;
  state: string;
  pinCode: string;
}

export interface SocialLink {
  platform: string;
  url: string;
}

export interface SiteSettings {
  businessName: string;
  ownerContact: string;
  domain: string;
  oneLineStatement: string;
  primaryPhone: string;
  whatsappNumber: string;
  whatsappGreeting: string;
  email: string;
  address: Address;
  mapLink: string;
  businessHoursText: string;
  is24x7: boolean;
  districtsServed: string[];
  socialLinks: SocialLink[];
  googleBusinessProfileUrl: string;
  logo: string;
  defaultSharingImage: string;
  claims: ClaimItem[];
  affiliations: AffiliationItem[];
  licences: LicenceItem[];
}

export interface HomeContent {
  heroHeadline: string;
  heroSubheadline: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  servicesHeading: string;
  servicesIntro: string;
  eventSupportHeading: string;
  eventSupportSummary: string;
  eventSupportCtaLabel: string;
  hospitalHeading: string;
  hospitalSummary: string;
  hospitalCtaLabel: string;
  fleetHeading: string;
  fleetIntro: string;
  galleryHeading: string;
  galleryIntro: string;
  coverageHeading: string;
  coverageIntro: string;
  contactHeading: string;
  contactSummary: string;
}

export interface AboutContent {
  headline: string;
  intro: string;
  storyParagraphs: string[];
  commitmentsHeading: string;
  commitments: Array<{ title: string; description: string }>;
  coverageNote: string;
}

export type ServiceCtaTarget = 'event' | 'hospital' | 'contact';

export interface ServiceItem {
  name: string;
  anchor: string;
  answerLead: string;
  whoItIsFor: string;
  whatsIncluded: string[];
  howToRequest: string;
  ctaTarget: ServiceCtaTarget;
}

export interface PhotoAsset {
  src: string;
  alt?: string;
}

export interface FleetVehicle {
  displayName: string;
  vehicleTypeLabel: string;
  photos: PhotoAsset[];
  equipmentList: string[];
  notes?: string;
  displayOrder: number;
  hidden?: boolean;
}

export type GalleryEventType =
  | 'Political event'
  | 'Concert'
  | 'Social service'
  | 'Medical camp'
  | 'Other';

export interface GalleryEntry {
  slug?: string;
  title: string;
  photos: PhotoAsset[];
  description?: string;
  eventDate?: string;
  eventType?: GalleryEventType;
  location?: string;
  hidden?: boolean;
}

export type FaqCategory =
  | 'General'
  | 'Booking and quotes'
  | 'Event support'
  | 'Hospitals and corporates'
  | 'Coverage';

export interface FaqEntry {
  question: string;
  directAnswer: string;
  detail?: string;
  category: FaqCategory;
  displayOrder: number;
  relatedLink?: { label: string; href: string };
}

export interface SeoMeta {
  title: string;
  description: string;
  targetQuery: string;
}

const SERVICE_SLUG_ORDER = [
  'bls',
  'als',
  'mini-ptv',
  'ventilator-icu',
  'cardiac',
  'oxygen',
] as const;

const CONTENT_PREFIX = '../../content/';

const contentModules = import.meta.glob('../../content/**/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

function cloneValue<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

function readContentJson<T>(relativePath: string): T {
  const key = `${CONTENT_PREFIX}${relativePath}`;
  if (!(key in contentModules)) {
    throw new Error(`Content file not found: "${relativePath}"`);
  }
  return cloneValue(contentModules[key] as T);
}

function listDirectJsonEntries(
  subDir: string
): Array<{ fileName: string; slug: string; data: unknown }> {
  const prefix = `${CONTENT_PREFIX}${subDir}/`;

  return Object.keys(contentModules)
    .filter((key) => {
      if (!key.startsWith(prefix) || !key.endsWith('.json')) {
        return false;
      }
      const remainder = key.slice(prefix.length);
      return remainder.length > '.json'.length && !remainder.includes('/');
    })
    .sort((a, b) => a.localeCompare(b))
    .map((key) => {
      const fileName = key.slice(prefix.length);
      const slug = fileName.slice(0, -'.json'.length);
      return {
        fileName,
        slug,
        data: contentModules[key],
      };
    });
}

function normalizeDateString(dateValue?: string): string | null {
  if (typeof dateValue !== 'string') {
    return null;
  }
  const trimmed = dateValue.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function compareGalleryEntries(a: GalleryEntry, b: GalleryEntry): number {
  const dateA = normalizeDateString(a.eventDate);
  const dateB = normalizeDateString(b.eventDate);

  if (dateA !== null && dateB !== null) {
    const timeA = Date.parse(dateA);
    const timeB = Date.parse(dateB);

    if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
      return timeB - timeA;
    }

    const lexicalDateComparison = dateB.localeCompare(dateA);
    if (lexicalDateComparison !== 0) {
      return lexicalDateComparison;
    }

    return a.title.localeCompare(b.title);
  }

  if (dateA !== null) {
    return -1;
  }

  if (dateB !== null) {
    return 1;
  }

  return a.title.localeCompare(b.title);
}

export function getSiteSettings(): SiteSettings {
  return readContentJson<SiteSettings>('site-settings.json');
}

export function getHomeContent(): HomeContent {
  return readContentJson<HomeContent>('home.json');
}

export function getAboutContent(): AboutContent {
  return readContentJson<AboutContent>('about.json');
}

export function getServices(): ServiceItem[] {
  return SERVICE_SLUG_ORDER.map((slug) =>
    readContentJson<ServiceItem>(`services/${slug}.json`)
  );
}

export function getFleet(options?: {
  includeHidden?: boolean;
}): FleetVehicle[] {
  const includeHidden = options?.includeHidden === true;

  const vehicles = listDirectJsonEntries('fleet').map(({ data }) =>
    cloneValue(data as FleetVehicle)
  );

  return vehicles
    .filter((item) => includeHidden || !item.hidden)
    .sort((a, b) => {
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
      return a.displayName.localeCompare(b.displayName);
    });
}

export function getGallery(options?: {
  includeHidden?: boolean;
}): GalleryEntry[] {
  const includeHidden = options?.includeHidden === true;

  const entries = listDirectJsonEntries('gallery').map(({ slug, data }) => {
    const entry = cloneValue(data as GalleryEntry);
    return { ...entry, slug };
  });

  return entries
    .filter((item) => includeHidden || !item.hidden)
    .sort(compareGalleryEntries);
}

export function getFaqs(): FaqEntry[] {
  return listDirectJsonEntries('faq')
    .map(({ data }) => cloneValue(data as FaqEntry))
    .sort((a, b) => {
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
      return a.question.localeCompare(b.question);
    });
}

export function getSeoMeta(pageKey: string): SeoMeta {
  if (
    pageKey.trim().length === 0 ||
    pageKey.includes('..') ||
    pageKey.includes('/') ||
    pageKey.includes('\\')
  ) {
    throw new Error(`Invalid SEO page key: "${pageKey}"`);
  }

  const key = `${CONTENT_PREFIX}seo/${pageKey}.json`;
  if (!(key in contentModules)) {
    throw new Error(`SEO metadata not found for page key: "${pageKey}"`);
  }

  return cloneValue(contentModules[key] as SeoMeta);
}

export function getAllSeoKeys(): string[] {
  return listDirectJsonEntries('seo').map(({ slug }) => slug);
}

export function getPublicClaims(settings: SiteSettings): PublicClaim[] {
  return settings.claims
    .filter((claim) => claim.showOnSite === true)
    .map((claim) => {
      const publicClaim: PublicClaim = {
        type: claim.type,
        label: claim.label,
        value: claim.value,
      };
      if (
        typeof claim.asOfMonthYear === 'string' &&
        claim.asOfMonthYear.trim().length > 0
      ) {
        publicClaim.asOfMonthYear = claim.asOfMonthYear;
      }
      return publicClaim;
    });
}

export function getPublicAffiliations(
  settings: SiteSettings
): PublicAffiliation[] {
  return settings.affiliations
    .filter((affiliation) => affiliation.showOnSite === true)
    .map((affiliation) => ({
      name: affiliation.name,
    }));
}

export function getPublicLicences(settings: SiteSettings): PublicLicence[] {
  return settings.licences
    .filter((licence) => licence.showOnSite === true)
    .map((licence) => ({
      nameOrNumber: licence.nameOrNumber,
      issuingAuthority: licence.issuingAuthority,
      validUntil: licence.validUntil,
    }));
}

export function resolvePhotoAlt(photo: PhotoAsset, fallback: string): string {
  const trimmedAlt = typeof photo.alt === 'string' ? photo.alt.trim() : '';
  return trimmedAlt.length > 0 ? trimmedAlt : fallback;
}
