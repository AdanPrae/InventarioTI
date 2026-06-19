import { useState, useEffect } from "react";
import api from "../../services/api";
import { Search, Filter, Wrench, Calendar as CalIcon, ArrowRight, ShieldAlert, CheckCircle2, Clock, Trash2 } from "lucide-react";

export default function OrdenesList({ onEdit }) {
  const [ordenes, setOrdenes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const loadOrdenes = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/maintenance/ordenes");
      setOrdenes(data);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadOrdenes();
  }, []);

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!confirm("¿Estás seguro de eliminar esta orden? Se regresarán las refacciones usadas al inventario.")) return;
    try {
      await api.delete(`/maintenance/ordenes/${id}`);
      loadOrdenes();
    } catch (err) {
      alert("Error al eliminar orden: " + err.message);
    }
  };

  const getStatusBadge = (status) => {
    const s = status.toLowerCase();
    if (s === 'abierta') return "bg-blue-100 text-blue-700";
    if (s === 'en_diagnostico') return "bg-purple-100 text-purple-700";
    if (s === 'en_proceso') return "bg-amber-100 text-amber-700";
    if (s === 'en_espera_refaccion') return "bg-orange-100 text-orange-700";
    if (s === 'cerrada') return "bg-emerald-100 text-emerald-700";
    if (s === 'cancelada') return "bg-slate-200 text-slate-700";
    return "bg-slate-100 text-slate-700";
  };

  const getTypeBadge = (type) => {
    if (type === 'preventivo') return "bg-indigo-50 text-indigo-700 border-indigo-200";
    if (type === 'correctivo') return "bg-rose-50 text-rose-700 border-rose-200";
    if (type === 'garantia') return "bg-teal-50 text-teal-700 border-teal-200";
    return "bg-slate-50 border-slate-200";
  };

  return (
    <div className="p-8">
      <div className="flex justify-between items-end mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Gestión de Órdenes</h2>
          <p className="text-slate-700">Mantenimientos preventivos, correctivos y garantías</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 mb-6 flex gap-4">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-3 text-slate-600" />
          <input 
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            placeholder="Buscar por folio, equipo, serie..." 
            value={search} onChange={e => setSearch(e.target.value)} 
          />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 font-semibold text-slate-600">Folio / Fecha</th>
              <th className="px-4 py-3 font-semibold text-slate-600">Tipo</th>
              <th className="px-4 py-3 font-semibold text-slate-600">Equipo</th>
              <th className="px-4 py-3 font-semibold text-slate-600">Estado</th>
              <th className="px-4 py-3 font-semibold text-slate-600">Analista</th>
              <th className="px-4 py-3 font-semibold text-slate-600 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan="6" className="text-center py-8 text-slate-700">Cargando...</td></tr>
            ) : ordenes.length === 0 ? (
              <tr><td colSpan="6" className="text-center py-8 text-slate-700">No hay órdenes registradas.</td></tr>
            ) : ordenes.filter(o => o.folio.includes(search) || (o.asset_tag||'').includes(search) || (o.asset_name||'').toLowerCase().includes(search.toLowerCase())).map(o => (
              <tr key={o.id} className="hover:bg-slate-50 transition-colors group cursor-pointer" onClick={() => onEdit(o.id)}>
                <td className="px-4 py-3">
                  <div className="font-bold text-slate-900">{o.folio}</div>
                  <div className="text-xs text-slate-700 flex items-center gap-1 mt-0.5">
                    <CalIcon size={12} /> {o.fecha_ingreso ? new Date(o.fecha_ingreso).toLocaleDateString() : '-'}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2.5 py-1 rounded-lg border text-xs font-bold uppercase tracking-wide ${getTypeBadge(o.tipo_servicio)}`}>
                    {o.tipo_servicio}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium text-blue-700">{o.asset_tag}</div>
                  <div className="text-xs text-slate-700">{o.categoria} • {o.marca}</div>
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${getStatusBadge(o.estado)}`}>
                    {o.estado.replace('_', ' ')}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="text-sm">{o.analista_asignado || 'Sin asignar'}</div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button className="p-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200">
                      <ArrowRight size={16} />
                    </button>
                    <button onClick={(e) => handleDelete(e, o.id)} className="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
