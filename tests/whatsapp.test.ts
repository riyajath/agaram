import { describe, expect, it } from 'vitest';
import {
  buildEventMessage,
  buildEventWhatsAppUrl,
  buildGreetingUrl,
  buildHospitalMessage,
  buildHospitalWhatsAppUrl,
  buildWhatsAppUrl,
  formatWhatsAppDate,
  normalizePhoneDigits,
  resolveWhatsAppTarget,
  type EventEnquiryInput,
  type HospitalEnquiryInput,
} from '../src/lib/whatsapp';

const TEST_DOMAIN = 'example.test';
const TEST_PRIMARY_PHONE = '+91 90000 00001';
const TEST_WHATSAPP_PHONE = '+91 90000 00002';

describe('normalizePhoneDigits', () => {
  it('strips plus signs, spaces, dashes, and parentheses leaving digits only', () => {
    expect(normalizePhoneDigits('+91 (900) 000-0001')).toBe('919000000001');
    expect(normalizePhoneDigits('  90000-00001  ')).toBe('9000000001');
    expect(normalizePhoneDigits('00 91 90000 00001')).toBe('00919000000001');
  });
});

describe('resolveWhatsAppTarget', () => {
  it('uses whatsappNumber when non-empty', () => {
    expect(
      resolveWhatsAppTarget(`  ${TEST_WHATSAPP_PHONE}  `, TEST_PRIMARY_PHONE)
    ).toBe(TEST_WHATSAPP_PHONE);
  });

  it('falls back to primaryPhone when whatsappNumber is blank or whitespace', () => {
    expect(resolveWhatsAppTarget('', TEST_PRIMARY_PHONE)).toBe(
      TEST_PRIMARY_PHONE
    );
    expect(resolveWhatsAppTarget('   \t\n  ', ` ${TEST_PRIMARY_PHONE} `)).toBe(
      TEST_PRIMARY_PHONE
    );
  });
});

describe('formatWhatsAppDate', () => {
  it('formats valid ISO dates to DD MMM YYYY with zero timezone drift', () => {
    expect(formatWhatsAppDate('2027-01-12')).toBe('12 Jan 2027');
    expect(formatWhatsAppDate('2027-01-01')).toBe('01 Jan 2027');
    expect(formatWhatsAppDate('2027-12-31')).toBe('31 Dec 2027');
    expect(formatWhatsAppDate('2028-02-29')).toBe('29 Feb 2028');
  });

  it('passes through invalid calendar dates and non-ISO strings unchanged', () => {
    expect(formatWhatsAppDate('2027-02-30')).toBe('2027-02-30');
    expect(formatWhatsAppDate('2027-02-29')).toBe('2027-02-29');
    expect(formatWhatsAppDate('2027-13-01')).toBe('2027-13-01');
    expect(formatWhatsAppDate('12/01/2027')).toBe('12/01/2027');
  });
});

describe('buildEventMessage', () => {
  it('formats full event enquiry with exact layout and both start and end times', () => {
    const input: EventEnquiryInput = {
      name: '  Arjun Kumar  ',
      phone: TEST_PRIMARY_PHONE,
      organisation: '  Southern Sports Club  ',
      eventType: 'Festival or sports',
      eventDate: '2027-01-12',
      venue: '  VOC Ground, Tirunelveli  ',
      expectedCrowd: 5000,
      startTime: '08:00',
      endTime: '18:30',
      supportNeeded: '  2 ALS ambulances with standby crew  ',
    };

    const expected = [
      '*Event Support enquiry*',
      'Name: Arjun Kumar',
      `Phone: ${TEST_PRIMARY_PHONE}`,
      'Organisation: Southern Sports Club',
      'Event type: Festival or sports',
      'Date: 12 Jan 2027',
      'Venue / district: VOC Ground, Tirunelveli',
      'Expected crowd: 5000',
      'Time: 08:00 to 18:30',
      'Support needed: 2 ALS ambulances with standby crew',
      `Sent from ${TEST_DOMAIN}`,
    ].join('\n');

    expect(buildEventMessage(input, TEST_DOMAIN)).toBe(expected);
  });

  it('formats startTime only as "Time: From HH:MM"', () => {
    const input: EventEnquiryInput = {
      name: 'Meena Devi',
      phone: TEST_PRIMARY_PHONE,
      organisation: 'Community Trust',
      eventType: 'Concert',
      eventDate: '2027-03-05',
      venue: 'Palayamkottai',
      startTime: '17:00',
    };

    const message = buildEventMessage(input, TEST_DOMAIN);
    expect(message).toContain('\nTime: From 17:00\n');
  });

  it('omits empty optional lines and ends with Sent from domain', () => {
    const input: EventEnquiryInput = {
      name: 'Karthik',
      phone: TEST_PRIMARY_PHONE,
      organisation: 'Town Association',
      eventType: 'Other',
      eventDate: '2027-06-20',
      venue: 'Tenkasi',
      startTime: '   ',
      endTime: '',
      supportNeeded: '   ',
    };

    const expected = [
      '*Event Support enquiry*',
      'Name: Karthik',
      `Phone: ${TEST_PRIMARY_PHONE}`,
      'Organisation: Town Association',
      'Event type: Other',
      'Date: 20 Jun 2027',
      'Venue / district: Tenkasi',
      `Sent from ${TEST_DOMAIN}`,
    ].join('\n');

    const message = buildEventMessage(input, TEST_DOMAIN);
    expect(message).toBe(expected);
    expect(message).not.toContain('Expected crowd:');
    expect(message).not.toContain('Time:');
    expect(message).not.toContain('Support needed:');
  });
});

describe('buildHospitalMessage', () => {
  it('formats full hospital enquiry with exact layout', () => {
    const input: HospitalEnquiryInput = {
      name: '  Dr. Priya Nair  ',
      phone: TEST_PRIMARY_PHONE,
      organisation: '  City Care Hospital  ',
      designation: '  Operations Manager  ',
      requirementType: 'Contract',
      notes: '  Inter-facility ICU transfers across districts  ',
    };

    const expected = [
      '*Hospital & Corporate enquiry*',
      'Name: Dr. Priya Nair',
      `Phone: ${TEST_PRIMARY_PHONE}`,
      'Organisation: City Care Hospital',
      'Designation: Operations Manager',
      'Requirement: Contract',
      'Notes: Inter-facility ICU transfers across districts',
      `Sent from ${TEST_DOMAIN}`,
    ].join('\n');

    expect(buildHospitalMessage(input, TEST_DOMAIN)).toBe(expected);
  });

  it('omits empty Designation and Notes and ends with Sent from domain', () => {
    const input: HospitalEnquiryInput = {
      name: 'Suresh Babu',
      phone: TEST_PRIMARY_PHONE,
      organisation: 'Industrial Park',
      designation: '   ',
      requirementType: 'One-time transfer',
      notes: '',
    };

    const expected = [
      '*Hospital & Corporate enquiry*',
      'Name: Suresh Babu',
      `Phone: ${TEST_PRIMARY_PHONE}`,
      'Organisation: Industrial Park',
      'Requirement: One-time transfer',
      `Sent from ${TEST_DOMAIN}`,
    ].join('\n');

    const message = buildHospitalMessage(input, TEST_DOMAIN);
    expect(message).toBe(expected);
    expect(message).not.toContain('Designation:');
    expect(message).not.toContain('Notes:');
  });
});

describe('WhatsApp URL builders', () => {
  it('round-trips special characters, newlines, and Unicode cleanly', () => {
    const rawMessage =
      'Hello & welcome?\nVenue: திருநெல்வேலி (Main Gate #2)\nA=1&B=2';
    const url = buildWhatsAppUrl(TEST_WHATSAPP_PHONE, rawMessage);
    const parsed = new URL(url);

    expect(parsed.origin).toBe('https://wa.me');
    expect(parsed.pathname).toBe('/919000000002');
    expect(parsed.searchParams.get('text')).toBe(rawMessage);
  });

  it('uses fallback primaryPhone in buildGreetingUrl when whatsappNumber is blank', () => {
    const greeting = 'Hello, I need ambulance details.';
    const url = buildGreetingUrl('   ', TEST_PRIMARY_PHONE, greeting);
    const parsed = new URL(url);

    expect(parsed.pathname).toBe('/919000000001');
    expect(parsed.searchParams.get('text')).toBe(greeting);
  });

  it('builds valid encoded URLs for max-length event and hospital enquiries', () => {
    const maxEventInput: EventEnquiryInput = {
      name: 'A'.repeat(80),
      phone: '+91 90000 00001',
      organisation: 'B'.repeat(100),
      eventType: 'Corporate event',
      eventDate: '2027-11-15',
      venue: 'C'.repeat(120),
      expectedCrowd: 1_000_000,
      startTime: '06:00',
      endTime: '22:00',
      supportNeeded: 'D'.repeat(120),
    };

    const eventUrl = buildEventWhatsAppUrl(maxEventInput, {
      whatsappNumber: '',
      primaryPhone: TEST_PRIMARY_PHONE,
      domain: TEST_DOMAIN,
    });
    const parsedEventUrl = new URL(eventUrl);
    expect(parsedEventUrl.pathname).toBe('/919000000001');
    expect(parsedEventUrl.searchParams.get('text')).toBe(
      buildEventMessage(maxEventInput, TEST_DOMAIN)
    );

    const maxHospitalInput: HospitalEnquiryInput = {
      name: 'E'.repeat(80),
      phone: '+91 90000 00002',
      organisation: 'F'.repeat(100),
      designation: 'G'.repeat(60),
      requirementType: 'Tie-up or partnership',
      notes: 'H'.repeat(400),
    };

    const hospitalUrl = buildHospitalWhatsAppUrl(maxHospitalInput, {
      whatsappNumber: TEST_WHATSAPP_PHONE,
      primaryPhone: TEST_PRIMARY_PHONE,
      domain: TEST_DOMAIN,
    });
    const parsedHospitalUrl = new URL(hospitalUrl);
    expect(parsedHospitalUrl.pathname).toBe('/919000000002');
    expect(parsedHospitalUrl.searchParams.get('text')).toBe(
      buildHospitalMessage(maxHospitalInput, TEST_DOMAIN)
    );
  });
});
