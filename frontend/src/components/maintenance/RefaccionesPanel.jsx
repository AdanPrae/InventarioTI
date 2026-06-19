import { useState, useEffect } from "react";
import api from "../../services/api";
import { Plus, Package, DollarSign, Calculator, Trash2 } from "lucide-react";

export default function RefaccionesPanel({ ordenId }) {
  const [refacciones, setRefacciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [inventario, setInventario] = useState([]);

  const [form, setForm] = useState({
    refaccion_inventario_id: "",
    nombre: "",
    cantidad: 1,
    costo_unitario: 0
  });

  useEffect(() => {
    loadRefacciones();
  }, [ordenId]);

  const loadRefacciones = async () => {
    setLoading(true);
    try {
      const [ordenRes, invRes] = await Promise.all([
        api.get(`/maintenance/ordenes/${ordenId}/refacciones`),
        api.get(`/refacciones?limit=5000`)
      ]);
      setRefacciones(ordenRes.data || []);
      setInventario(invRes.data || []);
    } catch (error) {
      console.error("Error al cargar refacciones:", error);
    }
    setLoading(false);
  };

  const handleSelectRefaccion = (e) => {
    const id = e.target.value;
    if (!id) {
      setForm({ ...form, refaccion_inventario_id: "", nombre: "", costo_unitario: 0 });
      return;
    }
    
    const selected = inventario.find(i => i.id.toString() === id);
    if (selected) {
      setForm({
        ...form,
        refaccion_inventario_id: selected.id,
        nombre: selected.nombre,
        costo_unitario: selected.costo_unitario
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nombre || form.cantidad <= 0 || form.costo_unitario < 0) {
      return alert("Por favor completa los campos correctamente");
    }

    setSubmitting(true);
    try {
      await api.post(`/maintenance/ordenes/${ordenId}/refacciones`, form);
      setForm({ refaccion_inventario_id: "", nombre: "", cantidad: 1, costo_unitario: 0 });
      loadRefacciones();
    } catch (error) {
      console.error("Error al agregar refacción:", error);
      alert("Error al agregar refacción");
    }
    setSubmitting(false);
  };

  const handleDelete = async (id) => {
    if (!confirm("¿Eliminar esta refacción de la orden?")) return;
    try {
      await api.delete(`/maintenance/refacciones/${id}`);
      loadRefacciones();
    } catch (error) {
      alert("Error al eliminar");
    }
  };

  const totalCalculado = form.cantidad * form.costo_unitario;
  const granTotal = refacciones.reduce((acc, curr) => acc + (curr.cantidad * curr.costo_unitario), 0);

  if (loading) return <div className="p-10 text-center text-slate-700">Cargando refacciones...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Plus size={18} className="text-emerald-500" />
          Añadir Refacción Utilizada
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Refacción del Inventario</label>
              <select
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500"
                value={form.refaccion_inventario_id}
                onChange={handleSelectRefaccion}
                required
              >
                <option value="">-- Seleccionar Refacción --</option>
                {inventario.map(inv => (
                  <option key={inv.id} value={inv.id}>
                    {inv.codigo_interno ? `[${inv.codigo_interno}] ` : ''}{inv.nombre} - Stock: {inv.stock_actual}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cantidad</label>
              <input
                type="number"
                min="1"
                step="1"
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500"
                value={form.cantidad}
                onChange={(e) => setForm({ ...form, cantidad: parseFloat(e.target.value) || 0 })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Costo Unitario ($)</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <DollarSign size={14} className="text-slate-600" />
                </div>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="w-full border border-slate-300 rounded-lg py-2.5 pl-8 pr-3 text-sm text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500"
                  value={form.costo_unitario}
                  onChange={(e) => setForm({ ...form, costo_unitario: parseFloat(e.target.value) || 0 })}
                  required
                />
              </div>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row justify-between items-center bg-slate-50 p-4 rounded-lg border border-slate-200 gap-4">
            <div className="flex items-center gap-2 text-slate-600 font-semibold">
              <Calculator size={18} />
              Total Calculado: <span className="text-emerald-700 text-lg">${totalCalculado.toFixed(2)}</span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-bold shadow-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Plus size={16} />
              {submitting ? 'Añadiendo...' : 'Añadir a la Orden'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <Package size={18} className="text-slate-700" />
            Refacciones en esta Orden
          </h3>
          <div className="bg-white px-3 py-1 rounded-md border border-slate-200 text-sm font-bold text-slate-700 shadow-sm">
            Costo Total: <span className="text-red-600">${granTotal.toFixed(2)}</span>
          </div>
        </div>
        {refacciones.length === 0 ? (
          <div className="p-8 text-center text-slate-700 text-sm">No se han utilizado refacciones.</div>
        ) : (
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-slate-700 text-xs uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Refacción</th>
                <th className="px-4 py-3 text-right">Cantidad</th>
                <th className="px-4 py-3 text-right">Costo Unit.</th>
                <th className="px-4 py-3 text-right">Subtotal</th>
                <th className="px-4 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {refacciones.map((ref, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{ref.nombre_mostrar || ref.nombre}</td>
                  <td className="px-4 py-3 text-right font-semibold">{ref.cantidad}</td>
                  <td className="px-4 py-3 text-right">${Number(ref.costo_unitario).toFixed(2)}</td>
                  <td className="px-4 py-3 text-right font-bold text-slate-700">
                    ${(ref.cantidad * ref.costo_unitario).toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => handleDelete(ref.id)} className="text-red-500 hover:text-red-700 transition-colors p-1" title="Eliminar refacción">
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
