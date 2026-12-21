import type { FleetVehicle, GalleryEntry, SiteSettings } from './content';

export const REQUIRED_SERVICE_SLUGS = [
  'bls',
  'als',
  'mini-ptv',
  'ventilator-icu',
  'cardiac',
  'oxygen',
] as const;

export const ALLOWED_IMAGE_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
] as const;

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_GALLERY_ENTRIES = 50;
export const MAX_FLEET_ENTRIES = 20;

export type GuardError = {
  rule: string;
  filePath: string;
  field?: string;
  message: string;
};

const PLACEHOLDER_TOKEN = 'PLACEHOLDER';
const FORBIDDEN_LICENCE_WORDS_REGEX = /\b(licensed|certified)\b/gi;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasAllowedImageExtension(src: string): boolean {
  const trimmed = src.trim();
  if (trimmed.length === 0) {
    return false;
  }

  const cleanPath = (trimmed.split(/[?#]/)[0] ?? '').toLowerCase();
  return ALLOWED_IMAGE_EXTENSIONS.some(
    (extension) =>
      cleanPath.endsWith(extension) && cleanPath.length > extension.length
  );
}

export function findPlaceholders(
  value: unknown,
  filePath: string,
  fieldPath?: string
): GuardError[] {
  const errors: GuardError[] = [];

  if (typeof value === 'string') {
    if (value.includes(PLACEHOLDER_TOKEN)) {
      errors.push({
        rule: 'no-placeholders',
        filePath,
        ...(fieldPath !== undefined ? { field: fieldPath } : {}),
        message: `Contains forbidden "${PLACEHOLDER_TOKEN}" token.`,
      });
    }
    return errors;
  }

  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      const nextPath =
        fieldPath !== undefined ? `${fieldPath}[${index}]` : `[${index}]`;
      errors.push(...findPlaceholders(value[index], filePath, nextPath));
    }
    return errors;
  }

  if (typeof value === 'object' && value !== null) {
    for (const [key, nestedValue] of Object.entries(value)) {
      const nextPath = fieldPath !== undefined ? `${fieldPath}.${key}` : key;
      errors.push(...findPlaceholders(nestedValue, filePath, nextPath));
    }
  }

  return errors;
}

export function validateClaimProofs(
  settings: SiteSettings,
  filePath: string = 'content/site-settings.json'
): GuardError[] {
  const errors: GuardError[] = [];

  settings.claims.forEach((claim, index) => {
    if (claim.showOnSite !== true) {
      return;
    }

    const requiredFields: Array<keyof typeof claim> = [
      'value',
      'proofNote',
      'lastVerifiedDate',
    ];

    for (const field of requiredFields) {
      if (!isNonEmptyString(claim[field])) {
        errors.push({
          rule: 'claim-proof-required',
          filePath,
          field: `claims[${index}].${field}`,
          message: `Published claim at index ${index} requires a non-empty "${field}".`,
        });
      }
    }
  });

  settings.affiliations.forEach((affiliation, index) => {
    if (affiliation.showOnSite !== true) {
      return;
    }

    const requiredFields: Array<keyof typeof affiliation> = [
      'name',
      'proofNote',
      'lastVerifiedDate',
    ];

    for (const field of requiredFields) {
      if (!isNonEmptyString(affiliation[field])) {
        errors.push({
          rule: 'affiliation-proof-required',
          filePath,
          field: `affiliations[${index}].${field}`,
          message: `Published affiliation at index ${index} requires a non-empty "${field}".`,
        });
      }
    }
  });

  settings.licences.forEach((licence, index) => {
    if (licence.showOnSite !== true) {
      return;
    }

    const requiredFields: Array<keyof typeof licence> = [
      'nameOrNumber',
      'issuingAuthority',
      'validUntil',
      'proofNote',
    ];

    for (const field of requiredFields) {
      if (!isNonEmptyString(licence[field])) {
        errors.push({
          rule: 'licence-proof-required',
          filePath,
          field: `licences[${index}].${field}`,
          message: `Published licence at index ${index} requires a non-empty "${field}".`,
        });
      }
    }
  });

  return errors;
}

export function findForbiddenLicenceWords(
  text: string,
  filePath: string,
  hasPublishedLicence: boolean
): GuardError[] {
  if (hasPublishedLicence) {
    return [];
  }

  const errors: GuardError[] = [];

  for (const match of text.matchAll(FORBIDDEN_LICENCE_WORDS_REGEX)) {
    const matchedWord = match[0];
    const matchIndex = match.index ?? 0;
    errors.push({
      rule: 'forbidden-licence-word',
      filePath,
      message: `Forbidden word "${matchedWord}" found at offset ${matchIndex} without a published licence.`,
    });
  }

  return errors;
}

export function validateGalleryEntries(
  entries: Array<{ filePath: string; entry: GalleryEntry }>,
  getFileSize?: (src: string) => number | null
): GuardError[] {
  const errors: GuardError[] = [];

  if (entries.length > MAX_GALLERY_ENTRIES) {
    errors.push({
      rule: 'gallery-max-entries',
      filePath: 'content/gallery',
      message: `Gallery contains ${entries.length} entries, exceeding the maximum of ${MAX_GALLERY_ENTRIES}.`,
    });
  }

  for (const { filePath, entry } of entries) {
    if (entry.hidden === true) {
      continue;
    }

    if (!isNonEmptyString(entry.title)) {
      errors.push({
        rule: 'gallery-title-required',
        filePath,
        field: 'title',
        message: 'Published gallery entry must have a non-empty title.',
      });
    } else if (entry.title.length > 100) {
      errors.push({
        rule: 'gallery-title-length',
        filePath,
        field: 'title',
        message: `Gallery title length (${entry.title.length}) exceeds maximum of 100 characters.`,
      });
    }

    if (
      !Array.isArray(entry.photos) ||
      entry.photos.length < 1 ||
      entry.photos.length > 3
    ) {
      errors.push({
        rule: 'gallery-photo-count',
        filePath,
        field: 'photos',
        message: `Published gallery entry must have between 1 and 3 photos (found ${Array.isArray(entry.photos) ? entry.photos.length : 0}).`,
      });
    } else {
      entry.photos.forEach((photo, index) => {
        if (!isNonEmptyString(photo.src) || !hasAllowedImageExtension(photo.src)) {
          errors.push({
            rule: 'gallery-photo-extension',
            filePath,
            field: `photos[${index}].src`,
            message: `Photo "${photo.src}" must use an allowed image extension (${ALLOWED_IMAGE_EXTENSIONS.join(', ')}).`,
          });
        }

        if (getFileSize) {
          const byteSize = getFileSize(photo.src);
          if (byteSize === null) {
            errors.push({
              rule: 'gallery-photo-missing',
              filePath,
              field: `photos[${index}].src`,
              message: `Photo file not found for "${photo.src}".`,
            });
          } else if (byteSize > MAX_PHOTO_BYTES) {
            errors.push({
              rule: 'gallery-photo-size',
              filePath,
              field: `photos[${index}].src`,
              message: `Photo "${photo.src}" size (${byteSize} bytes) exceeds maximum of ${MAX_PHOTO_BYTES} bytes.`,
            });
          }
        }
      });
    }

    if (entry.description !== undefined && entry.description.length > 500) {
      errors.push({
        rule: 'gallery-description-length',
        filePath,
        field: 'description',
        message: `Gallery description length (${entry.description.length}) exceeds maximum of 500 characters.`,
      });
    }

    if (entry.location !== undefined && entry.location.length > 100) {
      errors.push({
        rule: 'gallery-location-length',
        filePath,
        field: 'location',
        message: `Gallery location length (${entry.location.length}) exceeds maximum of 100 characters.`,
      });
    }
  }

  return errors;
}

export function validateFleetVehicles(
  entries: Array<{ filePath: string; entry: FleetVehicle }>
): GuardError[] {
  const errors: GuardError[] = [];

  if (entries.length > MAX_FLEET_ENTRIES) {
    errors.push({
      rule: 'fleet-max-entries',
      filePath: 'content/fleet',
      message: `Fleet contains ${entries.length} entries, exceeding the maximum of ${MAX_FLEET_ENTRIES}.`,
    });
  }

  for (const { filePath, entry } of entries) {
    if (entry.hidden === true) {
      continue;
    }

    if (
      !Array.isArray(entry.photos) ||
      entry.photos.length < 1 ||
      entry.photos.length > 5
    ) {
      errors.push({
        rule: 'fleet-photo-count',
        filePath,
        field: 'photos',
        message: `Published fleet vehicle must have between 1 and 5 photos (found ${Array.isArray(entry.photos) ? entry.photos.length : 0}).`,
      });
    } else {
      entry.photos.forEach((photo, index) => {
        if (!isNonEmptyString(photo.src) || !hasAllowedImageExtension(photo.src)) {
          errors.push({
            rule: 'fleet-photo-extension',
            filePath,
            field: `photos[${index}].src`,
            message: `Photo "${photo.src}" must use an allowed image extension (${ALLOWED_IMAGE_EXTENSIONS.join(', ')}).`,
          });
        }
      });
    }

    const nonEmptyEquipment = Array.isArray(entry.equipmentList)
      ? entry.equipmentList.filter((item) => isNonEmptyString(item))
      : [];

    if (nonEmptyEquipment.length < 1) {
      errors.push({
        rule: 'fleet-equipment-required',
        filePath,
        field: 'equipmentList',
        message:
          'Published fleet vehicle must include at least 1 non-empty equipment item.',
      });
    }

    if (
      typeof entry.displayOrder !== 'number' ||
      !Number.isInteger(entry.displayOrder)
    ) {
      errors.push({
        rule: 'fleet-display-order-integer',
        filePath,
        field: 'displayOrder',
        message: 'Published fleet vehicle displayOrder must be an integer.',
      });
    }
  }

  return errors;
}

export function validateServicesAndDistricts(
  serviceSlugs: string[],
  settings: SiteSettings
): GuardError[] {
  const errors: GuardError[] = [];
  const availableSlugs = new Set(serviceSlugs);

  for (const requiredSlug of REQUIRED_SERVICE_SLUGS) {
    if (!availableSlugs.has(requiredSlug)) {
      errors.push({
        rule: 'required-service-missing',
        filePath: `content/services/${requiredSlug}.json`,
        field: 'slug',
        message: `Required service "${requiredSlug}" is missing.`,
      });
    }
  }

  const validDistricts = Array.isArray(settings.districtsServed)
    ? settings.districtsServed.filter((district) => isNonEmptyString(district))
    : [];

  if (validDistricts.length < 1) {
    errors.push({
      rule: 'districts-served-required',
      filePath: 'content/site-settings.json',
      field: 'districtsServed',
      message: 'Site settings must include at least 1 non-empty district served.',
    });
  }

  return errors;
}
