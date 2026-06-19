import { useState, useEffect } from "react";
import api from "../../services/api";
import { Wrench, Package, ShieldCheck, Clock, User, ArrowRight } from "lucide-react";

export default function HistorialTimeline({ equipoId }) {
  const [historial, setHistorial] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (equipoId) {
      api.get(`/maintenance/historial/equipo/${equipoId}`)
        .then(r => setHistorial(r.data))
        .catch(e => console.error("Error loading historial:", e))
        .finally(() => setLoading(false));
    }
  }, [equipoId]);

  const getIcon = (tipo) => {
    switch (tipo) {
      case 'mantenimiento': return <Wrench size={16} className="text-blue-600" />;
      case 'garantia': return <ShieldCheck size={16} className="text-teal-600" />;
      case 'cambio_componente': return <Package size={16} className="text-purple-600" />;
      case 'asignacion': return <User size={16} className="text-amber-600" />;
      default: return <Clock size={16} className="text-slate-600" />;
    }
  };

  const getBadgeColor = (tipo) => {
    switch (tipo) {
      case 'mantenimiento': return "bg-blue-100 border-blue-200 text-blue-700";
      case 'garantia': return "bg-teal-100 border-teal-200 text-teal-700";
      case 'cambio_componente': return "bg-purple-100 border-purple-200 text-purple-700";
      case 'asignacion': return "bg-amber-100 border-amber-200 text-amber-700";
      default: return "bg-slate-100 border-slate-200 text-slate-700";
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-700">Cargando historial...</div>;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
      <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
        <Clock className="text-emerald-500" /> Línea de Tiempo del Equipo
      </h3>

      {historial.length === 0 ? (
        <div className="text-center py-8 text-slate-600">
          <Clock size={48} className="mx-auto mb-3 opacity-20" />
          <p>No hay eventos registrados en el historial de este equipo.</p>
        </div>
      ) : (
        <div className="relative border-l-2 border-slate-200 ml-4 space-y-8 pb-4">
          {historial.map((ev, idx) => (
            <div key={ev.id || idx} className="relative pl-6">
              {/* Timeline Dot */}
              <div className={`absolute -left-[17px] top-1 w-8 h-8 rounded-full border-4 border-white flex items-center justify-center bg-slate-50 shadow-sm`}>
                {getIcon(ev.tipo_evento)}
              </div>
              
              <div className="bg-slate-50 rounded-xl border border-slate-100 p-4 hover:shadow-md transition-shadow">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${getBadgeColor(ev.tipo_evento)}`}>
                      {ev.tipo_evento.replace('_', ' ')}
                    </span>
                    <span className="text-xs text-slate-700 font-medium">
                      {new Date(ev.created_at).toLocaleString()}
                    </span>
                  </div>
                  {ev.orden_id && (
                    <button className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1">
                      Ver Orden <ArrowRight size={12} />
                    </button>
                  )}
                </div>
                
                <p className="text-sm text-slate-800 font-medium mb-1">{ev.descripcion}</p>
                
                {ev.metadata_json && Object.keys(ev.metadata_json).length > 0 && (
                  <div className="mt-3 p-3 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-600">
                    {Object.entries(ev.metadata_json).map(([k, v]) => (
                      <div key={k}><span className="text-slate-600">{k}:</span> {v}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
