import { config, fields, collection, singleton } from '@keystatic/core';

export default config({
  storage: {
    kind: 'cloud',
  },
  // Replace with your actual Keystatic Cloud `<team>/<project>` slug when activating Cloud.
  cloud: {
    project: 'agaram-ambulance/website',
  },
  ui: {
    brand: {
      name: 'Site Admin',
    },
  },
  singletons: {
    siteSettings: singleton({
      label: 'Site Settings',
      path: 'content/site-settings',
      format: 'json',
      schema: {
        businessName: fields.text({
          label: 'Business name',
          validation: { isRequired: true },
        }),
        ownerContact: fields.text({
          label: 'Owner contact',
          validation: { isRequired: true },
        }),
        domain: fields.text({
          label: 'Domain',
          validation: { isRequired: true },
        }),
        oneLineStatement: fields.text({
          label: 'One-line statement',
          multiline: true,
          validation: { isRequired: true },
        }),
        primaryPhone: fields.text({
          label: 'Primary phone',
          validation: { isRequired: true },
        }),
        whatsappNumber: fields.text({
          label: 'WhatsApp number',
          description: 'Leave blank to fall back to primaryPhone',
        }),
        whatsappGreeting: fields.text({
          label: 'WhatsApp greeting',
          multiline: true,
          validation: { length: { max: 200 } },
        }),
        email: fields.text({
          label: 'Email',
          validation: { isRequired: true },
        }),
        address: fields.object(
          {
            street: fields.text({ label: 'Street' }),
            locality: fields.text({ label: 'Locality' }),
            city: fields.text({ label: 'City' }),
            district: fields.text({ label: 'District' }),
            state: fields.text({ label: 'State' }),
            pinCode: fields.text({ label: 'PIN code' }),
          },
          {
            label: 'Address',
          },
        ),
        mapLink: fields.text({
          label: 'Map link',
          description: 'External Google Maps URL only; never embedded',
        }),
        businessHoursText: fields.text({
          label: 'Business hours text',
        }),
        is24x7: fields.checkbox({
          label: 'Open 24x7',
          defaultValue: true,
        }),
        districtsServed: fields.array(fields.text({ label: 'District' }), {
          label: 'Districts served',
          itemLabel: (props) => props.value || 'District',
        }),
        socialLinks: fields.array(
          fields.object({
            platform: fields.text({ label: 'Platform' }),
            url: fields.text({ label: 'URL' }),
          }),
          {
            label: 'Social links',
            itemLabel: (props) => props.fields.platform.value || 'Social link',
            validation: { length: { max: 5 } },
          },
        ),
        googleBusinessProfileUrl: fields.text({
          label: 'Google Business Profile URL',
        }),
        logo: fields.image({
          label: 'Logo',
          directory: 'content/images/brand',
          publicPath: 'content/images/brand/',
        }),
        defaultSharingImage: fields.image({
          label: 'Default sharing image',
          directory: 'content/images/brand',
          publicPath: 'content/images/brand/',
        }),
        claims: fields.array(
          fields.object({
            type: fields.select({
              label: 'Type',
              options: [
                { label: 'Years of service', value: 'years_of_service' },
                { label: 'Fleet size', value: 'fleet_size' },
                { label: 'Trips served', value: 'trips_served' },
                { label: 'Events served', value: 'events_served' },
              ],
              defaultValue: 'years_of_service',
            }),
            label: fields.text({ label: 'Label' }),
            value: fields.text({ label: 'Value' }),
            showOnSite: fields.checkbox({
              label: 'Show on site',
              defaultValue: false,
            }),
            proofNote: fields.text({
              label: 'Proof note',
              multiline: true,
              description: 'Admin-only; never rendered in public HTML',
            }),
            lastVerifiedDate: fields.text({
              label: 'Last verified date',
              description: 'YYYY-MM-DD; admin-only',
            }),
            asOfMonthYear: fields.text({
              label: 'As of month/year',
              description: 'Optional, e.g. Dec 2026',
            }),
          }),
          {
            label: 'Claims',
            itemLabel: (props) =>
              props.fields.label.value || props.fields.type.value || 'Claim',
          },
        ),
        affiliations: fields.array(
          fields.object({
            name: fields.text({ label: 'Name' }),
            proofNote: fields.text({
              label: 'Proof note',
              multiline: true,
              description: 'Admin-only; never rendered in public HTML',
            }),
            lastVerifiedDate: fields.text({
              label: 'Last verified date',
              description: 'YYYY-MM-DD; admin-only',
            }),
            showOnSite: fields.checkbox({
              label: 'Show on site',
              defaultValue: false,
            }),
          }),
          {
            label: 'Affiliations',
            itemLabel: (props) => props.fields.name.value || 'Affiliation',
          },
        ),
        licences: fields.array(
          fields.object({
            nameOrNumber: fields.text({ label: 'Name or number' }),
            issuingAuthority: fields.text({ label: 'Issuing authority' }),
            validUntil: fields.text({ label: 'Valid until' }),
            proofNote: fields.text({
              label: 'Proof note',
              multiline: true,
              description: 'Admin-only; never rendered in public HTML',
            }),
            showOnSite: fields.checkbox({
              label: 'Show on site',
              defaultValue: false,
            }),
          }),
          {
            label: 'Licences',
            itemLabel: (props) =>
              props.fields.nameOrNumber.value || 'Licence',
          },
        ),
      },
    }),
  },
  collections: {
    gallery: collection({
      label: 'Gallery',
      path: 'content/gallery/*',
      format: 'json',
      slugField: 'title',
      schema: {
        title: fields.slug({
          name: {
            label: 'Title',
            validation: { isRequired: true, length: { max: 100 } },
          },
        }),
        photos: fields.array(
          fields.object({
            src: fields.image({
              label: 'Photo',
              directory: 'content/images/gallery',
              publicPath: 'content/images/gallery/',
              validation: { isRequired: true },
            }),
            alt: fields.text({
              label: 'Alt text (defaults to entry title if blank)',
            }),
          }),
          {
            label: 'Photos (1 to 3, JPG/PNG/WebP, max 5 MB each)',
            description:
              'Do not upload photos of patients, and use photos of identifiable people only with their consent.',
            validation: { length: { min: 1, max: 3 } },
            itemLabel: (props) => props.fields.alt.value || 'Photo',
          },
        ),
        description: fields.text({
          label: 'Description',
          multiline: true,
          validation: { length: { max: 500 } },
        }),
        eventDate: fields.date({
          label: 'Event date',
        }),
        eventType: fields.select({
          label: 'Event type',
          options: [
            { label: 'Political event', value: 'Political event' },
            { label: 'Concert', value: 'Concert' },
            { label: 'Social service', value: 'Social service' },
            { label: 'Medical camp', value: 'Medical camp' },
            { label: 'Other', value: 'Other' },
          ],
          defaultValue: 'Other',
        }),
        location: fields.text({
          label: 'Location',
          validation: { length: { max: 100 } },
        }),
        hidden: fields.checkbox({
          label: 'Hidden (draft)',
          defaultValue: false,
        }),
      },
    }),
  },
});
