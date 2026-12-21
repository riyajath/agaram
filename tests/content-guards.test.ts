import { describe, expect, it } from 'vitest';
import type {
  FleetVehicle,
  GalleryEntry,
  SiteSettings,
} from '../src/lib/content';
import {
  MAX_FLEET_ENTRIES,
  MAX_GALLERY_ENTRIES,
  MAX_PHOTO_BYTES,
  REQUIRED_SERVICE_SLUGS,
  findForbiddenLicenceWords,
  findPlaceholders,
  validateClaimProofs,
  validateFleetVehicles,
  validateGalleryEntries,
  validateServicesAndDistricts,
} from '../src/lib/guards';

function makeSiteSettings(overrides: Partial<SiteSettings> = {}): SiteSettings {
  return {
    businessName: 'Example Ambulance',
    ownerContact: 'Test Owner',
    domain: 'example.test',
    oneLineStatement: 'Ambulance transport across Southern Tamil Nadu.',
    primaryPhone: '+91 90000 00001',
    whatsappNumber: '+91 90000 00002',
    whatsappGreeting: 'Hello, I would like to enquire.',
    email: 'contact@example.test',
    address: {
      street: '10 Main Road',
      locality: 'Palayamkottai',
      city: 'Tirunelveli',
      district: 'Tirunelveli',
      state: 'Tamil Nadu',
      pinCode: '627002',
    },
    mapLink: 'https://maps.example.test/pin',
    businessHoursText: '24 hours a day, 7 days a week',
    is24x7: true,
    districtsServed: ['Tirunelveli'],
    socialLinks: [],
    googleBusinessProfileUrl: '',
    logo: 'content/images/brand/logo.png',
    defaultSharingImage: 'content/images/brand/og-default.png',
    claims: [],
    affiliations: [],
    licences: [],
    ...overrides,
  };
}

function makeGalleryEntry(overrides: Partial<GalleryEntry> = {}): GalleryEntry {
  return {
    title: 'District Marathon Standby',
    photos: [{ src: 'content/images/gallery/marathon-1.jpg', alt: 'Standby' }],
    description: 'Medical standby team stationed near the finish line.',
    location: 'Tirunelveli',
    hidden: false,
    ...overrides,
  };
}

function makeFleetVehicle(overrides: Partial<FleetVehicle> = {}): FleetVehicle {
  return {
    displayName: 'ALS Unit 1',
    vehicleTypeLabel: 'Advanced Life Support',
    photos: [{ src: 'content/images/fleet/als-1.webp', alt: 'ALS unit' }],
    equipmentList: ['Multipara monitor', 'Oxygen cylinder'],
    displayOrder: 1,
    hidden: false,
    ...overrides,
  };
}

describe('findPlaceholders', () => {
  it('detects PLACEHOLDER in nested objects and arrays with dotted and indexed paths', () => {
    const fixture = {
      address: {
        street: 'PLACEHOLDER',
        city: 'Tirunelveli',
      },
      items: [
        { label: 'Valid' },
        { label: 'Needs PLACEHOLDER value' },
      ],
    };

    const errors = findPlaceholders(fixture, 'content/site-settings.json');
    expect(errors).toHaveLength(2);
    expect(errors.map((error) => error.field)).toEqual([
      'address.street',
      'items[1].label',
    ]);
  });

  it('is case-sensitive and ignores lowercase placeholder', () => {
    const errors = findPlaceholders(
      { note: 'This placeholder text is lowercase.' },
      'content/about.json'
    );
    expect(errors).toEqual([]);
  });
});

describe('validateClaimProofs', () => {
  it('flags missing proof fields on published claims, affiliations, and licences', () => {
    const settings = makeSiteSettings({
      claims: [
        {
          type: 'years_of_service',
          label: 'Years of service',
          value: '',
          showOnSite: true,
          proofNote: '   ',
          lastVerifiedDate: '',
        },
      ],
      affiliations: [
        {
          name: '',
          proofNote: '',
          lastVerifiedDate: '   ',
          showOnSite: true,
        },
      ],
      licences: [
        {
          nameOrNumber: '',
          issuingAuthority: '',
          validUntil: '',
          proofNote: '',
          showOnSite: true,
        },
      ],
    });

    const errors = validateClaimProofs(settings);
    const fields = errors.map((error) => error.field);

    expect(fields).toEqual([
      'claims[0].value',
      'claims[0].proofNote',
      'claims[0].lastVerifiedDate',
      'affiliations[0].name',
      'affiliations[0].proofNote',
      'affiliations[0].lastVerifiedDate',
      'licences[0].nameOrNumber',
      'licences[0].issuingAuthority',
      'licences[0].validUntil',
      'licences[0].proofNote',
    ]);
  });

  it('ignores entries with showOnSite set to false and passes complete published entries', () => {
    const settings = makeSiteSettings({
      claims: [
        {
          type: 'fleet_size',
          label: 'Fleet size',
          value: '',
          showOnSite: false,
          proofNote: '',
          lastVerifiedDate: '',
        },
        {
          type: 'trips_served',
          label: 'Trips served',
          value: '500+',
          showOnSite: true,
          proofNote: 'Dispatch log verified',
          lastVerifiedDate: '2026-12-01',
        },
      ],
      affiliations: [
        {
          name: '',
          proofNote: '',
          lastVerifiedDate: '',
          showOnSite: false,
        },
      ],
      licences: [
        {
          nameOrNumber: '',
          issuingAuthority: '',
          validUntil: '',
          proofNote: '',
          showOnSite: false,
        },
      ],
    });

    expect(validateClaimProofs(settings)).toEqual([]);
  });
});

describe('findForbiddenLicenceWords', () => {
  it('flags forbidden registration words when no licence is published', () => {
    const errors = findForbiddenLicenceWords(
      'We operate a licensed ambulance fleet with Certified paramedics.',
      'content/about.json',
      false
    );
    expect(errors).toHaveLength(2);
    expect(errors.every((error) => error.rule === 'forbidden-licence-word')).toBe(
      true
    );
  });

  it('returns an empty array when a licence is published', () => {
    const errors = findForbiddenLicenceWords(
      'We operate a licensed ambulance fleet with Certified paramedics.',
      'content/about.json',
      true
    );
    expect(errors).toEqual([]);
  });
});

describe('validateGalleryEntries', () => {
  it('passes a valid gallery entry with valid file size', () => {
    const errors = validateGalleryEntries(
      [{ filePath: 'content/gallery/marathon.json', entry: makeGalleryEntry() }],
      () => 1024 * 250
    );
    expect(errors).toEqual([]);
  });

  it('enforces the maximum of 50 entries and skips hidden entries', () => {
    const hiddenInvalid = makeGalleryEntry({
      title: '',
      photos: [],
      hidden: true,
    });
    expect(
      validateGalleryEntries([
        { filePath: 'content/gallery/hidden.json', entry: hiddenInvalid },
      ])
    ).toEqual([]);

    const overLimit = Array.from({ length: MAX_GALLERY_ENTRIES + 1 }, (_, i) => ({
      filePath: `content/gallery/entry-${i}.json`,
      entry: makeGalleryEntry(),
    }));
    const limitErrors = validateGalleryEntries(overLimit);
    expect(limitErrors.some((error) => error.rule === 'gallery-max-entries')).toBe(
      true
    );
  });

  it('flags title, photo count, extension, missing file, oversized file, description, and location violations', () => {
    const emptyTitleAndZeroPhotos = validateGalleryEntries([
      {
        filePath: 'content/gallery/bad-1.json',
        entry: makeGalleryEntry({
          title: '   ',
          photos: [],
          description: 'D'.repeat(501),
          location: 'L'.repeat(101),
        }),
      },
    ]);
    expect(emptyTitleAndZeroPhotos.map((error) => error.rule)).toEqual([
      'gallery-title-required',
      'gallery-photo-count',
      'gallery-description-length',
      'gallery-location-length',
    ]);

    const overlongTitleAndFourPhotos = validateGalleryEntries([
      {
        filePath: 'content/gallery/bad-2.json',
        entry: makeGalleryEntry({
          title: 'T'.repeat(101),
          photos: [
            { src: 'a.jpg' },
            { src: 'b.jpg' },
            { src: 'c.jpg' },
            { src: 'd.jpg' },
          ],
        }),
      },
    ]);
    expect(overlongTitleAndFourPhotos.map((error) => error.rule)).toEqual([
      'gallery-title-length',
      'gallery-photo-count',
    ]);

    const fileErrors = validateGalleryEntries(
      [
        {
          filePath: 'content/gallery/bad-3.json',
          entry: makeGalleryEntry({
            photos: [
              { src: 'content/images/gallery/anim.gif' },
              { src: 'content/images/gallery/missing.jpg' },
              { src: 'content/images/gallery/huge.png' },
            ],
          }),
        },
      ],
      (src) => {
        if (src.endsWith('missing.jpg')) {
          return null;
        }
        if (src.endsWith('huge.png')) {
          return MAX_PHOTO_BYTES + 1;
        }
        return 1024;
      }
    );
    expect(fileErrors.map((error) => error.rule)).toEqual([
      'gallery-photo-extension',
      'gallery-photo-missing',
      'gallery-photo-size',
    ]);
  });
});

describe('validateFleetVehicles', () => {
  it('passes a valid fleet vehicle', () => {
    const errors = validateFleetVehicles([
      { filePath: 'content/fleet/als-1.json', entry: makeFleetVehicle() },
    ]);
    expect(errors).toEqual([]);
  });

  it('enforces the maximum of 20 entries and skips hidden entries', () => {
    const hiddenInvalid = makeFleetVehicle({
      photos: [],
      equipmentList: [],
      displayOrder: 1.5,
      hidden: true,
    });
    expect(
      validateFleetVehicles([
        { filePath: 'content/fleet/hidden.json', entry: hiddenInvalid },
      ])
    ).toEqual([]);

    const overLimit = Array.from({ length: MAX_FLEET_ENTRIES + 1 }, (_, i) => ({
      filePath: `content/fleet/unit-${i}.json`,
      entry: makeFleetVehicle({ displayOrder: i + 1 }),
    }));
    const limitErrors = validateFleetVehicles(overLimit);
    expect(limitErrors.some((error) => error.rule === 'fleet-max-entries')).toBe(
      true
    );
  });

  it('flags 0 or 6 photos, disallowed extensions, empty equipmentList, and non-integer displayOrder', () => {
    const zeroPhotoErrors = validateFleetVehicles([
      {
        filePath: 'content/fleet/bad-1.json',
        entry: makeFleetVehicle({
          photos: [],
          equipmentList: ['   '],
          displayOrder: 2.5,
        }),
      },
    ]);
    expect(zeroPhotoErrors.map((error) => error.rule)).toEqual([
      'fleet-photo-count',
      'fleet-equipment-required',
      'fleet-display-order-integer',
    ]);

    const sixPhotoErrors = validateFleetVehicles([
      {
        filePath: 'content/fleet/bad-2.json',
        entry: makeFleetVehicle({
          photos: [
            { src: '1.jpg' },
            { src: '2.jpg' },
            { src: '3.jpg' },
            { src: '4.jpg' },
            { src: '5.jpg' },
            { src: '6.jpg' },
          ],
        }),
      },
    ]);
    expect(sixPhotoErrors.map((error) => error.rule)).toEqual([
      'fleet-photo-count',
    ]);

    const badExtErrors = validateFleetVehicles([
      {
        filePath: 'content/fleet/bad-3.json',
        entry: makeFleetVehicle({
          photos: [{ src: 'content/images/fleet/unit.gif' }],
        }),
      },
    ]);
    expect(badExtErrors.map((error) => error.rule)).toEqual([
      'fleet-photo-extension',
    ]);
  });
});

describe('validateServicesAndDistricts', () => {
  it('passes with all 6 required service slugs and at least 1 district', () => {
    const errors = validateServicesAndDistricts(
      [...REQUIRED_SERVICE_SLUGS],
      makeSiteSettings({ districtsServed: ['Tirunelveli'] })
    );
    expect(errors).toEqual([]);
  });

  it('flags missing service slugs and empty districtsServed', () => {
    const partialSlugs = REQUIRED_SERVICE_SLUGS.filter(
      (slug) => slug !== 'cardiac'
    );
    const errors = validateServicesAndDistricts(
      partialSlugs,
      makeSiteSettings({ districtsServed: [] })
    );

    expect(errors.map((error) => error.rule)).toEqual([
      'required-service-missing',
      'districts-served-required',
    ]);
  });
});
