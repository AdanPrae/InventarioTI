import { useState, useEffect } from "react";
import api from "../../services/api";
import { AlertTriangle, CheckCircle, Clock, XCircle, AlertCircle } from "lucide-react";

export default function ChecklistPanel({ ordenId }) {
  const [checklist, setChecklist] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadChecklist();
  }, [ordenId]);

  const loadChecklist = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/maintenance/ordenes/${ordenId}/checklist`);
      setChecklist(data.length ? data : []);
    } catch (error) {
      console.error("Error al cargar checklist:", error);
    }
    setLoading(false);
  };

  const handleChangeEstado = async (id, nuevoEstado) => {
    try {
      await api.put(`/maintenance/ordenes/${ordenId}/checklist/${id}`, { estado: nuevoEstado });
      setChecklist(prev => prev.map(item => item.id === id ? { ...item, estado: nuevoEstado } : item));
    } catch (error) {
      console.error("Error al actualizar checklist:", error);
      alert("Error al actualizar estado");
    }
  };

  const getStatusIcon = (estado) => {
    switch (estado) {
      case 'realizado': return <CheckCircle className="text-emerald-500" size={18} />;
      case 'requiere_correccion': return <AlertCircle className="text-amber-500" size={18} />;
      case 'no_aplica': return <XCircle className="text-slate-600" size={18} />;
      default: return <Clock className="text-slate-600" size={18} />;
    }
  };

  if (loading) return <div className="p-10 text-center text-slate-700">Cargando checklist...</div>;

  if (checklist.length === 0) return (
    <div className="p-10 text-center text-slate-700 bg-white rounded-xl border border-slate-200 shadow-sm">
      <p>No hay items en el checklist para esta orden.</p>
    </div>
  );

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
        <h3 className="font-bold text-slate-800">Checklist de Revisión</h3>
        <span className="text-xs font-semibold text-slate-700 bg-slate-200 px-2 py-1 rounded-full">
          {checklist.filter(i => i.estado === 'realizado').length} / {checklist.length} Completados
        </span>
      </div>
      <ul className="divide-y divide-slate-100">
        {checklist.map((item) => (
          <li key={item.id} className="p-4 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5">{getStatusIcon(item.estado)}</div>
              <div>
                <p className="text-sm font-semibold text-slate-800">{item.item_nombre || item.descripcion}</p>
                {item.estado === 'requiere_correccion' && (
                  <div className="mt-2 flex items-center gap-2 text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg text-xs font-medium border border-amber-200">
                    <AlertTriangle size={14} />
                    Este hallazgo requerirá la generación automática de un ticket correctivo.
                  </div>
                )}
              </div>
            </div>
            <div className="shrink-0">
              <select
                className="border border-slate-300 rounded-lg text-sm text-slate-900 font-medium p-2 bg-white focus:ring-2 focus:ring-emerald-500"
                value={item.estado || 'pendiente'}
                onChange={(e) => handleChangeEstado(item.id, e.target.value)}
              >
                <option value="pendiente">Pendiente</option>
                <option value="realizado">Realizado</option>
                <option value="requiere_correccion">Requiere Corrección</option>
                <option value="no_aplica">No Aplica</option>
              </select>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
