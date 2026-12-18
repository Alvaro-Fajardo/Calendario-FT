import { useMemo, useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  CopyPlus,
  Edit3,
  Plus,
  Search,
  Truck,
} from 'lucide-react';
import {
  CONTACT_STATUS_META,
  ContactStatus,
  EVENT_TYPES,
  FoodTruckEvent,
} from '../types/events';
import {
  evaluateEventAlarm,
  formatCurrency,
  formatDateES,
  formatDateTimeES,
  MONTHS_ES,
  WEEKDAYS_SHORT_ES,
} from '../utils/dateAndAlarm';

interface AnnualCalendarViewProps {
  events: FoodTruckEvent[];
  loading: boolean;
  selectedYear: number;
  onSelectYear: (year: number) => void;
  onCreateEvent: (prefillDate?: string) => void;
  onEditEvent: (event: FoodTruckEvent) => void;
  onDuplicateForYear: (event: FoodTruckEvent, targetYear: number) => void;
  onSeedSampleEvents: () => Promise<void>;
  seeding: boolean;
}

type CalendarSubView = 'annual' | 'monthly' | 'list';

export function AnnualCalendarView({
  events,
  loading,
  selectedYear,
  onSelectYear,
  onCreateEvent,
  onEditEvent,
  onDuplicateForYear,
  onSeedSampleEvents,
  seeding,
}: AnnualCalendarViewProps) {
  const [subView, setSubView] = useState<CalendarSubView>('annual');
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('todos');
  const [statusFilter, setStatusFilter] = useState<string>('todos');

  const now = new Date();

  const availableYears = useMemo(() => {
    const current = now.getFullYear();
    const set = new Set<number>([current - 2, current - 1, current, current + 1]);
    events.forEach((ev) => {
      if (ev.year) set.add(ev.year);
      (ev.eventDates || []).forEach((d) => {
        const y = Number(d.slice(0, 4));
        if (y >= 2000 && y <= 2100) set.add(y);
      });
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [events, now]);

  const yearEvents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return events.filter((ev) => {
      const inYear =
        ev.year === selectedYear ||
        (ev.eventDates || []).some((d) => d.startsWith(`${selectedYear}-`));
      if (!inYear) return false;
      if (typeFilter !== 'todos' && ev.eventType !== typeFilter) return false;
      if (statusFilter !== 'todos' && ev.contactStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        ev.name.toLowerCase().includes(q) ||
        ev.contactPerson.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q) ||
        ev.foodTrucksPresent.toLowerCase().includes(q)
      );
    });
  }, [events, selectedYear, searchTerm, typeFilter, statusFilter]);

  const yearStats = useMemo(() => {
    const totalBilled = yearEvents.reduce((acc, ev) => acc + (ev.amountBilled || 0), 0);
    const totalPrice = yearEvents.reduce((acc, ev) => acc + (ev.eventPrice || 0), 0);
    const totalHours = yearEvents.reduce((acc, ev) => acc + (ev.hoursCount || 0), 0);
    const activeAlarms = yearEvents.filter((ev) => {
      const res = evaluateEventAlarm(ev, now);
      return res.state === 'due' || res.state === 'upcoming_soon';
    }).length;
    return {
      count: yearEvents.length,
      totalBilled,
      totalPrice,
      totalHours,
      activeAlarms,
    };
  }, [yearEvents, now]);

  const eventsByDateMap = useMemo(() => {
    const map = new Map<string, FoodTruckEvent[]>();
    for (const ev of yearEvents) {
      const dates = ev.eventDates?.length ? ev.eventDates : [ev.startDate];
      for (const d of dates) {
        if (!d.startsWith(`${selectedYear}-`)) continue;
        const arr = map.get(d) || [];
        arr.push(ev);
        map.set(d, arr);
      }
    }
    return map;
  }, [yearEvents, selectedYear]);

  const alarmDatesInYear = useMemo(() => {
    const set = new Set<string>();
    for (const ev of events) {
      const evaluated = evaluateEventAlarm(ev, now);
      if (
        evaluated.effectiveAlarmStr &&
        evaluated.effectiveAlarmStr.startsWith(`${selectedYear}-`) &&
        evaluated.state !== 'acknowledged'
      ) {
        set.add(evaluated.effectiveAlarmStr.slice(0, 10));
      }
    }
    return set;
  }, [events, selectedYear, now]);

  const getMonthGridDays = (year: number, monthIndex: number) => {
    const firstDay = new Date(year, monthIndex, 1);
    const totalDays = new Date(year, monthIndex + 1, 0).getDate();
    const mondayOffset = (firstDay.getDay() + 6) % 7;
    const cells: Array<{ day: number | null; dateStr: string | null }> = [];
    for (let i = 0; i < mondayOffset; i++) {
      cells.push({ day: null, dateStr: null });
    }
    for (let d = 1; d <= totalDays; d++) {
      const mm = String(monthIndex + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ day: d, dateStr: `${year}-${mm}-${dd}` });
    }
    return cells;
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
        <div className="h-10 w-64 bg-[#E6E4DC] rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-96 bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      {/* Cabecera de calendario anual + selector de año */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#2E5A3E]">
            Calendario anual {selectedYear}
          </h1>
          <p className="text-sm text-[#585C57] mt-1">
            Planificación del año en curso, consulta rápida de fechas y acceso a fichas de cliente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Control de Año */}
          <div className="inline-flex items-center bg-[#FAF9F6] border border-[#E2E0D8] rounded-lg p-1">
            <button
              type="button"
              onClick={() => onSelectYear(selectedYear - 1)}
              aria-label="Año anterior"
              className="p-1.5 text-[#585C57] hover:text-[#242624] rounded hover:bg-[#F5F4F0] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <select
              value={selectedYear}
              onChange={(e) => onSelectYear(Number(e.target.value))}
              aria-label="Seleccionar año"
              className="px-2.5 py-1 bg-transparent font-mono text-sm font-semibold text-[#242624] focus:outline-none cursor-pointer tabular-nums"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onSelectYear(selectedYear + 1)}
              aria-label="Año siguiente"
              className="p-1.5 text-[#585C57] hover:text-[#242624] rounded hover:bg-[#F5F4F0] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Selector de subvista */}
          <div className="inline-flex items-center bg-[#FAF9F6] border border-[#E2E0D8] rounded-lg p-1">
            {(
              [
                { id: 'annual', label: 'Anual (12 meses)' },
                { id: 'monthly', label: 'Mensual' },
                { id: 'list', label: 'Listado' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubView(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  subView === tab.id
                    ? 'bg-[#2E5A3E] text-white'
                    : 'text-[#585C57] hover:text-[#242624]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onCreateEvent(`${selectedYear}-06-01`)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2E5A3E] hover:bg-[#234730] text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Añadir evento</span>
          </button>
        </div>
      </div>

      {/* Franja KPI del año */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E2E0D8] bg-[#FAF9F6] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E2E0D8]">
        <div className="p-5">
          <div className="text-xs text-[#585C57]">Eventos en {selectedYear}</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#242624] tabular-nums">
            {yearStats.count}
          </div>
          <div className="mt-1 text-xs text-[#585C57] tabular-nums">
            {yearStats.totalHours} h trabajadas
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-[#585C57]">Cantidad facturada</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#2E5A3E] tabular-nums">
            {formatCurrency(yearStats.totalBilled)}
          </div>
          <div className="mt-1 text-xs text-[#585C57] tabular-nums">
            Precio contratado: {formatCurrency(yearStats.totalPrice)}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-[#585C57]">Entrega previa requerida</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#242624] tabular-nums">
            {yearEvents.filter((e) => e.earlyDropOff).length}
          </div>
          <div className="mt-1 text-xs text-[#585C57]">
            Eventos dejando el remolque antes
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-[#585C57]">Avisos de recontratación</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#B45309] tabular-nums">
            {yearStats.activeAlarms}
          </div>
          <div className="mt-1 text-xs text-[#585C57]">
            Alarmas vencidas o en 14 días
          </div>
        </div>
      </div>

      {/* Barra de filtros */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl p-3.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#585C57] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por evento, contacto, lugar o food truck..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filtrar por tipo de evento"
            className="px-3 py-2 bg-white border border-[#D7D4CA] rounded-lg text-xs font-medium text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
          >
            <option value="todos">Todos los tipos</option>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filtrar por estado de contacto"
            className="px-3 py-2 bg-white border border-[#D7D4CA] rounded-lg text-xs font-medium text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
          >
            <option value="todos">Todos los estados</option>
            {(Object.keys(CONTACT_STATUS_META) as ContactStatus[]).map((key) => (
              <option key={key} value={key}>
                {CONTACT_STATUS_META[key].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Estado vacío global */}
      {events.length === 0 ? (
        <div className="bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl p-10 text-center max-w-2xl mx-auto">
          <Truck className="w-10 h-10 text-[#2E5A3E] mx-auto mb-3" />
          <h2 className="font-display text-xl font-semibold text-[#2E5A3E] mb-2">
            Todavía no hay eventos registrados
          </h2>
          <p className="text-sm text-[#585C57] mb-6 leading-relaxed">
            Empieza registrando un evento real de tu calendario o carga 4 eventos de muestra
            entre años anteriores y el actual para probar el calendario y las alarmas.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onCreateEvent()}
              className="px-5 py-2.5 bg-[#2E5A3E] hover:bg-[#234730] text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              Registrar primer evento
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedSampleEvents}
              className="px-4 py-2.5 bg-white hover:bg-[#EDEBE4] text-[#2E5A3E] border border-[#2E5A3E]/30 text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              {seeding ? 'Cargando muestra...' : 'Cargar 4 eventos de muestra'}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* VISTA ANUAL: 12 MESES */}
          {subView === 'annual' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {MONTHS_ES.map((monthName, monthIdx) => {
                  const cells = getMonthGridDays(selectedYear, monthIdx);
                  const monthEvents = yearEvents.filter((ev) =>
                    (ev.eventDates?.length ? ev.eventDates : [ev.startDate]).some((d) =>
                      d.startsWith(`${selectedYear}-${String(monthIdx + 1).padStart(2, '0')}`),
                    ),
                  );

                  return (
                    <div
                      key={monthName}
                      className="bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMonth(monthIdx);
                              setSubView('monthly');
                            }}
                            className="font-display text-base font-semibold text-[#2E5A3E] hover:underline cursor-pointer"
                          >
                            {monthName}
                          </button>
                          <span className="text-xs font-mono text-[#585C57] tabular-nums">
                            {monthEvents.length} {monthEvents.length === 1 ? 'ev.' : 'ev.'}
                          </span>
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-[#585C57] mb-1.5">
                          {WEEKDAYS_SHORT_ES.map((w) => (
                            <span key={w} className="font-medium">
                              {w}
                            </span>
                          ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center">
                          {cells.map((cell, idx) => {
                            if (!cell.day || !cell.dateStr) {
                              return <span key={`empty-${idx}`} className="h-7" />;
                            }
                            const dayEvs = eventsByDateMap.get(cell.dateStr) || [];
                            const hasAlarm = alarmDatesInYear.has(cell.dateStr);
                            const isToday = cell.dateStr === now.toISOString().slice(0, 10);

                            return (
                              <button
                                key={cell.dateStr}
                                type="button"
                                onClick={() => {
                                  if (dayEvs.length === 1) {
                                    onEditEvent(dayEvs[0]);
                                  } else if (dayEvs.length > 1) {
                                    setSelectedMonth(monthIdx);
                                    setSubView('monthly');
                                  } else {
                                    onCreateEvent(cell.dateStr!);
                                  }
                                }}
                                title={
                                  dayEvs.length > 0
                                    ? dayEvs.map((e) => e.name).join(' · ')
                                    : hasAlarm
                                    ? 'Fecha con alarma de cliente'
                                    : `Añadir evento el ${cell.dateStr}`
                                }
                                className={`h-7 rounded text-xs font-mono tabular-nums transition-colors cursor-pointer relative flex items-center justify-center ${
                                  dayEvs.length > 0
                                    ? 'bg-[#2E5A3E] text-white font-semibold hover:bg-[#234730]'
                                    : hasAlarm
                                    ? 'bg-amber-100 text-[#92400E] border border-amber-400 font-semibold'
                                    : isToday
                                    ? 'border border-[#2E5A3E] text-[#2E5A3E] font-semibold'
                                    : 'text-[#242624] hover:bg-[#E9F1EB]'
                                }`}
                              >
                                {cell.day}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {monthEvents.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-[#E2E0D8] space-y-1">
                          {monthEvents.slice(0, 2).map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => onEditEvent(ev)}
                              className="w-full text-left text-xs text-[#242624] hover:text-[#2E5A3E] truncate cursor-pointer block"
                            >
                              <span className="font-mono text-[#585C57] mr-1.5">
                                {ev.startDate.slice(8, 10)}
                              </span>
                              {ev.name}
                            </button>
                          ))}
                          {monthEvents.length > 2 && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedMonth(monthIdx);
                                setSubView('monthly');
                              }}
                              className="text-[11px] text-[#2E5A3E] font-medium hover:underline cursor-pointer"
                            >
                              +{monthEvents.length - 2} más en {monthName}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-6 text-xs text-[#585C57] px-1">
                <span className="inline-flex items-center gap-2">
                  <span className="w-3.5 h-3.5 rounded bg-[#2E5A3E] inline-block" />
                  Día con evento programado
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-3.5 h-3.5 rounded bg-amber-100 border border-amber-400 inline-block" />
                  Día con alarma de contacto
                </span>
                <span>Haz clic en cualquier día para ver el evento o registrar uno nuevo.</span>
              </div>
            </div>
          )}

          {/* VISTA MENSUAL DETALLADA */}
          {subView === 'monthly' && (
            <div className="bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E2E0D8] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedMonth((m) => (m === 0 ? 11 : m - 1))
                    }
                    className="p-1.5 rounded-lg border border-[#E2E0D8] bg-white text-[#585C57] hover:text-[#242624] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <h2 className="font-display text-xl font-semibold text-[#2E5A3E] min-w-[170px] text-center">
                    {MONTHS_ES[selectedMonth]} {selectedYear}
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedMonth((m) => (m === 11 ? 0 : m + 1))
                    }
                    className="p-1.5 rounded-lg border border-[#E2E0D8] bg-white text-[#585C57] hover:text-[#242624] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1">
                  {MONTHS_ES.map((mName, idx) => (
                    <button
                      key={mName}
                      type="button"
                      onClick={() => setSelectedMonth(idx)}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                        selectedMonth === idx
                          ? 'bg-[#2E5A3E] text-white font-medium'
                          : 'text-[#585C57] hover:bg-[#E9F1EB]'
                      }`}
                    >
                      {mName.slice(0, 3)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-7 border-b border-[#E2E0D8] bg-[#F5F4F0] text-xs font-medium text-[#585C57]">
                {['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map(
                  (dayLabel) => (
                    <div key={dayLabel} className="px-3 py-2 text-center">
                      {dayLabel}
                    </div>
                  ),
                )}
              </div>

              <div className="grid grid-cols-7 divide-x divide-y divide-[#E2E0D8]">
                {getMonthGridDays(selectedYear, selectedMonth).map((cell, idx) => {
                  if (!cell.day || !cell.dateStr) {
                    return (
                      <div
                        key={`m-empty-${idx}`}
                        className="min-h-[108px] bg-[#F5F4F0]/55"
                      />
                    );
                  }
                  const dayEvs = eventsByDateMap.get(cell.dateStr) || [];
                  const hasAlarm = alarmDatesInYear.has(cell.dateStr);

                  return (
                    <div
                      key={cell.dateStr}
                      className="min-h-[108px] p-2 flex flex-col justify-between bg-[#FAF9F6] hover:bg-[#F5F4F0]/70 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-xs font-medium text-[#585C57] tabular-nums">
                          {cell.day}
                        </span>
                        <div className="flex items-center gap-1">
                          {hasAlarm && (
                            <Bell
                              className="w-3.5 h-3.5 text-[#B45309]"
                              aria-label="Alarma de contacto este día"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => onCreateEvent(cell.dateStr!)}
                            aria-label={`Nuevo evento el ${cell.dateStr}`}
                            className="text-xs text-[#585C57] hover:text-[#2E5A3E] px-1 rounded cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1 mt-1">
                        {dayEvs.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => onEditEvent(ev)}
                            className="w-full text-left px-2 py-1 rounded bg-[#2E5A3E] hover:bg-[#234730] text-white text-[11px] font-medium truncate transition-colors cursor-pointer"
                            title={`${ev.name} (${ev.location || 'Sin lugar'})`}
                          >
                            {ev.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VISTA LISTADO DE ALTA DENSIDAD */}
          {subView === 'list' && (
            <div className="bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl overflow-hidden">
              {yearEvents.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#585C57]">
                  No hay eventos en {selectedYear} con los filtros seleccionados.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E2E0D8] bg-[#F5F4F0] text-xs font-medium text-[#585C57]">
                        <th className="py-3 px-4">Fechas</th>
                        <th className="py-3 px-4">Evento y lugar</th>
                        <th className="py-3 px-4">Contacto</th>
                        <th className="py-3 px-4 text-right">Precio</th>
                        <th className="py-3 px-4 text-right">Facturado</th>
                        <th className="py-3 px-4 text-right">Horas</th>
                        <th className="py-3 px-4">Alarma</th>
                        <th className="py-3 px-4 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E0D8] text-sm">
                      {yearEvents.map((ev) => {
                        const alarmInfo = evaluateEventAlarm(ev, now);
                        return (
                          <tr
                            key={ev.id}
                            className="hover:bg-[#F5F4F0]/80 transition-colors"
                          >
                            <td className="py-3 px-4 font-mono text-xs text-[#242624] tabular-nums whitespace-nowrap">
                              <div>{formatDateES(ev.startDate)}</div>
                              {ev.endDate !== ev.startDate && (
                                <div className="text-[#585C57]">
                                  al {formatDateES(ev.endDate)}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => onEditEvent(ev)}
                                className="font-medium text-[#2E5A3E] hover:underline text-left cursor-pointer"
                              >
                                {ev.name}
                              </button>
                              <div className="text-xs text-[#585C57] mt-0.5">
                                {ev.eventType}
                                {ev.location ? ` · ${ev.location}` : ''}
                                {ev.earlyDropOff ? ' · Dejar remolque antes' : ''}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#242624]">
                              <div className="font-medium">{ev.contactPerson || '—'}</div>
                              <div className="text-[#585C57] font-mono">
                                {ev.phone || ev.email || 'Sin contacto'}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#242624]">
                              {formatCurrency(ev.eventPrice)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#2E5A3E]">
                              {formatCurrency(ev.amountBilled)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#242624]">
                              {ev.hoursCount} h
                            </td>
                            <td className="py-3 px-4 text-xs">
                              {alarmInfo.state === 'due' ? (
                                <span className="font-medium text-red-700">
                                  Vencida · {formatDateTimeES(alarmInfo.effectiveAlarmStr)}
                                </span>
                              ) : alarmInfo.state === 'upcoming_soon' ? (
                                <span className="font-medium text-[#B45309]">
                                  En {alarmInfo.daysRemaining} d · {formatDateTimeES(alarmInfo.effectiveAlarmStr)}
                                </span>
                              ) : ev.alarmDateTime ? (
                                <span className="text-[#585C57]">
                                  {formatDateTimeES(alarmInfo.effectiveAlarmStr)}
                                  {ev.repeatAlarmAnnually ? ' · Anual' : ''}
                                </span>
                              ) : (
                                <span className="text-[#585C57]">Sin alarma</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onEditEvent(ev)}
                                  title="Editar ficha"
                                  className="p-1.5 rounded border border-[#E2E0D8] bg-white text-[#242624] hover:border-[#2E5A3E] hover:text-[#2E5A3E] cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDuplicateForYear(ev, selectedYear + 1)}
                                  title={`Copiar evento a ${selectedYear + 1}`}
                                  className="p-1.5 rounded border border-[#E2E0D8] bg-white text-[#2E5A3E] hover:bg-[#E9F1EB] cursor-pointer"
                                >
                                  <CopyPlus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
