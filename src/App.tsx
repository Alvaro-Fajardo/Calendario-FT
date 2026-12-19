import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { BellRing, LogOut, Plus } from 'lucide-react';
import { auth, googleProvider, testConnection } from './firebase';
import {
  createEvent,
  deleteEvent,
  listUserEvents,
  loadOrInitUserProfile,
  quickUpdateAlarmStatus,
  seedSampleEvents,
  updateEvent,
  updateUserPreferences,
} from './services/eventsService';
import {
  ContactStatus,
  FoodTruckEvent,
  FoodTruckEventDraft,
  UserProfile,
} from './types/events';
import {
  computeAlarmFromLead,
  evaluateEventAlarm,
  playAlarmChime,
  shiftDateByYears,
} from './utils/dateAndAlarm';
import { CoverPage } from './components/CoverPage';
import { AnnualCalendarView } from './components/AnnualCalendarView';
import { HistoryArchiveView } from './components/HistoryArchiveView';
import { AlarmsCenterView } from './components/AlarmsCenterView';
import { EventFormModal } from './components/EventFormModal';

type AppView = 'portada' | 'calendario' | 'historial' | 'alarmas';

export default function App() {
  const [view, setView] = useState<AppView>('portada');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [events, setEvents] = useState<FoodTruckEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const chimedIdsRef = useRef<Set<string>>(new Set());

  // Estado del modal de evento
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<FoodTruckEvent | null>(null);
  const [initialDraft, setInitialDraft] = useState<Partial<FoodTruckEventDraft> | null>(null);

  // Verificación inicial de conectividad Firestore
  useEffect(() => {
    void testConnection();
  }, []);

  // Suscripción a autenticación
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Carga de perfil y eventos cuando el usuario está listo
  const refreshData = useCallback(async (uid: string, currentUser: User) => {
    setLoadingEvents(true);
    try {
      const [userProf, userEvents] = await Promise.all([
        loadOrInitUserProfile(currentUser),
        listUserEvents(uid),
      ]);
      setProfile(userProf);
      setEvents(userEvents);
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setProfile(null);
      setEvents([]);
      return;
    }
    void refreshData(user.uid, user);
  }, [authReady, user, refreshData]);

  // Reloj local cada 30s para evaluar alarmas vencidas en tiempo real
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const dueAlarms = useMemo(() => {
    const now = new Date(nowTick);
    return events
      .map((ev) => evaluateEventAlarm(ev, now))
      .filter((item) => item.state === 'due');
  }, [events, nowTick]);

  // Disparar timbre acústico / notificación del navegador cuando vence una alarma
  useEffect(() => {
    if (!user || dueAlarms.length === 0) return;
    let shouldPlay = false;

    for (const alarm of dueAlarms) {
      const key = `${alarm.event.id}_${alarm.cycleYear}`;
      if (!chimedIdsRef.current.has(key)) {
        chimedIdsRef.current.add(key);
        shouldPlay = true;

        if (
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(`Calendario FT · Contactar cliente`, {
              body: `${alarm.event.name} (${alarm.event.contactPerson || 'Cliente'})`,
            });
          } catch {
            // Ignore notification errors in restricted contexts
          }
        }
      }
    }

    if (shouldPlay && (profile?.alarmSoundEnabled ?? true)) {
      playAlarmChime();
    }
  }, [dueAlarms, user, profile?.alarmSoundEnabled]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
      setView('calendario');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('portada');
  };

  const openCreateModal = (prefillDate?: string) => {
    if (!user) {
      void handleSignIn();
      return;
    }
    const baseDate = prefillDate || `${selectedYear}-06-15`;
    setEditingEvent(null);
    setInitialDraft({
      startDate: baseDate,
      endDate: baseDate,
      year: Number(baseDate.slice(0, 4)),
    });
    setModalOpen(true);
  };

  const openEditModal = (ev: FoodTruckEvent) => {
    setEditingEvent(ev);
    setInitialDraft(null);
    setModalOpen(true);
  };

  const openDuplicateForYear = (ev: FoodTruckEvent, targetYear: number) => {
    const yearDelta = targetYear - (ev.year || Number(ev.startDate.slice(0, 4)));
    const nextStart = shiftDateByYears(ev.startDate, yearDelta);
    const nextEnd = shiftDateByYears(ev.endDate, yearDelta);
    const nextAlarm = computeAlarmFromLead(
      nextStart,
      ev.leadMonths ?? profile?.defaultLeadMonths ?? 2,
      ev.leadDays ?? profile?.defaultLeadDays ?? 0,
      ev.alarmDateTime?.includes('T') ? ev.alarmDateTime.split('T')[1] : '10:00',
      false,
    );

    setEditingEvent(null);
    setInitialDraft({
      name: ev.name,
      contactPerson: ev.contactPerson,
      phone: ev.phone,
      email: ev.email,
      website: ev.website,
      location: ev.location,
      startDate: nextStart,
      endDate: nextEnd,
      year: targetYear,
      eventType: ev.eventType,
      eventPrice: ev.eventPrice,
      hoursCount: ev.hoursCount,
      earlyDropOff: ev.earlyDropOff,
      earlyDropOffNotes: ev.earlyDropOffNotes,
      myOpinion: ev.myOpinion,
      rating: ev.rating,
      amountBilled: 0,
      canBringDrinks: ev.canBringDrinks || '',
      staffDiscountPercent: ev.staffDiscountPercent ?? 0,
      usualProduct: ev.usualProduct || '',
      productDescription: ev.productDescription || '',
      foodTrucksPresent: ev.foodTrucksPresent,
      comments: ev.comments,
      leadMonths: ev.leadMonths,
      leadDays: ev.leadDays,
      alarmDateTime: nextAlarm,
      repeatAlarmAnnually: ev.repeatAlarmAnnually,
      contactStatus: 'pendiente',
    });
    setModalOpen(true);
  };

  const handleSaveEvent = async (draft: FoodTruckEventDraft, existingId?: string) => {
    if (existingId) {
      const updated = await updateEvent(existingId, draft);
      setEvents((prev) =>
        prev
          .map((item) => (item.id === existingId ? updated : item))
          .sort((a, b) => a.startDate.localeCompare(b.startDate)),
      );
    } else {
      const created = await createEvent(draft);
      setEvents((prev) =>
        [...prev, created].sort((a, b) => a.startDate.localeCompare(b.startDate)),
      );
      setSelectedYear(created.year);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    await deleteEvent(id);
    setEvents((prev) => prev.filter((item) => item.id !== id));
  };

  const handleQuickAlarmUpdate = async (
    eventId: string,
    payload: {
      contactStatus: ContactStatus;
      alarmAcknowledgedForYear: number;
      alarmDateTime?: string;
    },
  ) => {
    await quickUpdateAlarmStatus(eventId, payload);
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId
          ? {
              ...ev,
              contactStatus: payload.contactStatus,
              alarmAcknowledgedForYear: payload.alarmAcknowledgedForYear,
              alarmDateTime:
                payload.alarmDateTime !== undefined ? payload.alarmDateTime : ev.alarmDateTime,
            }
          : ev,
      ),
    );
  };

  const handleUpdatePreferences = async (prefs: {
    defaultLeadMonths: number;
    defaultLeadDays: number;
    alarmSoundEnabled: boolean;
  }) => {
    if (!user) return;
    await updateUserPreferences(user.uid, prefs);
    setProfile((prev) => (prev ? { ...prev, ...prefs } : prev));
  };

  const handleSeedSamples = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      const created = await seedSampleEvents(user.uid);
      setEvents((prev) =>
        [...prev, ...created].sort((a, b) => a.startDate.localeCompare(b.startDate)),
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleNavClick = (target: AppView) => {
    if (target !== 'portada' && !user) {
      void handleSignIn();
      return;
    }
    setView(target);
  };

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#242624] flex flex-col">
      {/* Barra superior estricta de 3 zonas */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E2E0D8]">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          {/* Zona 1: Marca */}
          <button
            type="button"
            onClick={() => setView('portada')}
            className="font-display text-xl font-semibold tracking-tight text-[#2E5A3E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Calendario FT
          </button>

          {/* Zona 2: Enlaces de navegación */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#585C57]">
            {(
              [
                { id: 'portada', label: 'Portada' },
                { id: 'calendario', label: 'Calendario' },
                { id: 'historial', label: 'Historial' },
                {
                  id: 'alarmas',
                  label:
                    dueAlarms.length > 0 ? `Alarmas (${dueAlarms.length})` : 'Alarmas',
                },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === item.id
                    ? 'border-[#2E5A3E] text-[#2E5A3E] font-semibold'
                    : 'border-transparent hover:text-[#242624]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zona 3: Acción primaria */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2E5A3E] hover:bg-[#234730] text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo evento</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy || !authReady}
                onClick={handleSignIn}
                className="px-4 py-2 bg-[#2E5A3E] hover:bg-[#234730] disabled:opacity-60 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {authBusy ? 'Conectando...' : 'Entrar con Google'}
              </button>
            )}
          </div>
        </div>

        {/* Navegación móvil compacta */}
        <div className="md:hidden px-6 pb-2.5 flex items-center gap-5 overflow-x-auto text-xs font-medium text-[#585C57] border-t border-[#E2E0D8]/60 pt-2">
          {(
            [
              { id: 'portada', label: 'Portada' },
              { id: 'calendario', label: 'Calendario' },
              { id: 'historial', label: 'Historial' },
              {
                id: 'alarmas',
                label: dueAlarms.length > 0 ? `Alarmas (${dueAlarms.length})` : 'Alarmas',
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`whitespace-nowrap shrink-0 cursor-pointer ${
                view === item.id ? 'text-[#2E5A3E] font-semibold underline' : ''
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Franja contextual de sesión y alarma activa */}
      {user && (
        <div className="bg-[#FAF9F6] border-b border-[#E2E0D8]">
          <div className="max-w-7xl mx-auto px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 text-[#585C57]">
              <span>
                Sesión: <strong className="text-[#242624] font-medium">{user.displayName || user.email}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 text-[#585C57] hover:text-[#242624] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Cerrar sesión</span>
              </button>
            </div>

            {dueAlarms.length > 0 && (
              <button
                type="button"
                onClick={() => setView('alarmas')}
                className="inline-flex items-center gap-2 text-[#B45309] font-semibold hover:underline cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>
                  Alarma activa: {dueAlarms.length}{' '}
                  {dueAlarms.length === 1
                    ? 'cliente pendiente de contactar hoy'
                    : 'clientes pendientes de contactar hoy'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {authError && (
        <div className="max-w-7xl mx-auto px-6 pt-4 w-full">
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {authError}
          </div>
        </div>
      )}

      {/* Contenido principal */}
      <main className="flex-1">
        {view === 'portada' && (
          <CoverPage
            isAuthenticated={Boolean(user)}
            authLoading={authBusy || !authReady}
            activeAlarmsCount={dueAlarms.length}
            totalEventsCount={events.length}
            onSignIn={handleSignIn}
            onOpenCalendar={() => setView('calendario')}
            onOpenAlarms={() => setView('alarmas')}
            onCreateEvent={() => openCreateModal()}
          />
        )}

        {view === 'calendario' && user && (
          <AnnualCalendarView
            events={events}
            loading={loadingEvents}
            selectedYear={selectedYear}
            onSelectYear={setSelectedYear}
            onCreateEvent={openCreateModal}
            onEditEvent={openEditModal}
            onDuplicateForYear={openDuplicateForYear}
            onSeedSampleEvents={handleSeedSamples}
            seeding={seeding}
          />
        )}

        {view === 'historial' && user && (
          <HistoryArchiveView
            events={events}
            loading={loadingEvents}
            onEditEvent={openEditModal}
            onDuplicateForCurrentYear={(ev) =>
              openDuplicateForYear(ev, new Date().getFullYear())
            }
          />
        )}

        {view === 'alarmas' && user && (
          <AlarmsCenterView
            events={events}
            profile={profile}
            onUpdatePreferences={handleUpdatePreferences}
            onQuickAlarmUpdate={handleQuickAlarmUpdate}
            onEditEvent={openEditModal}
            onDuplicateForCurrentYear={(ev) =>
              openDuplicateForYear(ev, new Date().getFullYear())
            }
          />
        )}
      </main>

      {/* Pie sobrio */}
      <footer className="border-t border-[#E2E0D8] bg-[#FAF9F6] mt-12">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#585C57]">
          <span className="font-display font-medium text-[#2E5A3E]">
            Calendario FT
          </span>
          <span>
            Calendario anual, historial y avisos de recontratación para food truck
          </span>
        </div>
      </footer>

      {/* Modal de creación / edición de evento */}
      <EventFormModal
        isOpen={modalOpen}
        editingEvent={editingEvent}
        initialDraft={initialDraft}
        defaultLeadMonths={profile?.defaultLeadMonths ?? 2}
        defaultLeadDays={profile?.defaultLeadDays ?? 0}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveEvent}
        onDelete={handleDeleteEvent}
      />
    </div>
  );
}
