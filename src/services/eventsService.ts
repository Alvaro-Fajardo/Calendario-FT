import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  ALARM_REGEX,
  clampNumber,
  clampString,
  ContactStatus,
  DATE_REGEX,
  FIELD_LIMITS,
  FoodTruckEvent,
  FoodTruckEventDraft,
  UserProfile,
} from '../types/events';
import { buildDateRangeArray, computeAlarmFromLead } from '../utils/dateAndAlarm';

const EVENTS_COLLECTION = 'events';
const USERS_COLLECTION = 'users';

function generateDocId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${randomPart}`.slice(0, 64);
}

function sanitizeEventDraft(draft: FoodTruckEventDraft, ownerId: string) {
  const startDate = DATE_REGEX.test(draft.startDate)
    ? draft.startDate
    : new Date().toISOString().slice(0, 10);
  const endDate =
    DATE_REGEX.test(draft.endDate) && draft.endDate >= startDate ? draft.endDate : startDate;

  const eventDates = buildDateRangeArray(startDate, endDate, draft.eventDates || []);
  const safeDates = eventDates.length > 0 ? eventDates : [startDate];
  const derivedYear = Number(startDate.slice(0, 4)) || new Date().getFullYear();

  const validStatuses: ContactStatus[] = ['pendiente', 'contactado', 'confirmado', 'descartado'];
  const contactStatus: ContactStatus = validStatuses.includes(draft.contactStatus)
    ? draft.contactStatus
    : 'pendiente';

  const alarmDateTime =
    draft.alarmDateTime && ALARM_REGEX.test(draft.alarmDateTime)
      ? clampString(draft.alarmDateTime, FIELD_LIMITS.alarmDateTime)
      : '';

  return {
    ownerId,
    name: clampString(draft.name || 'Evento sin nombre', FIELD_LIMITS.name) || 'Evento sin nombre',
    contactPerson: clampString(draft.contactPerson || '', FIELD_LIMITS.contactPerson),
    phone: clampString(draft.phone || '', FIELD_LIMITS.phone),
    email: clampString(draft.email || '', FIELD_LIMITS.email),
    website: clampString(draft.website || '', FIELD_LIMITS.website),
    location: clampString(draft.location || '', FIELD_LIMITS.location),
    startDate,
    endDate,
    eventDates: safeDates,
    year: clampNumber(Math.round(draft.year || derivedYear), 2000, 2100),
    eventType: clampString(draft.eventType || 'Otro', FIELD_LIMITS.eventType),
    eventPrice: clampNumber(Number(draft.eventPrice) || 0, 0, 10000000),
    hoursCount: clampNumber(Number(draft.hoursCount) || 0, 0, 1000),
    earlyDropOff: Boolean(draft.earlyDropOff),
    earlyDropOffNotes: clampString(draft.earlyDropOffNotes || '', FIELD_LIMITS.earlyDropOffNotes),
    myOpinion: clampString(draft.myOpinion || '', FIELD_LIMITS.myOpinion),
    rating: clampNumber(Math.round(Number(draft.rating) || 0), 0, 5),
    amountBilled: clampNumber(Number(draft.amountBilled) || 0, 0, 10000000),
    canBringDrinks: (draft.canBringDrinks === 'si' || draft.canBringDrinks === 'no' ? draft.canBringDrinks : '') as '' | 'si' | 'no',
    staffDiscountPercent: clampNumber(Number(draft.staffDiscountPercent) || 0, 0, 100),
    usualProduct: (draft.usualProduct === 'si' || draft.usualProduct === 'no' ? draft.usualProduct : '') as '' | 'si' | 'no',
    productDescription: draft.usualProduct === 'no' ? clampString(draft.productDescription || '', FIELD_LIMITS.productDescription) : '',
    foodTrucksPresent: clampString(draft.foodTrucksPresent || '', FIELD_LIMITS.foodTrucksPresent),
    comments: clampString(draft.comments || '', FIELD_LIMITS.comments),
    leadMonths: clampNumber(Math.round(Number(draft.leadMonths) || 0), 0, 24),
    leadDays: clampNumber(Math.round(Number(draft.leadDays) || 0), 0, 365),
    alarmDateTime,
    repeatAlarmAnnually: Boolean(draft.repeatAlarmAnnually),
    contactStatus,
    alarmAcknowledgedForYear: clampNumber(
      Math.round(Number(draft.alarmAcknowledgedForYear) || 0),
      0,
      2100,
    ),
  };
}

export async function loadOrInitUserProfile(user: User): Promise<UserProfile> {
  const path = `${USERS_COLLECTION}/${user.uid}`;
  try {
    const ref = doc(db, USERS_COLLECTION, user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const initialProfile = {
      uid: user.uid,
      displayName: clampString(user.displayName || 'Propietario', 120),
      email: clampString(user.email || '', 200),
      defaultLeadMonths: 2,
      defaultLeadDays: 0,
      alarmSoundEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, initialProfile);
    return {
      uid: initialProfile.uid,
      displayName: initialProfile.displayName,
      email: initialProfile.email,
      defaultLeadMonths: initialProfile.defaultLeadMonths,
      defaultLeadDays: initialProfile.defaultLeadDays,
      alarmSoundEnabled: initialProfile.alarmSoundEnabled,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  prefs: { defaultLeadMonths: number; defaultLeadDays: number; alarmSoundEnabled: boolean },
): Promise<void> {
  const path = `${USERS_COLLECTION}/${uid}`;
  try {
    const ref = doc(db, USERS_COLLECTION, uid);
    await updateDoc(ref, {
      defaultLeadMonths: clampNumber(Math.round(prefs.defaultLeadMonths), 0, 24),
      defaultLeadDays: clampNumber(Math.round(prefs.defaultLeadDays), 0, 365),
      alarmSoundEnabled: Boolean(prefs.alarmSoundEnabled),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listUserEvents(uid: string): Promise<FoodTruckEvent[]> {
  const path = EVENTS_COLLECTION;
  try {
    const q = query(
      collection(db, EVENTS_COLLECTION),
      where('ownerId', '==', uid),
      limit(250),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FoodTruckEvent, 'id'>),
      }))
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createEvent(draft: FoodTruckEventDraft): Promise<FoodTruckEvent> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Usuario no autenticado.');
  const id = generateDocId('evt');
  const path = `${EVENTS_COLLECTION}/${id}`;
  const clean = sanitizeEventDraft(draft, uid);
  try {
    await setDoc(doc(db, EVENTS_COLLECTION, id), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, ...clean };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEvent(id: string, draft: FoodTruckEventDraft): Promise<FoodTruckEvent> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Usuario no autenticado.');
  const path = `${EVENTS_COLLECTION}/${id}`;
  const clean = sanitizeEventDraft(draft, uid);
  try {
    await updateDoc(doc(db, EVENTS_COLLECTION, id), {
      name: clean.name,
      contactPerson: clean.contactPerson,
      phone: clean.phone,
      email: clean.email,
      website: clean.website,
      location: clean.location,
      startDate: clean.startDate,
      endDate: clean.endDate,
      eventDates: clean.eventDates,
      year: clean.year,
      eventType: clean.eventType,
      eventPrice: clean.eventPrice,
      hoursCount: clean.hoursCount,
      earlyDropOff: clean.earlyDropOff,
      earlyDropOffNotes: clean.earlyDropOffNotes,
      myOpinion: clean.myOpinion,
      rating: clean.rating,
      amountBilled: clean.amountBilled,
      canBringDrinks: clean.canBringDrinks,
      staffDiscountPercent: clean.staffDiscountPercent,
      usualProduct: clean.usualProduct,
      productDescription: clean.productDescription,
      foodTrucksPresent: clean.foodTrucksPresent,
      comments: clean.comments,
      leadMonths: clean.leadMonths,
      leadDays: clean.leadDays,
      alarmDateTime: clean.alarmDateTime,
      repeatAlarmAnnually: clean.repeatAlarmAnnually,
      contactStatus: clean.contactStatus,
      alarmAcknowledgedForYear: clean.alarmAcknowledgedForYear,
      updatedAt: serverTimestamp(),
    });
    return { id, ...clean };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function quickUpdateAlarmStatus(
  id: string,
  payload: {
    contactStatus: ContactStatus;
    alarmAcknowledgedForYear: number;
    alarmDateTime?: string;
  },
): Promise<void> {
  const path = `${EVENTS_COLLECTION}/${id}`;
  try {
    const updateBody: Record<string, unknown> = {
      contactStatus: payload.contactStatus,
      alarmAcknowledgedForYear: clampNumber(Math.round(payload.alarmAcknowledgedForYear), 0, 2100),
      updatedAt: serverTimestamp(),
    };
    if (payload.alarmDateTime !== undefined) {
      updateBody.alarmDateTime =
        payload.alarmDateTime && ALARM_REGEX.test(payload.alarmDateTime)
          ? payload.alarmDateTime
          : '';
    }
    await updateDoc(doc(db, EVENTS_COLLECTION, id), updateBody);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEvent(id: string): Promise<void> {
  const path = `${EVENTS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, EVENTS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleEvents(uid: string): Promise<FoodTruckEvent[]> {
  const path = EVENTS_COLLECTION;
  const nowYear = new Date().getFullYear();
  const prevYear = nowYear - 1;
  const twoYearsAgo = nowYear - 2;

  const samples: FoodTruckEventDraft[] = [
    {
      name: 'Festival Gastronómico Jardines del Sur',
      contactPerson: 'Laura Mendoza',
      phone: '+34 612 480 912',
      email: 'laura@festivaljardines.es',
      website: 'https://festivaljardines.es',
      location: 'Parque Central, Sevilla',
      startDate: `${prevYear}-06-14`,
      endDate: `${prevYear}-06-16`,
      eventDates: [`${prevYear}-06-14`, `${prevYear}-06-15`, `${prevYear}-06-16`],
      year: prevYear,
      eventType: 'Festival',
      eventPrice: 1800,
      hoursCount: 28,
      earlyDropOff: true,
      earlyDropOffNotes: 'Montaje y acometida eléctrica obligatoria el jueves 13 a las 17:00.',
      myOpinion: 'Muy buena afluencia nocturna. El sábado por la noche superamos previsiones.',
      rating: 5,
      amountBilled: 4650,
      foodTrucksPresent: 'La Brioche Rodante, Tacos del Norte, Dulce Caravana',
      comments: 'Pedir parcela cerca del escenario acústico en la próxima edición. Toma de 32A.',
      leadMonths: 3,
      leadDays: 0,
      alarmDateTime: computeAlarmFromLead(`${nowYear}-06-14`, 3, 0, '10:00', false),
      repeatAlarmAnnually: true,
      contactStatus: 'pendiente',
      alarmAcknowledgedForYear: 0,
    },
    {
      name: 'Feria de Artesanía y Diseño',
      contactPerson: 'Carlos Serrano',
      phone: '+34 655 301 224',
      email: 'eventos@feriadeldiseno.org',
      website: 'https://feriadeldiseno.org',
      location: 'Recinto Ferial Norte, Valencia',
      startDate: `${twoYearsAgo}-09-21`,
      endDate: `${twoYearsAgo}-09-22`,
      eventDates: [`${twoYearsAgo}-09-21`, `${twoYearsAgo}-09-22`],
      year: twoYearsAgo,
      eventType: 'Feria',
      eventPrice: 950,
      hoursCount: 18,
      earlyDropOff: false,
      earlyDropOffNotes: '',
      myOpinion: 'Público familiar de mediodía, margen estable y organización puntual.',
      rating: 4,
      amountBilled: 2890,
      foodTrucksPresent: 'Café Vintage, Crepería Verde',
      comments: 'Recordar llevar toldo lateral por el sol de tarde.',
      leadMonths: 2,
      leadDays: 15,
      alarmDateTime: computeAlarmFromLead(`${nowYear}-09-21`, 2, 15, '09:30', false),
      repeatAlarmAnnually: true,
      contactStatus: 'contactado',
      alarmAcknowledgedForYear: prevYear,
    },
    {
      name: 'Encuentro Corporativo Grupo Alerce',
      contactPerson: 'Marta Domínguez',
      phone: '+34 678 194 550',
      email: 'mdominguez@grupoalerce.com',
      website: 'https://grupoalerce.com',
      location: 'Finca Los Robles, Madrid',
      startDate: `${nowYear}-05-08`,
      endDate: `${nowYear}-05-08`,
      eventDates: [`${nowYear}-05-08`],
      year: nowYear,
      eventType: 'Corporativo',
      eventPrice: 2200,
      hoursCount: 7,
      earlyDropOff: true,
      earlyDropOffNotes: 'Dejar remolque la tarde anterior antes de las 19:30 por acceso estrecho.',
      myOpinion: 'Evento privado cerrado por tarifa fija. Muy cómodo de trabajar.',
      rating: 5,
      amountBilled: 2450,
      foodTrucksPresent: 'Exclusividad',
      comments: 'Menú cerrado para 140 asistentes con opción vegana.',
      leadMonths: 2,
      leadDays: 0,
      alarmDateTime: computeAlarmFromLead(`${nowYear}-05-08`, 2, 0, '10:00', true),
      repeatAlarmAnnually: true,
      contactStatus: 'confirmado',
      alarmAcknowledgedForYear: nowYear,
    },
    {
      name: 'Mercado Nocturno de Primavera',
      contactPerson: 'Javier Roldán',
      phone: '+34 644 820 119',
      email: 'hola@mercadonocturno.es',
      website: 'https://mercadonocturno.es',
      location: 'Paseo Marítimo, Málaga',
      startDate: `${nowYear + 1}-04-17`,
      endDate: `${nowYear + 1}-04-19`,
      eventDates: [`${nowYear + 1}-04-17`, `${nowYear + 1}-04-18`, `${nowYear + 1}-04-19`],
      year: nowYear + 1,
      eventType: 'Mercado',
      eventPrice: 1250,
      hoursCount: 22,
      earlyDropOff: false,
      earlyDropOffNotes: '',
      myOpinion: 'Excelente ambiente de tarde-noche junto al paseo.',
      rating: 5,
      amountBilled: 0,
      foodTrucksPresent: 'Smash Corner, Heladería Artesana',
      comments: 'Alarma programada para cerrar precio de plaza con 3 meses de antelación.',
      leadMonths: 3,
      leadDays: 0,
      alarmDateTime: computeAlarmFromLead(`${nowYear + 1}-04-17`, 3, 0, '10:00', false),
      repeatAlarmAnnually: true,
      contactStatus: 'pendiente',
      alarmAcknowledgedForYear: 0,
    },
  ];

  try {
    const batch = writeBatch(db);
    const created: FoodTruckEvent[] = [];

    for (const sample of samples) {
      const id = generateDocId('evt');
      const clean = sanitizeEventDraft(sample, uid);
      batch.set(doc(db, EVENTS_COLLECTION, id), {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      created.push({ id, ...clean });
    }

    await batch.commit();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
