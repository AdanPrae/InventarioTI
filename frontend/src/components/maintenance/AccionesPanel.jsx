import { useState, useEffect } from "react";
import api from "../../services/api";
import { Plus, Wrench, Settings, AlertTriangle, Trash2 } from "lucide-react";

export default function AccionesPanel({ ordenId }) {
  const [acciones, setAcciones] = useState([]);
  const [catalogo, setCatalogo] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    accion_catalogo_id: "",
    descripcion_custom: "",
    es_mejora_equipo: false,
    campo_actualizar: "",
    valor_nuevo: ""
  });

  useEffect(() => {
    loadData();
  }, [ordenId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [accionesRes, catalogoRes] = await Promise.all([
        api.get(`/maintenance/ordenes/${ordenId}/acciones`),
        api.get('/maintenance/acciones-catalogo').catch(() => ({ data: [] }))
      ]);
      setAcciones(accionesRes.data || []);
      setCatalogo(catalogoRes.data || []);
    } catch (error) {
      console.error("Error al cargar acciones:", error);
    }
    setLoading(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.accion_catalogo_id && !form.descripcion_custom) {
      return alert("Selecciona una acción del catálogo o escribe una descripción custom");
    }

    setSubmitting(true);
    try {
      await api.post(`/maintenance/ordenes/${ordenId}/acciones`, form);
      // Reset form
      setForm({
        accion_catalogo_id: "",
        descripcion_custom: "",
        es_mejora_equipo: false,
        campo_actualizar: "",
        valor_nuevo: ""
      });
      loadData();
    } catch (error) {
      console.error("Error al agregar acción:", error);
      alert("Error al agregar la acción");
    }
    setSubmitting(false);
  };

  const handleDelete = async (id) => {
    if (!confirm("¿Eliminar esta acción de la orden?")) return;
    try {
      await api.delete(`/maintenance/acciones/${id}`);
      loadData();
    } catch (error) {
      console.error("Error al eliminar acción:", error);
      alert("Error al eliminar");
    }
  };

  if (loading) return <div className="p-10 text-center text-slate-700">Cargando acciones...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Plus size={18} className="text-emerald-500" />
          Registrar Nueva Acción
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Acción del Catálogo</label>
              <select
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500"
                value={form.accion_catalogo_id}
                onChange={(e) => setForm({ ...form, accion_catalogo_id: e.target.value })}
              >
                <option value="">-- Seleccionar --</option>
                {catalogo.map(c => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">O Descripción Manual</label>
              <input
                type="text"
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500"
                placeholder="Ej. Limpieza profunda del equipo"
                value={form.descripcion_custom}
                onChange={(e) => setForm({ ...form, descripcion_custom: e.target.value })}
                disabled={!!form.accion_catalogo_id}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 mt-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
            <input
              type="checkbox"
              id="es_mejora"
              className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 text-slate-900 font-medium"
              checked={form.es_mejora_equipo}
              onChange={(e) => setForm({ ...form, es_mejora_equipo: e.target.checked })}
            />
            <label htmlFor="es_mejora" className="text-sm font-semibold text-slate-700 cursor-pointer select-none">
              Esta acción implica una mejora en el hardware del equipo (Ej. Aumento de RAM)
            </label>
          </div>

          {form.es_mejora_equipo && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-emerald-50 p-4 rounded-lg border border-emerald-100">
              <div>
                <label className="block text-xs font-semibold text-emerald-800 mb-1">Atributo a Actualizar</label>
                <input
                  type="text"
                  className="w-full border border-emerald-200 rounded-lg p-2.5 text-sm text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500 bg-white"
                  placeholder="Ej. RAM, Disco Duro"
                  value={form.campo_actualizar}
                  onChange={(e) => setForm({ ...form, campo_actualizar: e.target.value })}
                  required={form.es_mejora_equipo}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-800 mb-1">Nuevo Valor</label>
                <input
                  type="text"
                  className="w-full border border-emerald-200 rounded-lg p-2.5 text-sm text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500 bg-white"
                  placeholder="Ej. 16GB, 1TB SSD"
                  value={form.valor_nuevo}
                  onChange={(e) => setForm({ ...form, valor_nuevo: e.target.value })}
                  required={form.es_mejora_equipo}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-bold shadow-sm transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              <Plus size={16} />
              {submitting ? 'Agregando...' : 'Agregar Acción'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50">
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <Wrench size={18} className="text-slate-700" />
            Acciones Registradas
          </h3>
        </div>
        {acciones.length === 0 ? (
          <div className="p-8 text-center text-slate-700 text-sm">No hay acciones registradas aún.</div>
        ) : (
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-slate-700 text-xs uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Descripción</th>
                <th className="px-4 py-3">Mejora de Hardware</th>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {acciones.map((acc, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {acc.catalogo_nombre || acc.descripcion}
                  </td>
                  <td className="px-4 py-3">
                    {acc.es_mejora ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium bg-emerald-100 text-emerald-800 px-2 py-1 rounded-md">
                        <Settings size={12} />
                        {acc.campo_actualizado}: {acc.valor_nuevo}
                      </span>
                    ) : (
                      <span className="text-slate-600">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {acc.fecha ? new Date(acc.fecha).toLocaleDateString() : '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => handleDelete(acc.id)} className="text-red-500 hover:text-red-700 transition-colors p-1" title="Eliminar acción">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
