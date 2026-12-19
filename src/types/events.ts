export type ContactStatus = 'pendiente' | 'contactado' | 'confirmado' | 'descartado';

export interface FoodTruckEvent {
  id: string;
  ownerId: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  website: string;
  location: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  eventDates: string[]; // Array of YYYY-MM-DD (max 31)
  year: number;
  eventType: string;
  eventPrice: number;
  hoursCount: number;
  earlyDropOff: boolean;
  earlyDropOffNotes: string;
  myOpinion: string;
  rating: number; // 0-5
  amountBilled: number;
  canBringDrinks?: '' | 'si' | 'no';
  staffDiscountPercent?: number;
  usualProduct?: '' | 'si' | 'no';
  productDescription?: string;
  foodTrucksPresent: string;
  comments: string;
  leadMonths: number;
  leadDays: number;
  alarmDateTime: string; // YYYY-MM-DDTHH:mm or ""
  repeatAlarmAnnually: boolean;
  contactStatus: ContactStatus;
  alarmAcknowledgedForYear: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FoodTruckEventDraft = Omit<FoodTruckEvent, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  defaultLeadMonths: number;
  defaultLeadDays: number;
  alarmSoundEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const EVENT_TYPES = [
  'Festival',
  'Feria',
  'Boda',
  'Corporativo',
  'Mercado',
  'Concierto',
  'Deportivo',
  'Privado',
  'Municipal',
  'Otro',
] as const;

export const CONTACT_STATUS_META: Record<
  ContactStatus,
  { label: string; description: string }
> = {
  pendiente: {
    label: 'Pendiente de contactar',
    description: 'Aún no se ha contactado al cliente para la próxima edición.',
  },
  contactado: {
    label: 'Contactado',
    description: 'Ya se llamó o escribió al cliente; esperando respuesta.',
  },
  confirmado: {
    label: 'Confirmado',
    description: 'Cliente recontratado o evento confirmado.',
  },
  descartado: {
    label: 'No repetir',
    description: 'Descartado para próximas temporadas.',
  },
};

export const FIELD_LIMITS = {
  name: 160,
  contactPerson: 140,
  phone: 40,
  email: 200,
  website: 300,
  location: 240,
  eventType: 80,
  earlyDropOffNotes: 300,
  myOpinion: 2000,
  foodTrucksPresent: 600,
  comments: 4000,
  productDescription: 1000,
  alarmDateTime: 32,
  maxEventDates: 31,
} as const;

export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const ALARM_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}
