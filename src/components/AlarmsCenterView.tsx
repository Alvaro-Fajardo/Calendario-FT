import { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  CalendarPlus,
  CheckCircle2,
  CopyPlus,
  Edit3,
  ExternalLink,
  Mail,
  Phone,
  Repeat,
  Volume2,
} from 'lucide-react';
import { ContactStatus, FoodTruckEvent, UserProfile } from '../types/events';
import {
  downloadEventAlarmsIcs,
  evaluateEventAlarm,
  formatDateES,
  formatDateTimeES,
  playAlarmChime,
} from '../utils/dateAndAlarm';

interface AlarmsCenterViewProps {
  events: FoodTruckEvent[];
  profile: UserProfile | null;
  onUpdatePreferences: (prefs: {
    defaultLeadMonths: number;
    defaultLeadDays: number;
    alarmSoundEnabled: boolean;
  }) => Promise<void>;
  onQuickAlarmUpdate: (
    eventId: string,
    payload: {
      contactStatus: ContactStatus;
      alarmAcknowledgedForYear: number;
      alarmDateTime?: string;
    },
  ) => Promise<void>;
  onEditEvent: (event: FoodTruckEvent) => void;
  onDuplicateForCurrentYear: (event: FoodTruckEvent) => void;
}

type AlarmTab = 'attention' | 'all' | 'annual' | 'handled';

export function AlarmsCenterView({
  events,
  profile,
  onUpdatePreferences,
  onQuickAlarmUpdate,
  onEditEvent,
  onDuplicateForCurrentYear,
}: AlarmsCenterViewProps) {
  const [tab, setTab] = useState<AlarmTab>('attention');
  const [leadMonths, setLeadMonths] = useState<number>(profile?.defaultLeadMonths ?? 2);
  const [leadDays, setLeadDays] = useState<number>(profile?.defaultLeadDays ?? 0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(profile?.alarmSoundEnabled ?? true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsSavedMsg, setPrefsSavedMsg] = useState('');
  const [notifStatus, setNotifStatus] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );

  const now = new Date();

  const evaluatedList = useMemo(() => {
    return events
      .map((ev) => evaluateEventAlarm(ev, now))
      .filter((item) => item.state !== 'none')
      .sort((a, b) => a.effectiveTimestamp - b.effectiveTimestamp);
  }, [events, now]);

  const filteredAlarms = useMemo(() => {
    switch (tab) {
      case 'attention':
        return evaluatedList.filter(
          (i) => i.state === 'due' || i.state === 'upcoming_soon',
        );
      case 'annual':
        return evaluatedList.filter((i) => i.event.repeatAlarmAnnually);
      case 'handled':
        return evaluatedList.filter(
          (i) =>
            i.state === 'acknowledged' ||
            i.event.contactStatus === 'confirmado' ||
            i.event.contactStatus === 'contactado',
        );
      default:
        return evaluatedList;
    }
  }, [evaluatedList, tab]);

  const dueCount = evaluatedList.filter((i) => i.state === 'due').length;
  const soonCount = evaluatedList.filter((i) => i.state === 'upcoming_soon').length;

  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    setPrefsSavedMsg('');
    try {
      await onUpdatePreferences({
        defaultLeadMonths: leadMonths,
        defaultLeadDays: leadDays,
        alarmSoundEnabled: soundEnabled,
      });
      setPrefsSavedMsg('Preferencias guardadas.');
      setTimeout(() => setPrefsSavedMsg(''), 3000);
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleRequestNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#2E5A3E]">
            Centro de alarmas y recontratación
          </h1>
          <p className="text-sm text-[#585C57] mt-1">
            Avisos anticipados para llamar o escribir a clientes de eventos antes de que cierren cartel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <span className="px-3 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#E2E0D8] text-red-700 font-medium">
            {dueCount} vencidas / activas hoy
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#E2E0D8] text-[#B45309] font-medium">
            {soonCount} en los próximos 14 días
          </span>
          {evaluatedList.length > 0 && (
            <button
              type="button"
              onClick={() => downloadEventAlarmsIcs(evaluatedList)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#2E5A3E] hover:bg-[#234730] text-white font-medium transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>Exportar todas al móvil (.ics)</span>
            </button>
          )}
        </div>
      </div>

      {/* Configuración por defecto de antelación y sonido */}
      <div className="bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
            <div>
              <label className="block text-xs font-medium text-[#242624] mb-1">
                Meses de antelación por defecto
              </label>
              <input
                type="number"
                min={0}
                max={24}
                value={leadMonths}
                onChange={(e) => setLeadMonths(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm font-mono tabular-nums text-[#242624]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#242624] mb-1">
                Días de antelación por defecto
              </label>
              <input
                type="number"
                min={0}
                max={365}
                value={leadDays}
                onChange={(e) => setLeadDays(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm font-mono tabular-nums text-[#242624]"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <label className="inline-flex items-center gap-2 cursor-pointer text-sm text-[#242624]">
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#2E5A3E] rounded"
                />
                <span>Sonido de alarma</span>
              </label>
              <button
                type="button"
                onClick={playAlarmChime}
                title="Probar timbre de alarma"
                className="p-2 rounded-lg border border-[#D7D4CA] bg-white text-[#2E5A3E] hover:bg-[#E9F1EB] cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {notifStatus === 'default' && (
              <button
                type="button"
                onClick={handleRequestNotifications}
                className="px-3.5 py-2 bg-white hover:bg-[#EDEBE4] text-[#242624] border border-[#D7D4CA] text-xs font-medium rounded-lg cursor-pointer"
              >
                Activar avisos del navegador
              </button>
            )}
            <button
              type="button"
              disabled={savingPrefs}
              onClick={handleSavePreferences}
              className="px-4 py-2 bg-[#2E5A3E] hover:bg-[#234730] text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              {savingPrefs ? 'Guardando...' : 'Guardar preferencias'}
            </button>
            {prefsSavedMsg && (
              <span className="text-xs text-[#2E5A3E] font-medium">{prefsSavedMsg}</span>
            )}
          </div>
        </div>
      </div>

      {/* Pestañas de alarmas */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl p-1.5 w-fit">
        {(
          [
            { id: 'attention', label: `Por atender (${dueCount + soonCount})` },
            { id: 'all', label: `Todas (${evaluatedList.length})` },
            {
              id: 'annual',
              label: `Repetición anual (${
                evaluatedList.filter((i) => i.event.repeatAlarmAnnually).length
              })`,
            },
            { id: 'handled', label: 'Contactados / Confirmados' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-[#2E5A3E] text-white'
                : 'text-[#585C57] hover:text-[#242624]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Lista de alarmas */}
      {filteredAlarms.length === 0 ? (
        <div className="bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl p-10 text-center">
          <Bell className="w-9 h-9 text-[#2E5A3E] mx-auto mb-3" />
          <h2 className="font-display text-lg font-semibold text-[#2E5A3E]">
            No hay alarmas en esta vista
          </h2>
          <p className="text-sm text-[#585C57] mt-1">
            Puedes programar fecha, hora y antelación de alarma desde la ficha de cualquier evento.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAlarms.map((item) => {
            const { event, effectiveAlarmStr, cycleYear, state, daysRemaining } = item;
            const mailSubject = encodeURIComponent(
              `Participación food truck en ${event.name} (${new Date().getFullYear()})`,
            );
            const mailBody = encodeURIComponent(
              `Hola ${event.contactPerson || ''},\n\nTe escribimos desde nuestro food truck para consultar fechas y disponibilidad para participar con nuestro food truck en la próxima edición de ${event.name}.\n\nUn saludo.`,
            );

            return (
              <div
                key={event.id}
                className="bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {state === 'due' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-red-700">
                        <BellRing className="w-3.5 h-3.5" />
                        <span>Alarma activa · Contactar ahora</span>
                      </span>
                    ) : state === 'upcoming_soon' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309]">
                        <Bell className="w-3.5 h-3.5" />
                        <span>Aviso en {daysRemaining} días</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#2E5A3E]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Programada ({daysRemaining > 0 ? `en ${daysRemaining} días` : 'atendida'})</span>
                      </span>
                    )}

                    <span aria-hidden="true" className="text-[#585C57]">·</span>
                    <span className="font-mono text-[#242624]">
                      {formatDateTimeES(effectiveAlarmStr)}
                    </span>
                    <span aria-hidden="true" className="text-[#585C57]">·</span>
                    <span className="text-[#585C57] tabular-nums">
                      Antelación: {event.leadMonths}m {event.leadDays}d
                    </span>
                    {event.repeatAlarmAnnually && (
                      <>
                        <span aria-hidden="true" className="text-[#585C57]">·</span>
                        <span className="inline-flex items-center gap-1 text-[#2E5A3E] font-medium">
                          <Repeat className="w-3 h-3" />
                          <span>Repite cada año</span>
                        </span>
                      </>
                    )}
                  </div>

                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#242624]">
                      {event.name}
                    </h3>
                    <p className="text-xs text-[#585C57] mt-0.5">
                      Última fecha registrada: {formatDateES(event.startDate)}
                      {event.location ? ` · ${event.location}` : ''}
                    </p>
                  </div>

                  {/* Accesos directos de contacto */}
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                    <span className="font-medium text-[#242624]">
                      {event.contactPerson || 'Contacto sin nombre'}
                    </span>
                    {event.phone && (
                      <a
                        href={`tel:${event.phone}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white border border-[#D7D4CA] text-[#2E5A3E] hover:border-[#2E5A3E] font-mono"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Llamar {event.phone}</span>
                      </a>
                    )}
                    {event.email && (
                      <a
                        href={`mailto:${event.email}?subject=${mailSubject}&body=${mailBody}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white border border-[#D7D4CA] text-[#2E5A3E] hover:border-[#2E5A3E]"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Escribir correo</span>
                      </a>
                    )}
                    {event.website && (
                      <a
                        href={
                          event.website.startsWith('http')
                            ? event.website
                            : `https://${event.website}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#585C57] hover:text-[#2E5A3E]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Web</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Botones de acción rápida */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {state !== 'acknowledged' && (
                    <button
                      type="button"
                      onClick={() =>
                        onQuickAlarmUpdate(event.id, {
                          contactStatus: 'contactado',
                          alarmAcknowledgedForYear: cycleYear || new Date().getFullYear(),
                        })
                      }
                      className="px-3.5 py-2 bg-[#2E5A3E] hover:bg-[#234730] text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      Marcar contactado {event.repeatAlarmAnnually ? `(ciclo ${cycleYear})` : ''}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      downloadEventAlarmsIcs(
                        [item],
                        `alarma-${event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-[#E9F1EB] text-[#2E5A3E] border border-[#2E5A3E]/30 text-xs font-medium rounded-lg cursor-pointer"
                    title="Añadir esta alarma a Google Calendar o Calendario de iPhone"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Añadir al móvil (.ics)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDuplicateForCurrentYear(event)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-[#E9F1EB] text-[#2E5A3E] border border-[#2E5A3E]/30 text-xs font-medium rounded-lg cursor-pointer"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    <span>Crear evento este año</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditEvent(event)}
                    className="p-2 bg-white hover:bg-[#EDEBE4] text-[#585C57] hover:text-[#242624] border border-[#D7D4CA] rounded-lg cursor-pointer"
                    title="Editar alarma y evento"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
