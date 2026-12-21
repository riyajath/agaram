import fs from 'node:fs';
import path from 'node:path';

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

function resolveContentPath(rootDir: string, ...segments: string[]): string {
  return path.join(rootDir, 'content', ...segments);
}

function readJsonFile<T>(filePath: string): T {
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as T;
}

function listJsonFiles(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  return fs
    .readdirSync(dirPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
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

export function getSiteSettings(rootDir: string = process.cwd()): SiteSettings {
  return readJsonFile<SiteSettings>(
    resolveContentPath(rootDir, 'site-settings.json')
  );
}

export function getHomeContent(rootDir: string = process.cwd()): HomeContent {
  return readJsonFile<HomeContent>(resolveContentPath(rootDir, 'home.json'));
}

export function getAboutContent(rootDir: string = process.cwd()): AboutContent {
  return readJsonFile<AboutContent>(resolveContentPath(rootDir, 'about.json'));
}

export function getServices(rootDir: string = process.cwd()): ServiceItem[] {
  return SERVICE_SLUG_ORDER.map((slug) =>
    readJsonFile<ServiceItem>(
      resolveContentPath(rootDir, 'services', `${slug}.json`)
    )
  );
}

export function getFleet(options?: {
  includeHidden?: boolean;
  rootDir?: string;
}): FleetVehicle[] {
  const rootDir = options?.rootDir ?? process.cwd();
  const includeHidden = options?.includeHidden === true;
  const fleetDir = resolveContentPath(rootDir, 'fleet');

  const vehicles = listJsonFiles(fleetDir).map((fileName) =>
    readJsonFile<FleetVehicle>(path.join(fleetDir, fileName))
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
  rootDir?: string;
}): GalleryEntry[] {
  const rootDir = options?.rootDir ?? process.cwd();
  const includeHidden = options?.includeHidden === true;
  const galleryDir = resolveContentPath(rootDir, 'gallery');

  const entries = listJsonFiles(galleryDir).map((fileName) => {
    const entry = readJsonFile<GalleryEntry>(path.join(galleryDir, fileName));
    const slug = path.basename(fileName, '.json');
    return { ...entry, slug };
  });

  return entries
    .filter((item) => includeHidden || !item.hidden)
    .sort(compareGalleryEntries);
}

export function getFaqs(rootDir: string = process.cwd()): FaqEntry[] {
  const faqDir = resolveContentPath(rootDir, 'faq');

  return listJsonFiles(faqDir)
    .map((fileName) => readJsonFile<FaqEntry>(path.join(faqDir, fileName)))
    .sort((a, b) => {
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
      return a.question.localeCompare(b.question);
    });
}

export function getSeoMeta(
  pageKey: string,
  rootDir: string = process.cwd()
): SeoMeta {
  if (
    pageKey.trim().length === 0 ||
    pageKey.includes('..') ||
    pageKey.includes('/') ||
    pageKey.includes('\\')
  ) {
    throw new Error(`Invalid SEO page key: "${pageKey}"`);
  }

  const seoFilePath = resolveContentPath(rootDir, 'seo', `${pageKey}.json`);
  if (!fs.existsSync(seoFilePath)) {
    throw new Error(`SEO metadata not found for page key: "${pageKey}"`);
  }

  return readJsonFile<SeoMeta>(seoFilePath);
}

export function getAllSeoKeys(rootDir: string = process.cwd()): string[] {
  const seoDir = resolveContentPath(rootDir, 'seo');
  return listJsonFiles(seoDir).map((fileName) =>
    path.basename(fileName, '.json')
  );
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
