import type {
  EventEnquiryInput,
  EventType,
  HospitalEnquiryInput,
  RequirementType,
} from './whatsapp';

export const EVENT_TYPES = [
  'Political event',
  'Concert',
  'Festival or sports',
  'Corporate event',
  'Other',
] as const;

export const REQUIREMENT_TYPES = [
  'One-time transfer',
  'Recurring transfers',
  'Contract',
  'Tie-up or partnership',
] as const;

export interface EventFormRawValues {
  name: string;
  phone: string;
  organisation: string;
  eventType: string;
  eventDate: string;
  venue: string;
  expectedCrowd?: string;
  startTime?: string;
  endTime?: string;
  supportNeeded?: string;
}

export interface HospitalFormRawValues {
  name: string;
  phone: string;
  organisation: string;
  designation?: string;
  requirementType: string;
  notes?: string;
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export type ValidationResult<
  TData,
  TErrors = Partial<Record<keyof TData, string>>,
> = { valid: true; data: TData } | { valid: false; errors: TErrors };

const PHONE_CHARACTERS_PATTERN = /^\+?[\d\s\-()]+$/;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_24H_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const DIGITS_ONLY_PATTERN = /^\d+$/;

const MAX_EXPECTED_CROWD = 1_000_000;

function isEventType(value: string): value is EventType {
  return (EVENT_TYPES as readonly string[]).includes(value);
}

function isRequirementType(value: string): value is RequirementType {
  return (REQUIREMENT_TYPES as readonly string[]).includes(value);
}

function isValidIsoCalendarDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function isValidPhone(phone: string): boolean {
  const trimmed = phone.trim();
  if (!PHONE_CHARACTERS_PATTERN.test(trimmed)) {
    return false;
  }

  const digitsOnly = trimmed.replace(/\D/g, '');
  return digitsOnly.length >= 10 && digitsOnly.length <= 15;
}

export function getTodayIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function validateEventForm(
  values: EventFormRawValues,
  todayIso?: string
): ValidationResult<EventEnquiryInput, FieldErrors<EventFormRawValues>> {
  const errors: FieldErrors<EventFormRawValues> = {};

  const name = values.name.trim();
  if (name.length < 2 || name.length > 80) {
    errors.name = 'Enter your name (2 to 80 characters).';
  }

  const phone = values.phone.trim();
  if (phone.length === 0) {
    errors.phone = 'Enter your phone number.';
  } else if (!isValidPhone(phone)) {
    errors.phone = 'Enter a valid phone number (10 to 15 digits).';
  }

  const organisation = values.organisation.trim();
  if (organisation.length < 2 || organisation.length > 100) {
    errors.organisation = 'Enter the organisation name (2 to 100 characters).';
  }

  const eventType = values.eventType.trim();
  if (!isEventType(eventType)) {
    errors.eventType = 'Select a valid event type.';
  }

  const eventDate = values.eventDate.trim();
  const minDate = todayIso ?? getTodayIsoDate();
  if (eventDate.length === 0) {
    errors.eventDate = 'Select an event date.';
  } else if (!isValidIsoCalendarDate(eventDate)) {
    errors.eventDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  } else if (eventDate < minDate) {
    errors.eventDate = 'Event date cannot be in the past.';
  }

  const venue = values.venue.trim();
  if (venue.length < 2 || venue.length > 120) {
    errors.venue = 'Enter the venue or district (2 to 120 characters).';
  }

  const expectedCrowdRaw =
    typeof values.expectedCrowd === 'string' ? values.expectedCrowd.trim() : '';
  let expectedCrowd: number | undefined;
  if (expectedCrowdRaw.length > 0) {
    if (!DIGITS_ONLY_PATTERN.test(expectedCrowdRaw)) {
      errors.expectedCrowd =
        'Enter expected crowd as a whole number between 1 and 1,000,000.';
    } else {
      const parsed = Number.parseInt(expectedCrowdRaw, 10);
      if (
        !Number.isSafeInteger(parsed) ||
        parsed < 1 ||
        parsed > MAX_EXPECTED_CROWD
      ) {
        errors.expectedCrowd =
          'Enter expected crowd as a whole number between 1 and 1,000,000.';
      } else {
        expectedCrowd = parsed;
      }
    }
  }

  const startTime =
    typeof values.startTime === 'string' ? values.startTime.trim() : '';
  const endTime =
    typeof values.endTime === 'string' ? values.endTime.trim() : '';

  const startTimeValid =
    startTime.length === 0 || TIME_24H_PATTERN.test(startTime);
  const endTimeValid = endTime.length === 0 || TIME_24H_PATTERN.test(endTime);

  if (!startTimeValid) {
    errors.startTime = 'Enter a valid start time in 24-hour HH:MM format.';
  }

  if (!endTimeValid) {
    errors.endTime = 'Enter a valid end time in 24-hour HH:MM format.';
  }

  if (
    startTime.length > 0 &&
    endTime.length > 0 &&
    startTimeValid &&
    endTimeValid &&
    endTime <= startTime
  ) {
    errors.endTime = 'End time must be after start time.';
  }

  const supportNeeded =
    typeof values.supportNeeded === 'string' ? values.supportNeeded.trim() : '';
  if (supportNeeded.length > 120) {
    errors.supportNeeded = 'Support needed must be 120 characters or fewer.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const data: EventEnquiryInput = {
    name,
    phone,
    organisation,
    eventType: eventType as EventType,
    eventDate,
    venue,
  };

  if (expectedCrowd !== undefined) {
    data.expectedCrowd = expectedCrowd;
  }

  if (startTime.length > 0) {
    data.startTime = startTime;
  }

  if (endTime.length > 0) {
    data.endTime = endTime;
  }

  if (supportNeeded.length > 0) {
    data.supportNeeded = supportNeeded;
  }

  return { valid: true, data };
}

export function validateHospitalForm(
  values: HospitalFormRawValues
): ValidationResult<HospitalEnquiryInput, FieldErrors<HospitalFormRawValues>> {
  const errors: FieldErrors<HospitalFormRawValues> = {};

  const name = values.name.trim();
  if (name.length < 2 || name.length > 80) {
    errors.name = 'Enter your name (2 to 80 characters).';
  }

  const phone = values.phone.trim();
  if (phone.length === 0) {
    errors.phone = 'Enter your phone number.';
  } else if (!isValidPhone(phone)) {
    errors.phone = 'Enter a valid phone number (10 to 15 digits).';
  }

  const organisation = values.organisation.trim();
  if (organisation.length < 2 || organisation.length > 100) {
    errors.organisation =
      'Enter the hospital or organisation name (2 to 100 characters).';
  }

  const designation =
    typeof values.designation === 'string' ? values.designation.trim() : '';
  if (designation.length > 60) {
    errors.designation = 'Designation must be 60 characters or fewer.';
  }

  const requirementType = values.requirementType.trim();
  if (!isRequirementType(requirementType)) {
    errors.requirementType = 'Select a valid requirement type.';
  }

  const notes = typeof values.notes === 'string' ? values.notes.trim() : '';
  if (notes.length > 400) {
    errors.notes = 'Notes must be 400 characters or fewer.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const data: HospitalEnquiryInput = {
    name,
    phone,
    organisation,
    requirementType: requirementType as RequirementType,
  };

  if (designation.length > 0) {
    data.designation = designation;
  }

  if (notes.length > 0) {
    data.notes = notes;
  }

  return { valid: true, data };
}
