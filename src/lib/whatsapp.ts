export type EventType =
  | 'Political event'
  | 'Concert'
  | 'Festival or sports'
  | 'Corporate event'
  | 'Other';

export type RequirementType =
  | 'One-time transfer'
  | 'Recurring transfers'
  | 'Contract'
  | 'Tie-up or partnership';

export interface EventEnquiryInput {
  name: string;
  phone: string;
  organisation: string;
  eventType: EventType | string;
  eventDate: string;
  venue: string;
  expectedCrowd?: number;
  startTime?: string;
  endTime?: string;
  supportNeeded?: string;
}

export interface HospitalEnquiryInput {
  name: string;
  phone: string;
  organisation: string;
  designation?: string;
  requirementType: RequirementType | string;
  notes?: string;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function resolveWhatsAppTarget(
  whatsappNumber: string,
  primaryPhone: string
): string {
  const trimmedWhatsApp = whatsappNumber.trim();
  return trimmedWhatsApp.length > 0 ? trimmedWhatsApp : primaryPhone.trim();
}

export function formatWhatsAppDate(isoDate: string): string {
  const trimmed = isoDate.trim();
  const match = ISO_DATE_PATTERN.exec(trimmed);
  if (!match) {
    return trimmed;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return trimmed;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return trimmed;
  }

  const monthLabel = SHORT_MONTHS[month - 1];
  if (!monthLabel) {
    return trimmed;
  }

  const paddedDay = String(day).padStart(2, '0');
  return `${paddedDay} ${monthLabel} ${year}`;
}

export function buildWhatsAppUrl(targetPhone: string, message: string): string {
  const digits = normalizePhoneDigits(targetPhone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildGreetingUrl(
  whatsappNumber: string,
  primaryPhone: string,
  greeting: string
): string {
  const target = resolveWhatsAppTarget(whatsappNumber, primaryPhone);
  return buildWhatsAppUrl(target, greeting);
}

export function buildEventMessage(
  input: EventEnquiryInput,
  domain: string
): string {
  const lines: string[] = [
    '*Event Support enquiry*',
    `Name: ${input.name.trim()}`,
    `Phone: ${input.phone.trim()}`,
    `Organisation: ${input.organisation.trim()}`,
    `Event type: ${input.eventType.trim()}`,
    `Date: ${formatWhatsAppDate(input.eventDate)}`,
    `Venue / district: ${input.venue.trim()}`,
  ];

  if (
    typeof input.expectedCrowd === 'number' &&
    Number.isFinite(input.expectedCrowd) &&
    input.expectedCrowd > 0
  ) {
    lines.push(`Expected crowd: ${String(input.expectedCrowd)}`);
  }

  const startTime =
    typeof input.startTime === 'string' ? input.startTime.trim() : '';
  const endTime = typeof input.endTime === 'string' ? input.endTime.trim() : '';

  if (startTime.length > 0 && endTime.length > 0) {
    lines.push(`Time: ${startTime} to ${endTime}`);
  } else if (startTime.length > 0) {
    lines.push(`Time: From ${startTime}`);
  } else if (endTime.length > 0) {
    lines.push(`Time: Until ${endTime}`);
  }

  const supportNeeded =
    typeof input.supportNeeded === 'string' ? input.supportNeeded.trim() : '';
  if (supportNeeded.length > 0) {
    lines.push(`Support needed: ${supportNeeded}`);
  }

  lines.push(`Sent from ${domain.trim()}`);
  return lines.join('\n');
}

export function buildHospitalMessage(
  input: HospitalEnquiryInput,
  domain: string
): string {
  const lines: string[] = [
    '*Hospital & Corporate enquiry*',
    `Name: ${input.name.trim()}`,
    `Phone: ${input.phone.trim()}`,
    `Organisation: ${input.organisation.trim()}`,
  ];

  const designation =
    typeof input.designation === 'string' ? input.designation.trim() : '';
  if (designation.length > 0) {
    lines.push(`Designation: ${designation}`);
  }

  lines.push(`Requirement: ${input.requirementType.trim()}`);

  const notes = typeof input.notes === 'string' ? input.notes.trim() : '';
  if (notes.length > 0) {
    lines.push(`Notes: ${notes}`);
  }

  lines.push(`Sent from ${domain.trim()}`);
  return lines.join('\n');
}

export function buildEventWhatsAppUrl(
  input: EventEnquiryInput,
  settings: { whatsappNumber: string; primaryPhone: string; domain: string }
): string {
  const target = resolveWhatsAppTarget(
    settings.whatsappNumber,
    settings.primaryPhone
  );
  const message = buildEventMessage(input, settings.domain);
  return buildWhatsAppUrl(target, message);
}

export function buildHospitalWhatsAppUrl(
  input: HospitalEnquiryInput,
  settings: { whatsappNumber: string; primaryPhone: string; domain: string }
): string {
  const target = resolveWhatsAppTarget(
    settings.whatsappNumber,
    settings.primaryPhone
  );
  const message = buildHospitalMessage(input, settings.domain);
  return buildWhatsAppUrl(target, message);
}
