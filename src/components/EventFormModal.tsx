import React, { useEffect, useState } from 'react';
import { Bell, CalendarPlus, Trash2, X } from 'lucide-react';
import {
  CONTACT_STATUS_META,
  ContactStatus,
  DATE_REGEX,
  EVENT_TYPES,
  FIELD_LIMITS,
  FoodTruckEvent,
  FoodTruckEventDraft,
} from '../types/events';
import { buildDateRangeArray, computeAlarmFromLead } from '../utils/dateAndAlarm';

interface EventFormModalProps {
  isOpen: boolean;
  editingEvent: FoodTruckEvent | null;
  initialDraft?: Partial<FoodTruckEventDraft> | null;
  defaultLeadMonths: number;
  defaultLeadDays: number;
  onClose: () => void;
  onSave: (draft: FoodTruckEventDraft, existingId?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function EventFormModal({
  isOpen,
  editingEvent,
  initialDraft,
  defaultLeadMonths,
  defaultLeadDays,
  onClose,
  onSave,
  onDelete,
}: EventFormModalProps) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [location, setLocation] = useState('');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [extraDateInput, setExtraDateInput] = useState('');
  const [extraDates, setExtraDates] = useState<string[]>([]);
  const [eventType, setEventType] = useState<string>('Festival');
  const [eventPrice, setEventPrice] = useState<string>('0');
  const [hoursCount, setHoursCount] = useState<string>('0');
  const [earlyDropOff, setEarlyDropOff] = useState(false);
  const [earlyDropOffNotes, setEarlyDropOffNotes] = useState('');
  const [myOpinion, setMyOpinion] = useState('');
  const [rating, setRating] = useState<number>(4);
  const [amountBilled, setAmountBilled] = useState<string>('0');
  const [foodTrucksPresent, setFoodTrucksPresent] = useState('');
  const [comments, setComments] = useState('');
  const [leadMonths, setLeadMonths] = useState<number>(defaultLeadMonths);
  const [leadDays, setLeadDays] = useState<number>(defaultLeadDays);
  const [alarmDateTime, setAlarmDateTime] = useState('');
  const [repeatAlarmAnnually, setRepeatAlarmAnnually] = useState(true);
  const [contactStatus, setContactStatus] = useState<ContactStatus>('pendiente');
  const [alarmAcknowledgedForYear, setAlarmAcknowledgedForYear] = useState<number>(0);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setConfirmDelete(false);

    if (editingEvent) {
      setName(editingEvent.name);
      setContactPerson(editingEvent.contactPerson);
      setPhone(editingEvent.phone);
      setEmail(editingEvent.email);
      setWebsite(editingEvent.website);
      setLocation(editingEvent.location);
      setStartDate(editingEvent.startDate);
      setEndDate(editingEvent.endDate);
      const rangeSet = new Set(buildDateRangeArray(editingEvent.startDate, editingEvent.endDate));
      setExtraDates((editingEvent.eventDates || []).filter((d) => !rangeSet.has(d)));
      setEventType(editingEvent.eventType || 'Festival');
      setEventPrice(String(editingEvent.eventPrice ?? 0));
      setHoursCount(String(editingEvent.hoursCount ?? 0));
      setEarlyDropOff(Boolean(editingEvent.earlyDropOff));
      setEarlyDropOffNotes(editingEvent.earlyDropOffNotes || '');
      setMyOpinion(editingEvent.myOpinion || '');
      setRating(editingEvent.rating ?? 4);
      setAmountBilled(String(editingEvent.amountBilled ?? 0));
      setFoodTrucksPresent(editingEvent.foodTrucksPresent || '');
      setComments(editingEvent.comments || '');
      setLeadMonths(editingEvent.leadMonths ?? defaultLeadMonths);
      setLeadDays(editingEvent.leadDays ?? defaultLeadDays);
      setAlarmDateTime(editingEvent.alarmDateTime || '');
      setRepeatAlarmAnnually(Boolean(editingEvent.repeatAlarmAnnually));
      setContactStatus(editingEvent.contactStatus || 'pendiente');
      setAlarmAcknowledgedForYear(editingEvent.alarmAcknowledgedForYear || 0);
    } else {
      const baseStart = initialDraft?.startDate || todayStr;
      const baseEnd = initialDraft?.endDate || baseStart;
      const baseMonths = initialDraft?.leadMonths ?? defaultLeadMonths;
      const baseDays = initialDraft?.leadDays ?? defaultLeadDays;
      const autoAlarm =
        initialDraft?.alarmDateTime ??
        computeAlarmFromLead(baseStart, baseMonths, baseDays, '10:00', false);

      setName(initialDraft?.name || '');
      setContactPerson(initialDraft?.contactPerson || '');
      setPhone(initialDraft?.phone || '');
      setEmail(initialDraft?.email || '');
      setWebsite(initialDraft?.website || '');
      setLocation(initialDraft?.location || '');
      setStartDate(baseStart);
      setEndDate(baseEnd);
      setExtraDates([]);
      setEventType(initialDraft?.eventType || 'Festival');
      setEventPrice(String(initialDraft?.eventPrice ?? 0));
      setHoursCount(String(initialDraft?.hoursCount ?? 8));
      setEarlyDropOff(Boolean(initialDraft?.earlyDropOff));
      setEarlyDropOffNotes(initialDraft?.earlyDropOffNotes || '');
      setMyOpinion(initialDraft?.myOpinion || '');
      setRating(initialDraft?.rating ?? 4);
      setAmountBilled(String(initialDraft?.amountBilled ?? 0));
      setFoodTrucksPresent(initialDraft?.foodTrucksPresent || '');
      setComments(initialDraft?.comments || '');
      setLeadMonths(baseMonths);
      setLeadDays(baseDays);
      setAlarmDateTime(autoAlarm);
      setRepeatAlarmAnnually(initialDraft?.repeatAlarmAnnually ?? true);
      setContactStatus(initialDraft?.contactStatus || 'pendiente');
      setAlarmAcknowledgedForYear(0);
    }
  }, [isOpen, editingEvent, initialDraft, defaultLeadMonths, defaultLeadDays, todayStr]);

  if (!isOpen) return null;

  const handleRecalculateAlarm = (forNextYear: boolean) => {
    const timePart = alarmDateTime.includes('T') ? alarmDateTime.split('T')[1] : '10:00';
    const computed = computeAlarmFromLead(startDate, leadMonths, leadDays, timePart, forNextYear);
    if (computed) setAlarmDateTime(computed);
  };

  const handleAddExtraDate = () => {
    if (!DATE_REGEX.test(extraDateInput)) return;
    if (!extraDates.includes(extraDateInput)) {
      setExtraDates((prev) => [...prev, extraDateInput].sort());
    }
    setExtraDateInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('El nombre del evento es obligatorio.');
      return;
    }
    if (!DATE_REGEX.test(startDate)) {
      setFormError('Indica una fecha de inicio válida con año incluido.');
      return;
    }
    const safeEnd = DATE_REGEX.test(endDate) && endDate >= startDate ? endDate : startDate;
    const allDates = buildDateRangeArray(startDate, safeEnd, extraDates);

    const draft: FoodTruckEventDraft = {
      name: name.trim(),
      contactPerson: contactPerson.trim(),
      phone: phone.trim(),
      email: email.trim(),
      website: website.trim(),
      location: location.trim(),
      startDate,
      endDate: safeEnd,
      eventDates: allDates,
      year: Number(startDate.slice(0, 4)),
      eventType,
      eventPrice: Math.max(0, Number(eventPrice) || 0),
      hoursCount: Math.max(0, Number(hoursCount) || 0),
      earlyDropOff,
      earlyDropOffNotes: earlyDropOffNotes.trim(),
      myOpinion: myOpinion.trim(),
      rating,
      amountBilled: Math.max(0, Number(amountBilled) || 0),
      foodTrucksPresent: foodTrucksPresent.trim(),
      comments: comments.trim(),
      leadMonths: Math.max(0, Math.min(24, Math.round(leadMonths))),
      leadDays: Math.max(0, Math.min(365, Math.round(leadDays))),
      alarmDateTime: alarmDateTime.trim(),
      repeatAlarmAnnually,
      contactStatus,
      alarmAcknowledgedForYear,
    };

    setSaving(true);
    setFormError('');
    try {
      await onSave(draft, editingEvent?.id);
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudo guardar el evento. Inténtalo de nuevo.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingEvent || !onDelete) return;
    setDeleting(true);
    try {
      await onDelete(editingEvent.id);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo eliminar el evento.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#242624]/45 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <div className="bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera fija del modal */}
        <div className="px-6 py-4 border-b border-[#E2E0D8] flex items-center justify-between gap-4 bg-[#F5F4F0]">
          <div>
            <h2 id="event-modal-title" className="font-display text-xl font-semibold text-[#2E5A3E]">
              {editingEvent ? 'Editar ficha de evento' : 'Registrar nuevo evento'}
            </h2>
            <p className="text-xs text-[#585C57] mt-0.5">
              Completa los datos del evento, facturación, logística y alarma de recontratación.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-2 rounded-lg text-[#585C57] hover:text-[#242624] hover:bg-[#E2E0D8]/50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo con scroll */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-7">
          {formError && (
            <div className="p-3.5 rounded-lg border border-red-300 bg-red-50 text-sm text-red-800">
              {formError}
            </div>
          )}

          {/* Sección 1: Datos principales y fechas */}
          <fieldset className="space-y-4">
            <legend className="font-display text-base font-semibold text-[#2E5A3E] pb-2 border-b border-[#E2E0D8] w-full">
              01. Datos del evento y fechas
            </legend>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Nombre del evento *
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.name}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Festival Gastronómico de Verano"
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Tipo de evento
                </label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                >
                  {EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Lugar
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.location}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ciudad, recinto o dirección"
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Fecha de inicio (con año) *
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setStartDate(nextStart);
                    if (endDate < nextStart) setEndDate(nextStart);
                  }}
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm font-mono text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Fecha de fin (con año)
                </label>
                <input
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm font-mono text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Fechas adicionales sueltas del mismo evento (opcional)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={extraDateInput}
                    onChange={(e) => setExtraDateInput(e.target.value)}
                    className="px-3 py-1.5 bg-white border border-[#D7D4CA] rounded-lg text-sm font-mono text-[#242624]"
                  />
                  <button
                    type="button"
                    onClick={handleAddExtraDate}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2E5A3E] border border-[#2E5A3E]/30 bg-[#E9F1EB] hover:bg-[#dce9df] rounded-lg cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Añadir fecha</span>
                  </button>
                  {extraDates.map((d) => (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1.5 text-xs font-mono text-[#242624] bg-[#F5F4F0] border border-[#E2E0D8] px-2.5 py-1 rounded"
                    >
                      {d}
                      <button
                        type="button"
                        onClick={() => setExtraDates((prev) => prev.filter((x) => x !== d))}
                        className="text-[#585C57] hover:text-red-700 cursor-pointer"
                        aria-label={`Quitar fecha ${d}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </fieldset>

          {/* Sección 2: Cliente y contacto */}
          <fieldset className="space-y-4">
            <legend className="font-display text-base font-semibold text-[#2E5A3E] pb-2 border-b border-[#E2E0D8] w-full">
              02. Cliente y datos de contacto
            </legend>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Persona de contacto
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.contactPerson}
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="Nombre y apellidos"
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Teléfono
                </label>
                <input
                  type="tel"
                  maxLength={FIELD_LIMITS.phone}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+34 600 000 000"
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm font-mono text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  maxLength={FIELD_LIMITS.email}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contacto@evento.com"
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Web
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.website}
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Estado de recontratación
                </label>
                <select
                  value={contactStatus}
                  onChange={(e) => setContactStatus(e.target.value as ContactStatus)}
                  className="w-full md:w-1/2 px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                >
                  {(Object.keys(CONTACT_STATUS_META) as ContactStatus[]).map((statusKey) => (
                    <option key={statusKey} value={statusKey}>
                      {CONTACT_STATUS_META[statusKey].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </fieldset>

          {/* Sección 3: Economía, logística del remolque y valoración */}
          <fieldset className="space-y-4">
            <legend className="font-display text-base font-semibold text-[#2E5A3E] pb-2 border-b border-[#E2E0D8] w-full">
              03. Facturación, logística y opinión
            </legend>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Precio del evento (€)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={eventPrice}
                  onChange={(e) => setEventPrice(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm font-mono tabular-nums text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Cantidad facturada (€)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={amountBilled}
                  onChange={(e) => setAmountBilled(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm font-mono tabular-nums text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Cantidad de horas
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={hoursCount}
                  onChange={(e) => setHoursCount(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm font-mono tabular-nums text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                />
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#F5F4F0] border border-[#E2E0D8] space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={earlyDropOff}
                  onChange={(e) => setEarlyDropOff(e.target.checked)}
                  className="w-4 h-4 accent-[#2E5A3E] rounded"
                />
                <span className="text-sm font-medium text-[#242624]">
                  Había que ir a dejar el food truck antes del evento
                </span>
              </label>

              {earlyDropOff && (
                <div>
                  <label className="block text-xs font-medium text-[#585C57] mb-1">
                    Detalles de entrega previa del remolque
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.earlyDropOffNotes}
                    value={earlyDropOffNotes}
                    onChange={(e) => setEarlyDropOffNotes(e.target.value)}
                    placeholder="Ej. Dejar el día anterior a las 18:00 por acceso de montaje"
                    className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Food trucks que había
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.foodTrucksPresent}
                  value={foodTrucksPresent}
                  onChange={(e) => setFoodTrucksPresent(e.target.value)}
                  placeholder="Ej. The Flames, Tacos del Norte, Dulce Caravana..."
                  className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#242624] mb-1">
                  Valoración general
                </label>
                <div className="flex items-center gap-1.5 pt-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        rating >= star
                          ? 'bg-[#2E5A3E] text-white border-[#2E5A3E]'
                          : 'bg-white text-[#585C57] border-[#D7D4CA] hover:border-[#2E5A3E]'
                      }`}
                    >
                      {star} ★
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setRating(0)}
                    className="ml-2 text-xs text-[#585C57] hover:text-[#242624] cursor-pointer"
                  >
                    Sin valorar
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#242624] mb-1">
                Mi opinión del evento
              </label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.myOpinion}
                value={myOpinion}
                onChange={(e) => setMyOpinion(e.target.value)}
                placeholder="Qué tal funcionó, rentabilidad, organización, si merece repetir..."
                className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#242624] mb-1">
                Comentarios adicionales
              </label>
              <textarea
                rows={3}
                maxLength={FIELD_LIMITS.comments}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Notas libres: toma eléctrica, permisos, horarios de descarga, acuerdos especiales..."
                className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
              />
            </div>
          </fieldset>

          {/* Sección 4: Alarma y antelación */}
          <fieldset className="space-y-4">
            <legend className="font-display text-base font-semibold text-[#2E5A3E] pb-2 border-b border-[#E2E0D8] w-full flex items-center gap-2">
              <Bell className="w-4 h-4" />
              <span>04. Alarma de aviso para contactar al cliente</span>
            </legend>

            <div className="p-4 rounded-xl bg-[#F5F4F0] border border-[#E2E0D8] space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-xs font-medium text-[#242624] mb-1">
                    Meses de antelación
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={leadMonths}
                    onChange={(e) => setLeadMonths(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm font-mono tabular-nums text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#242624] mb-1">
                    Días de antelación
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={leadDays}
                    onChange={(e) => setLeadDays(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm font-mono tabular-nums text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleRecalculateAlarm(false)}
                    className="px-3 py-2 bg-white hover:bg-[#E9F1EB] text-[#2E5A3E] border border-[#2E5A3E]/30 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    Calcular para este evento
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRecalculateAlarm(true)}
                    className="px-3 py-2 bg-white hover:bg-[#E9F1EB] text-[#2E5A3E] border border-[#2E5A3E]/30 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    Calcular para próximo año
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center pt-2 border-t border-[#E2E0D8]">
                <div>
                  <label className="block text-xs font-medium text-[#242624] mb-1">
                    Fecha y hora de alarma
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="datetime-local"
                      value={alarmDateTime}
                      onChange={(e) => setAlarmDateTime(e.target.value)}
                      className="w-full px-3.5 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm font-mono text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
                    />
                    {alarmDateTime && (
                      <button
                        type="button"
                        onClick={() => setAlarmDateTime('')}
                        className="px-2.5 py-2 text-xs text-[#585C57] hover:text-red-700 border border-[#D7D4CA] bg-white rounded-lg cursor-pointer"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                </div>

                <div className="pt-4 md:pt-5">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={repeatAlarmAnnually}
                      onChange={(e) => setRepeatAlarmAnnually(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#2E5A3E] rounded"
                    />
                    <span>
                      <span className="block text-sm font-medium text-[#242624]">
                        Repetir alarma cada año
                      </span>
                      <span className="block text-xs text-[#585C57]">
                        El aviso volverá a saltar automáticamente cada temporada en la misma fecha y hora.
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </fieldset>

          {/* Pie del formulario */}
          <div className="pt-4 border-t border-[#E2E0D8] flex flex-wrap items-center justify-between gap-4">
            <div>
              {editingEvent && onDelete && (
                <>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar evento</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={handleDelete}
                        className="px-3.5 py-2 text-xs font-medium bg-red-700 hover:bg-red-800 text-white rounded-lg cursor-pointer"
                      >
                        {deleting ? 'Eliminando...' : 'Confirmar borrado'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-3 py-2 text-xs text-[#585C57] hover:text-[#242624] cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-[#585C57] hover:text-[#242624] border border-[#D7D4CA] bg-white rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2 bg-[#2E5A3E] hover:bg-[#234730] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                {saving
                  ? 'Guardando...'
                  : editingEvent
                  ? 'Guardar cambios'
                  : 'Guardar evento'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
