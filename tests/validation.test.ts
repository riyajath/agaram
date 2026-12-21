import { describe, expect, it } from 'vitest';
import {
  EVENT_TYPES,
  REQUIREMENT_TYPES,
  getTodayIsoDate,
  isValidPhone,
  validateEventForm,
  validateHospitalForm,
  type EventFormRawValues,
  type HospitalFormRawValues,
} from '../src/lib/validation';

const FIXED_TODAY = '2027-01-10';
const TEST_PHONE = '+91 90000 00001';

function makeValidEventValues(
  overrides: Partial<EventFormRawValues> = {}
): EventFormRawValues {
  return {
    name: 'Arjun Kumar',
    phone: TEST_PHONE,
    organisation: 'Southern Sports Club',
    eventType: EVENT_TYPES[0],
    eventDate: '2027-01-12',
    venue: 'VOC Ground, Tirunelveli',
    ...overrides,
  };
}

function makeValidHospitalValues(
  overrides: Partial<HospitalFormRawValues> = {}
): HospitalFormRawValues {
  return {
    name: 'Dr. Priya Nair',
    phone: TEST_PHONE,
    organisation: 'City Care Hospital',
    requirementType: REQUIREMENT_TYPES[0],
    ...overrides,
  };
}

describe('validation constants and date helper', () => {
  it('exposes expected event and requirement types', () => {
    expect(EVENT_TYPES).toContain('Political event');
    expect(EVENT_TYPES).toContain('Other');
    expect(REQUIREMENT_TYPES).toContain('One-time transfer');
    expect(REQUIREMENT_TYPES).toContain('Tie-up or partnership');
  });

  it('formats a Date into local YYYY-MM-DD', () => {
    expect(getTodayIsoDate(new Date(2027, 0, 5))).toBe('2027-01-05');
  });
});

describe('isValidPhone', () => {
  it('accepts 10 to 15 digits with optional leading plus, spaces, dashes, and parentheses', () => {
    expect(isValidPhone('9000000001')).toBe(true);
    expect(isValidPhone('+91 90000 00001')).toBe(true);
    expect(isValidPhone('+91 (900) 000-0001')).toBe(true);
    expect(isValidPhone('123456789012345')).toBe(true);
  });

  it('rejects fewer than 10 digits, more than 15 digits, letters, and symbols', () => {
    expect(isValidPhone('900000001')).toBe(false);
    expect(isValidPhone('1234567890123456')).toBe(false);
    expect(isValidPhone('+91 90000 ABC01')).toBe(false);
    expect(isValidPhone('90000#00001')).toBe(false);
    expect(isValidPhone('91+9000000001')).toBe(false);
    expect(isValidPhone('   ')).toBe(false);
  });
});

describe('validateEventForm', () => {
  it('passes valid minimal input, trims values, and omits empty optional fields', () => {
    const result = validateEventForm(
      makeValidEventValues({
        name: '  Arjun Kumar  ',
        phone: `  ${TEST_PHONE}  `,
        organisation: '  Southern Sports Club  ',
        venue: '  Tirunelveli  ',
        expectedCrowd: '   ',
        startTime: '',
        endTime: '  ',
        supportNeeded: '   ',
      }),
      FIXED_TODAY
    );

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.data).toEqual({
        name: 'Arjun Kumar',
        phone: TEST_PHONE,
        organisation: 'Southern Sports Club',
        eventType: EVENT_TYPES[0],
        eventDate: '2027-01-12',
        venue: 'Tirunelveli',
      });
      expect('expectedCrowd' in result.data).toBe(false);
      expect('startTime' in result.data).toBe(false);
      expect('endTime' in result.data).toBe(false);
      expect('supportNeeded' in result.data).toBe(false);
    }
  });

  it('passes valid full input including boundary date equal to todayIso', () => {
    const result = validateEventForm(
      makeValidEventValues({
        eventDate: FIXED_TODAY,
        expectedCrowd: '2500',
        startTime: '09:00',
        endTime: '17:30',
        supportNeeded: '  1 ALS unit with oxygen  ',
      }),
      FIXED_TODAY
    );

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.data.expectedCrowd).toBe(2500);
      expect(result.data.startTime).toBe('09:00');
      expect(result.data.endTime).toBe('17:30');
      expect(result.data.supportNeeded).toBe('1 ALS unit with oxygen');
    }
  });

  it('fails on short and long name, invalid phone, and short and long organisation', () => {
    const shortRes = validateEventForm(
      makeValidEventValues({
        name: 'A',
        phone: '12345',
        organisation: 'X',
      }),
      FIXED_TODAY
    );
    expect(shortRes.valid).toBe(false);
    if (!shortRes.valid) {
      expect(shortRes.errors.name).toBeDefined();
      expect(shortRes.errors.phone).toBeDefined();
      expect(shortRes.errors.organisation).toBeDefined();
    }

    const longRes = validateEventForm(
      makeValidEventValues({
        name: 'A'.repeat(81),
        organisation: 'B'.repeat(101),
      }),
      FIXED_TODAY
    );
    expect(longRes.valid).toBe(false);
    if (!longRes.valid) {
      expect(longRes.errors.name).toBeDefined();
      expect(longRes.errors.organisation).toBeDefined();
    }
  });

  it('fails on invalid eventType, invalid calendar date, past eventDate, and short or long venue', () => {
    const invalidDateRes = validateEventForm(
      makeValidEventValues({
        eventType: 'Private party',
        eventDate: '2027-02-30',
        venue: 'A',
      }),
      FIXED_TODAY
    );
    expect(invalidDateRes.valid).toBe(false);
    if (!invalidDateRes.valid) {
      expect(invalidDateRes.errors.eventType).toBeDefined();
      expect(invalidDateRes.errors.eventDate).toBeDefined();
      expect(invalidDateRes.errors.venue).toBeDefined();
    }

    const pastDateRes = validateEventForm(
      makeValidEventValues({
        eventDate: '2027-01-09',
        venue: 'V'.repeat(121),
      }),
      FIXED_TODAY
    );
    expect(pastDateRes.valid).toBe(false);
    if (!pastDateRes.valid) {
      expect(pastDateRes.errors.eventDate).toBeDefined();
      expect(pastDateRes.errors.venue).toBeDefined();
    }
  });

  it('fails on invalid expectedCrowd values', () => {
    for (const invalidCrowd of ['0', '1000001', '12.5', 'abc']) {
      const result = validateEventForm(
        makeValidEventValues({ expectedCrowd: invalidCrowd }),
        FIXED_TODAY
      );
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.errors.expectedCrowd).toBeDefined();
      }
    }
  });

  it('fails on invalid startTime/endTime, endTime <= startTime, and supportNeeded over 120 chars', () => {
    const badTimeRes = validateEventForm(
      makeValidEventValues({
        startTime: '25:00',
        endTime: '12:60',
        supportNeeded: 'S'.repeat(121),
      }),
      FIXED_TODAY
    );
    expect(badTimeRes.valid).toBe(false);
    if (!badTimeRes.valid) {
      expect(badTimeRes.errors.startTime).toBeDefined();
      expect(badTimeRes.errors.endTime).toBeDefined();
      expect(badTimeRes.errors.supportNeeded).toBeDefined();
    }

    for (const [startTime, endTime] of [
      ['14:00', '14:00'],
      ['14:00', '13:30'],
    ] as const) {
      const orderRes = validateEventForm(
        makeValidEventValues({ startTime, endTime }),
        FIXED_TODAY
      );
      expect(orderRes.valid).toBe(false);
      if (!orderRes.valid) {
        expect(orderRes.errors.endTime).toBeDefined();
      }
    }
  });
});

describe('validateHospitalForm', () => {
  it('passes valid minimal input and omits empty optional fields', () => {
    const result = validateHospitalForm(
      makeValidHospitalValues({
        name: '  Dr. Priya Nair  ',
        phone: ` ${TEST_PHONE} `,
        organisation: '  City Care Hospital  ',
        designation: '   ',
        notes: '',
      })
    );

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.data).toEqual({
        name: 'Dr. Priya Nair',
        phone: TEST_PHONE,
        organisation: 'City Care Hospital',
        requirementType: REQUIREMENT_TYPES[0],
      });
      expect('designation' in result.data).toBe(false);
      expect('notes' in result.data).toBe(false);
    }
  });

  it('passes valid full input', () => {
    const result = validateHospitalForm(
      makeValidHospitalValues({
        designation: '  Medical Superintendent  ',
        requirementType: 'Contract',
        notes: '  Monthly standby contract inquiry  ',
      })
    );

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.data.designation).toBe('Medical Superintendent');
      expect(result.data.requirementType).toBe('Contract');
      expect(result.data.notes).toBe('Monthly standby contract inquiry');
    }
  });

  it('fails on invalid name, phone, organisation, designation, requirementType, and notes', () => {
    const shortRes = validateHospitalForm(
      makeValidHospitalValues({
        name: 'P',
        phone: 'invalid-phone',
        organisation: 'H',
        requirementType: 'Ad-hoc',
      })
    );
    expect(shortRes.valid).toBe(false);
    if (!shortRes.valid) {
      expect(shortRes.errors.name).toBeDefined();
      expect(shortRes.errors.phone).toBeDefined();
      expect(shortRes.errors.organisation).toBeDefined();
      expect(shortRes.errors.requirementType).toBeDefined();
    }

    const longRes = validateHospitalForm(
      makeValidHospitalValues({
        name: 'N'.repeat(81),
        organisation: 'O'.repeat(101),
        designation: 'D'.repeat(61),
        notes: 'X'.repeat(401),
      })
    );
    expect(longRes.valid).toBe(false);
    if (!longRes.valid) {
      expect(longRes.errors.name).toBeDefined();
      expect(longRes.errors.organisation).toBeDefined();
      expect(longRes.errors.designation).toBeDefined();
      expect(longRes.errors.notes).toBeDefined();
    }
  });
});
