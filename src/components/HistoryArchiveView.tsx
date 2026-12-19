import { useMemo, useState } from 'react';
import { CopyPlus, Edit3, Mail, Phone, Search } from 'lucide-react';
import { CONTACT_STATUS_META, FoodTruckEvent } from '../types/events';
import { formatCurrency, formatDateES } from '../utils/dateAndAlarm';

interface HistoryArchiveViewProps {
  events: FoodTruckEvent[];
  loading: boolean;
  onEditEvent: (event: FoodTruckEvent) => void;
  onDuplicateForCurrentYear: (event: FoodTruckEvent) => void;
}

export function HistoryArchiveView({
  events,
  loading,
  onEditEvent,
  onDuplicateForCurrentYear,
}: HistoryArchiveViewProps) {
  const currentYear = new Date().getFullYear();
  const [yearFilter, setYearFilter] = useState<string>('todos');
  const [search, setSearch] = useState('');

  const yearsSummary = useMemo(() => {
    const map = new Map<
      number,
      {
        year: number;
        count: number;
        totalBilled: number;
        totalPrice: number;
        totalHours: number;
        earlyDropOffCount: number;
        ratingSum: number;
        ratingCount: number;
      }
    >();

    for (const ev of events) {
      const y = ev.year || Number(ev.startDate.slice(0, 4));
      const row = map.get(y) || {
        year: y,
        count: 0,
        totalBilled: 0,
        totalPrice: 0,
        totalHours: 0,
        earlyDropOffCount: 0,
        ratingSum: 0,
        ratingCount: 0,
      };
      row.count += 1;
      row.totalBilled += ev.amountBilled || 0;
      row.totalPrice += ev.eventPrice || 0;
      row.totalHours += ev.hoursCount || 0;
      if (ev.earlyDropOff) row.earlyDropOffCount += 1;
      if (ev.rating > 0) {
        row.ratingSum += ev.rating;
        row.ratingCount += 1;
      }
      map.set(y, row);
    }

    return Array.from(map.values()).sort((a, b) => b.year - a.year);
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events
      .filter((ev) => {
        if (yearFilter === 'anteriores' && ev.year >= currentYear) return false;
        if (yearFilter !== 'todos' && yearFilter !== 'anteriores' && ev.year !== Number(yearFilter)) {
          return false;
        }
        if (!q) return true;
        return (
          ev.name.toLowerCase().includes(q) ||
          ev.contactPerson.toLowerCase().includes(q) ||
          ev.location.toLowerCase().includes(q) ||
          ev.myOpinion.toLowerCase().includes(q) ||
            (ev.productDescription || '').toLowerCase().includes(q) ||
          ev.foodTrucksPresent.toLowerCase().includes(q) ||
          ev.comments.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [events, yearFilter, search, currentYear]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-4">
        <div className="h-9 w-72 bg-[#E6E4DC] rounded-lg animate-pulse" />
        <div className="h-52 bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#2E5A3E]">
          Registro histórico y años anteriores
        </h1>
        <p className="text-sm text-[#585C57] mt-1">
          Compara facturación entre temporadas, revisa tu opinión de cada plaza y recontrata clientes de años pasados en un clic.
        </p>
      </div>

      {/* Tabla comparativa por año */}
      <div className="bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E0D8] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#2E5A3E]">
            Resumen comparativo por año
          </h2>
          <span className="text-xs text-[#585C57] tabular-nums">
            {yearsSummary.length} {yearsSummary.length === 1 ? 'temporada' : 'temporadas'}
          </span>
        </div>

        {yearsSummary.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#585C57]">
            Aún no hay datos históricos registrados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E0D8] bg-[#F5F4F0] text-xs font-medium text-[#585C57]">
                  <th className="py-3 px-4">Año</th>
                  <th className="py-3 px-4 text-right">Eventos</th>
                  <th className="py-3 px-4 text-right">Horas totales</th>
                  <th className="py-3 px-4 text-right">Precio eventos</th>
                  <th className="py-3 px-4 text-right">Facturado total</th>
                  <th className="py-3 px-4 text-right">Entrega previa</th>
                  <th className="py-3 px-4 text-right">Valoración media</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E0D8] text-sm tabular-nums">
                {yearsSummary.map((row) => (
                  <tr
                    key={row.year}
                    onClick={() => setYearFilter(String(row.year))}
                    className="hover:bg-[#F5F4F0] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-[#2E5A3E]">
                      {row.year}
                      {row.year < currentYear && (
                        <span className="ml-2 text-[11px] font-sans font-normal text-[#585C57]">
                          Archivo
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono">{row.count}</td>
                    <td className="py-3 px-4 text-right font-mono">{row.totalHours} h</td>
                    <td className="py-3 px-4 text-right font-mono">
                      {formatCurrency(row.totalPrice)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#2E5A3E]">
                      {formatCurrency(row.totalBilled)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      {row.earlyDropOffCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      {row.ratingCount > 0
                        ? `${(row.ratingSum / row.ratingCount).toFixed(1)} / 5`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Filtros del archivo */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl p-3.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#585C57] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar en opiniones, comentarios, food trucks, clientes..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#D7D4CA] rounded-lg text-sm text-[#242624] focus:outline-none focus:border-[#2E5A3E]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setYearFilter('todos')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              yearFilter === 'todos'
                ? 'bg-[#2E5A3E] text-white'
                : 'bg-white border border-[#E2E0D8] text-[#585C57] hover:text-[#242624]'
            }`}
          >
            Todos
          </button>
          <button
            type="button"
            onClick={() => setYearFilter('anteriores')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              yearFilter === 'anteriores'
                ? 'bg-[#2E5A3E] text-white'
                : 'bg-white border border-[#E2E0D8] text-[#585C57] hover:text-[#242624]'
            }`}
          >
            Solo años anteriores
          </button>
          {yearsSummary.map((r) => (
            <button
              key={r.year}
              type="button"
              onClick={() => setYearFilter(String(r.year))}
              className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md cursor-pointer ${
                yearFilter === String(r.year)
                  ? 'bg-[#2E5A3E] text-white'
                  : 'bg-white border border-[#E2E0D8] text-[#585C57] hover:text-[#242624]'
              }`}
            >
              {r.year}
            </button>
          ))}
        </div>
      </div>

      {/* Fichas de historial */}
      <div className="space-y-4">
        {filteredEvents.length === 0 ? (
          <div className="bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl p-8 text-center text-sm text-[#585C57]">
            No hay registros que coincidan con el filtro actual.
          </div>
        ) : (
          filteredEvents.map((ev) => (
            <article
              key={ev.id}
              className="bg-[#FAF9F6] border border-[#E2E0D8] rounded-xl p-6 space-y-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                <div>
                  <div className="text-xs text-[#585C57] mb-1">
                    <span className="font-mono font-semibold text-[#2E5A3E]">{ev.year}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{formatDateES(ev.startDate)}</span>
                    {ev.endDate !== ev.startDate && <span> — {formatDateES(ev.endDate)}</span>}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{ev.eventType}</span>
                    {ev.location && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{ev.location}</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#242624]">
                    {ev.name}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditEvent(ev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D7D4CA] bg-white hover:border-[#2E5A3E] text-[#242624] rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Editar ficha</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateForCurrentYear(ev)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#2E5A3E] hover:bg-[#234730] text-white rounded-lg cursor-pointer"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    <span>Contratar / Copiar a {currentYear}</span>
                  </button>
                </div>
              </div>

              {/* Métricas clave del evento */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 py-3 border-y border-[#E2E0D8] text-xs tabular-nums">
                <div>
                  <span className="text-[#585C57] block">Facturado</span>
                  <span className="font-mono text-sm font-semibold text-[#2E5A3E]">
                    {formatCurrency(ev.amountBilled)}
                  </span>
                </div>
                <div>
                  <span className="text-[#585C57] block">Precio evento</span>
                  <span className="font-mono text-sm font-medium text-[#242624]">
                    {formatCurrency(ev.eventPrice)}
                  </span>
                </div>
                <div>
                  <span className="text-[#585C57] block">Duración</span>
                  <span className="font-mono text-sm font-medium text-[#242624]">
                    {ev.hoursCount} horas
                  </span>
                </div>
                <div>
                  <span className="text-[#585C57] block">Entrega previa</span>
                  <span className="text-sm font-medium text-[#242624]">
                    {ev.earlyDropOff ? 'Sí, dejar antes' : 'No necesaria'}
                  </span>
                </div>
                <div>
                  <span className="text-[#585C57] block">Valoración</span>
                  <span className="font-mono text-sm font-medium text-[#242624]">
                    {ev.rating > 0 ? `${ev.rating} / 5 ★` : 'Sin valorar'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-sm">
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[#585C57]">
                    Cliente y contacto ({CONTACT_STATUS_META[ev.contactStatus]?.label})
                  </div>
                  <div className="font-medium text-[#242624]">
                    {ev.contactPerson || 'Sin persona asignada'}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#2E5A3E]">
                    {ev.phone && (
                      <a
                        href={`tel:${ev.phone}`}
                        className="inline-flex items-center gap-1 hover:underline font-mono"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{ev.phone}</span>
                      </a>
                    )}
                    {ev.email && (
                      <a
                        href={`mailto:${ev.email}`}
                        className="inline-flex items-center gap-1 hover:underline"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{ev.email}</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[#585C57]">
                    Mi opinión y food trucks presentes
                  </div>
                  <p className="text-xs text-[#242624] leading-relaxed">
                    {ev.myOpinion || 'Sin opinión registrada.'}
                  </p>
                  {ev.foodTrucksPresent && (
                    <p className="text-xs text-[#585C57]">
                      Food trucks: {ev.foodTrucksPresent}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[#585C57]">
                    Comentarios y logística previa
                  </div>
                  {ev.earlyDropOff && ev.earlyDropOffNotes && (
                    <p className="text-xs font-medium text-[#B45309]">
                      Entrega previa: {ev.earlyDropOffNotes}
                    </p>
                  )}
                  <p className="text-xs text-[#242624] leading-relaxed">
                    {ev.comments || 'Sin comentarios adicionales.'}
                  </p>
                  <p className="text-xs text-[#242624]">
                    Bebidas: {ev.canBringDrinks === 'si' ? 'Sí, podemos llevar' : ev.canBringDrinks === 'no' ? 'No podemos llevar' : 'Sin indicar'}
                    {' · '}Descuento staff: {ev.staffDiscountPercent ? `${ev.staffDiscountPercent}%` : '0%'}
                  </p>
                  <p className="text-xs text-[#242624]">
                    Producto: {ev.usualProduct === 'si' ? 'Lo de siempre' : ev.usualProduct === 'no' ? (ev.productDescription || 'Distinto al de siempre (sin descripción)') : 'Sin indicar'}
                  </p>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
