import { ALARM_REGEX, DATE_REGEX, FoodTruckEvent } from '../types/events';

export const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export const MONTHS_SHORT_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

export const WEEKDAYS_SHORT_ES = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount || 0);
}

export function formatDateES(dateStr: string): string {
  if (!DATE_REGEX.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function formatDateTimeES(dtStr: string): string {
  if (!ALARM_REGEX.test(dtStr)) return 'Sin alarma';
  const [datePart, timePart] = dtStr.split('T');
  return `${formatDateES(datePart)} · ${timePart}`;
}

export function buildDateRangeArray(startDate: string, endDate: string, extraDates: string[] = []): string[] {
  const set = new Set<string>();
  if (DATE_REGEX.test(startDate)) {
    const start = new Date(`${startDate}T12:00:00`);
    const end = DATE_REGEX.test(endDate) && endDate >= startDate
      ? new Date(`${endDate}T12:00:00`)
      : new Date(`${startDate}T12:00:00`);

    const cursor = new Date(start);
    let safety = 0;
    while (cursor <= end && safety < 31) {
      const yyyy = cursor.getFullYear();
      const mm = String(cursor.getMonth() + 1).padStart(2, '0');
      const dd = String(cursor.getDate()).padStart(2, '0');
      set.add(`${yyyy}-${mm}-${dd}`);
      cursor.setDate(cursor.getDate() + 1);
      safety++;
    }
  }
  for (const d of extraDates) {
    if (DATE_REGEX.test(d) && set.size < 31) {
      set.add(d);
    }
  }
  return Array.from(set).sort().slice(0, 31);
}

/**
 * Calcula la fecha y hora de alarma restando meses y días de antelación respecto a startDate.
 * Si repeatNextYear es true, calcula para la edición del año siguiente (startDate + 1 año - antelación).
 */
export function computeAlarmFromLead(
  startDate: string,
  leadMonths: number,
  leadDays: number,
  timeStr = '10:00',
  forNextYearEdition = false,
): string {
  if (!DATE_REGEX.test(startDate)) return '';
  const [y, m, d] = startDate.split('-').map(Number);
  const target = new Date(y + (forNextYearEdition ? 1 : 0), m - 1, d, 12, 0, 0);
  target.setMonth(target.getMonth() - Math.max(0, leadMonths));
  target.setDate(target.getDate() - Math.max(0, leadDays));

  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  const cleanTime = /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '10:00';
  return `${yyyy}-${mm}-${dd}T${cleanTime}`;
}

export function shiftDateByYears(dateStr: string, years: number): string {
  if (!DATE_REGEX.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y + years, m - 1, d, 12, 0, 0);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export interface EvaluatedAlarm {
  event: FoodTruckEvent;
  effectiveAlarmStr: string;
  effectiveTimestamp: number;
  cycleYear: number;
  state: 'due' | 'upcoming_soon' | 'scheduled' | 'acknowledged' | 'none';
  daysRemaining: number;
}

/**
 * Evalúa cuándo salta la alarma (soportando repetición anual automática y silenciamiento por ciclo).
 */
export function evaluateEventAlarm(event: FoodTruckEvent, now: Date = new Date()): EvaluatedAlarm {
  if (!event.alarmDateTime || !ALARM_REGEX.test(event.alarmDateTime)) {
    return {
      event,
      effectiveAlarmStr: '',
      effectiveTimestamp: Infinity,
      cycleYear: 0,
      state: 'none',
      daysRemaining: Infinity,
    };
  }

  const [datePart, timePart] = event.alarmDateTime.split('T');
  const [baseYear, baseMonth, baseDay] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);

  let cycleYear = baseYear;
  if (event.repeatAlarmAnnually) {
    const currentYear = now.getFullYear();
    cycleYear = Math.max(baseYear, currentYear);
    if (event.alarmAcknowledgedForYear >= cycleYear) {
      cycleYear = event.alarmAcknowledgedForYear + 1;
    }
  }

  const effectiveDate = new Date(cycleYear, baseMonth - 1, baseDay, hour, minute, 0, 0);
  const effectiveTimestamp = effectiveDate.getTime();
  const yyyy = effectiveDate.getFullYear();
  const mm = String(effectiveDate.getMonth() + 1).padStart(2, '0');
  const dd = String(effectiveDate.getDate()).padStart(2, '0');
  const hh = String(effectiveDate.getHours()).padStart(2, '0');
  const min = String(effectiveDate.getMinutes()).padStart(2, '0');
  const effectiveAlarmStr = `${yyyy}-${mm}-${dd}T${hh}:${min}`;

  const diffMs = effectiveTimestamp - now.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (!event.repeatAlarmAnnually && event.alarmAcknowledgedForYear >= baseYear) {
    return {
      event,
      effectiveAlarmStr,
      effectiveTimestamp,
      cycleYear,
      state: 'acknowledged',
      daysRemaining,
    };
  }

  if (event.contactStatus === 'descartado') {
    return {
      event,
      effectiveAlarmStr,
      effectiveTimestamp,
      cycleYear,
      state: 'acknowledged',
      daysRemaining,
    };
  }

  if (diffMs <= 0) {
    return {
      event,
      effectiveAlarmStr,
      effectiveTimestamp,
      cycleYear,
      state: 'due',
      daysRemaining,
    };
  }

  if (daysRemaining <= 14) {
    return {
      event,
      effectiveAlarmStr,
      effectiveTimestamp,
      cycleYear,
      state: 'upcoming_soon',
      daysRemaining,
    };
  }

  return {
    event,
    effectiveAlarmStr,
    effectiveTimestamp,
    cycleYear,
    state: 'scheduled',
    daysRemaining,
  };
}

/**
 * Reproduce un timbre acústico cálido con Web Audio API cuando vence una alarma.
 */
export function playAlarmChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.65);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.7);
    });
  } catch {
    // Ignore autoplay blocks gracefully
  }
}

function escapeIcsText(text: string): string {
  return (text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsLocalDateTime(dtStr: string, addMinutes = 0): string {
  const [datePart, timePart] = dtStr.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [h, min] = timePart.split(':').map(Number);
  const dt = new Date(y, m - 1, d, h, min + addMinutes, 0);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mi = String(dt.getMinutes()).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${mi}00`;
}

/**
 * Descarga un archivo .ics compatible con Google Calendar (Android) y Apple Calendar (iPhone)
 * con alarma nativa (VALARM) y repetición anual opcional (RRULE:FREQ=YEARLY).
 */
export function downloadEventAlarmsIcs(items: EvaluatedAlarm[], filename = 'calendario-ft-alarmas.ics'): void {
  const validItems = items.filter((i) => ALARM_REGEX.test(i.effectiveAlarmStr));
  if (validItems.length === 0) return;

  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Calendario FT//Food Truck Events//ES',
    'CALSCALE:GREGORIAN',
  ];

  for (const item of validItems) {
    const ev = item.event;
    const dtStart = formatIcsLocalDateTime(item.effectiveAlarmStr, 0);
    const dtEnd = formatIcsLocalDateTime(item.effectiveAlarmStr, 30);
    const details = [
      `Evento: ${ev.name}`,
      ev.contactPerson ? `Contacto: ${ev.contactPerson}` : '',
      ev.phone ? `Teléfono: ${ev.phone}` : '',
      ev.email ? `Correo: ${ev.email}` : '',
      ev.website ? `Web: ${ev.website}` : '',
      ev.location ? `Lugar: ${ev.location}` : '',
      `Fecha del evento: ${ev.startDate}`,
      ev.comments ? `Comentarios: ${ev.comments}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:calendarioft-${ev.id}-${item.cycleYear}@calendarioft.app`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART:${dtStart}`);
    lines.push(`DTEND:${dtEnd}`);
    if (ev.repeatAlarmAnnually) {
      lines.push('RRULE:FREQ=YEARLY');
    }
    lines.push(`SUMMARY:${escapeIcsText(`Contactar cliente: ${ev.name}`)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(details)}`);
    if (ev.location) {
      lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
    }
    lines.push('BEGIN:VALARM');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeIcsText(`Recordatorio Calendario FT: contactar a ${ev.contactPerson || ev.name}`)}`);
    lines.push('TRIGGER:PT0M');
    lines.push('END:VALARM');
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

