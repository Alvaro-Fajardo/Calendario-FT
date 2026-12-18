import { useState } from 'react';
import { ArrowRight, Bell, Calendar, History, Truck } from 'lucide-react';
import { MONTHS_SHORT_ES } from '../utils/dateAndAlarm';

interface CoverPageProps {
  isAuthenticated: boolean;
  authLoading: boolean;
  activeAlarmsCount: number;
  totalEventsCount: number;
  onSignIn: () => void;
  onOpenCalendar: () => void;
  onOpenAlarms: () => void;
  onCreateEvent: () => void;
}

const COVER_IMAGE_PATH = '/src/assets/images/the_flames_green_container_1796851936457.jpg';

export function CoverPage({
  isAuthenticated,
  authLoading,
  activeAlarmsCount,
  totalEventsCount,
  onSignIn,
  onOpenCalendar,
  onOpenAlarms,
  onCreateEvent,
}: CoverPageProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative overflow-hidden">
      {/* Fondo de calendario anual difuminado detrás del remolque food truck */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-0 h-[720px] overflow-hidden opacity-50"
      >
        <div className="max-w-7xl mx-auto px-6 pt-6 grid grid-cols-3 md:grid-cols-6 gap-5 blur-[2px]">
          {MONTHS_SHORT_ES.map((month, idx) => (
            <div
              key={month}
              className="border border-[#C9C5B9] bg-[#FAF9F6]/85 rounded-lg p-3.5"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-[#2E5A3E] mb-2 tracking-wide">
                <span>{month}</span>
                <span className="font-mono text-[10px] text-[#585C57]">
                  {new Date().getFullYear()}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1 text-[10px] font-mono text-[#242624]">
                {Array.from({ length: 30 }, (_, d) => {
                  const isHighlighted = (d + idx * 3) % 9 === 0;
                  return (
                    <span
                      key={d}
                      className={`h-4 flex items-center justify-center rounded-sm ${
                        isHighlighted
                          ? 'bg-[#2E5A3E]/40 text-[#242624] font-semibold'
                          : ''
                      }`}
                    >
                      {d + 1}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-[#F5F4F0]/15 via-[#F5F4F0]/45 to-[#F5F4F0]" />
      </div>

      {/* Hero principal */}
      <section className="relative max-w-7xl mx-auto px-6 pt-10 pb-14 lg:pt-14 lg:pb-18">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          {/* Columna de texto */}
          <div className="lg:col-span-5 flex flex-col justify-center bg-[#FAF9F6]/92 backdrop-blur-sm border border-[#E2E0D8] rounded-xl p-8 lg:p-10">
            <p className="text-xs font-medium tracking-wide text-[#585C57] mb-3">
              Gestión anual de eventos y recontrataciones para food truck
            </p>
            <h1 className="font-display text-4xl lg:text-5xl font-semibold text-[#2E5A3E] leading-[1.1] tracking-tight mb-5 text-balance">
              The Flames Calendar
            </h1>
            <p className="text-base text-[#242624] leading-relaxed mb-4">
              Organiza tu calendario anual, conserva el registro completo de años
              anteriores con facturación e incidencias, y programa alarmas con meses o
              días de antelación para volver a contactar a cada cliente a tiempo.
            </p>
            <p className="text-sm text-[#585C57] leading-relaxed mb-8">
              Guarda contacto, teléfono, correo, web, horas, entrega previa del
              remolque, food trucks asistentes, tu opinión y notas en un solo archivo.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <>
                  <button
                    type="button"
                    onClick={onOpenCalendar}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2E5A3E] hover:bg-[#234730] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Abrir calendario anual</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onCreateEvent}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FAF9F6] hover:bg-[#EDEBE4] text-[#2E5A3E] border border-[#2E5A3E]/30 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Registrar evento</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={onSignIn}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#2E5A3E] hover:bg-[#234730] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{authLoading ? 'Conectando...' : 'Entrar con Google para empezar'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>

            {isAuthenticated && (
              <div className="mt-7 pt-5 border-t border-[#E2E0D8] flex flex-wrap items-center gap-4 text-xs text-[#585C57] tabular-nums">
                <span>{totalEventsCount} eventos registrados</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenAlarms}
                  className="text-[#2E5A3E] font-medium hover:underline cursor-pointer"
                >
                  {activeAlarmsCount > 0
                    ? `${activeAlarmsCount} alarmas pendientes de atender`
                    : 'Sin alarmas vencidas hoy'}
                </button>
              </div>
            )}
          </div>

          {/* Columna visual: Remolque Food Truck contenedor verde pálido sobre calendario difuminado */}
          <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-[#E2E0D8] bg-[#FAF9F6] min-h-[360px] lg:min-h-[480px]">
            {!imgFailed ? (
              <img
                src={COVER_IMAGE_PATH}
                alt="Remolque food truck tipo contenedor verde pálido The Flames sobre calendario anual difuminado"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-center lg:h-full"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-[#ECEAE2] text-center">
                <Truck className="w-16 h-16 text-[#2E5A3E] mb-4" />
                <p className="font-display text-xl font-semibold text-[#2E5A3E]">
                  The Flames Calendar
                </p>
                <p className="text-sm text-[#585C57] mt-1">
                  Remolque food truck contenedor verde pálido · Planificación anual
                </p>
              </div>
            )}

            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#242624]/80 via-[#242624]/30 to-transparent px-6 py-4 flex items-end justify-between gap-4">
              <div className="text-white">
                <p className="text-sm font-medium">
                  The Flames · Remolque contenedor
                </p>
                <p className="text-xs text-white/85 mt-0.5">
                  Calendario multi-año · Facturación · Alarmas anuales automáticas
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Franja inferior de 4 capacidades clave */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E2E0D8] bg-[#FAF9F6] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E2E0D8]">
          <div className="p-6">
            <div className="flex items-center gap-2 text-[#2E5A3E] mb-2">
              <Calendar className="w-4 h-4 shrink-0" />
              <h2 className="font-display text-base font-semibold">Calendario anual</h2>
            </div>
            <p className="text-sm text-[#585C57] leading-relaxed">
              Vista de 12 meses, calendario mensual detallado y fechas múltiples con el año incluido.
            </p>
          </div>

          <div className="p-6">
            <div className="flex items-center gap-2 text-[#2E5A3E] mb-2">
              <History className="w-4 h-4 shrink-0" />
              <h2 className="font-display text-base font-semibold">Años anteriores</h2>
            </div>
            <p className="text-sm text-[#585C57] leading-relaxed">
              Consulta ediciones pasadas, horas trabajadas, cantidad facturada, opinión y food trucks presentes.
            </p>
          </div>

          <div className="p-6">
            <div className="flex items-center gap-2 text-[#2E5A3E] mb-2">
              <Bell className="w-4 h-4 shrink-0" />
              <h2 className="font-display text-base font-semibold">Alarmas con antelación</h2>
            </div>
            <p className="text-sm text-[#585C57] leading-relaxed">
              Elige meses y días de antelación, fecha y hora exacta de aviso y repetición cada año.
            </p>
          </div>

          <div className="p-6">
            <div className="flex items-center gap-2 text-[#2E5A3E] mb-2">
              <Truck className="w-4 h-4 shrink-0" />
              <h2 className="font-display text-base font-semibold">Logística del remolque</h2>
            </div>
            <p className="text-sm text-[#585C57] leading-relaxed">
              Registra si hay que dejar el food truck antes, persona de contacto, teléfono, correo y web.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
