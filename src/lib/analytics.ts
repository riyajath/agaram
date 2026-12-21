export type AnalyticsEvent =
  | 'call_click'
  | 'whatsapp_click'
  | 'event_form_start'
  | 'hospital_form_start'
  | 'event_form_send'
  | 'hospital_form_send';

interface UmamiTracker {
  track: (event: AnalyticsEvent) => void;
}

interface UmamiWindow extends Window {
  umami?: Partial<UmamiTracker>;
}

export function trackEvent(event: AnalyticsEvent): void {
  if (typeof window === 'undefined') {
    return;
  }

  const umamiWindow = window as UmamiWindow;
  if (typeof umamiWindow.umami?.track === 'function') {
    umamiWindow.umami.track(event);
  }
}
