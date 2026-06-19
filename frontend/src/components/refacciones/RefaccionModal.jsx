import { useState, useEffect } from "react";
import api from "../../services/api";
import { X, Save, Package } from "lucide-react";

export default function RefaccionModal({ isOpen, onClose, refaccion, onSaved }) {
  const isEdit = !!refaccion;
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    codigo_interno: "",
    nombre: "",
    categoria: "",
    stock_actual: 0,
    stock_minimo: 0,
    costo_unitario: 0,
    ubicacion: ""
  });

  useEffect(() => {
    if (isEdit && refaccion) {
      setForm({
        codigo_interno: refaccion.codigo_interno || "",
        nombre: refaccion.nombre || "",
        categoria: refaccion.categoria || "",
        stock_actual: refaccion.stock_actual || 0,
        stock_minimo: refaccion.stock_minimo || 0,
        costo_unitario: refaccion.costo_unitario || 0,
        ubicacion: refaccion.ubicacion || ""
      });
    }
  }, [refaccion, isEdit]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isEdit) {
        await api.put(`/refacciones/${refaccion.id}`, form);
      } else {
        await api.post(`/refacciones`, form);
      }
      onSaved();
      onClose();
    } catch (error) {
      console.error(error);
      alert("Error al guardar la refacción");
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Package className="text-emerald-600" />
            {isEdit ? 'Editar Refacción / Stock' : 'Registrar Nueva Refacción'}
          </h2>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto">
          <form id="refaccionForm" onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="md:col-span-2">
                <label className="block text-sm font-bold text-slate-700 mb-1">Nombre / Descripción *</label>
                <input 
                  type="text" 
                  required
                  className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500"
                  placeholder="Ej. Memoria RAM DDR4 8GB 3200MHz"
                  value={form.nombre}
                  onChange={(e) => setForm({...form, nombre: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Código / SKU</label>
                <input 
                  type="text" 
                  className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500"
                  placeholder="Ej. RAM-001"
                  value={form.codigo_interno}
                  onChange={(e) => setForm({...form, codigo_interno: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Categoría</label>
                <input 
                  type="text" 
                  className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500"
                  placeholder="Ej. Almacenamiento, Memoria..."
                  value={form.categoria}
                  onChange={(e) => setForm({...form, categoria: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Stock Actual</label>
                <input 
                  type="number" 
                  min="0"
                  className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 font-bold focus:ring-2 focus:ring-emerald-500"
                  value={form.stock_actual}
                  onChange={(e) => setForm({...form, stock_actual: parseInt(e.target.value) || 0})}
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Stock Mínimo Alerta</label>
                <input 
                  type="number" 
                  min="0"
                  className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 font-bold focus:ring-2 focus:ring-emerald-500"
                  value={form.stock_minimo}
                  onChange={(e) => setForm({...form, stock_minimo: parseInt(e.target.value) || 0})}
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Costo Unitario ($)</label>
                <input 
                  type="number" 
                  step="0.01"
                  min="0"
                  className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 font-bold focus:ring-2 focus:ring-emerald-500"
                  value={form.costo_unitario}
                  onChange={(e) => setForm({...form, costo_unitario: parseFloat(e.target.value) || 0})}
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Ubicación Física</label>
                <select 
                  className="w-full border border-slate-300 rounded-xl p-3 text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500 bg-white"
                  value={form.ubicacion}
                  onChange={(e) => setForm({...form, ubicacion: e.target.value})}
                >
                  <option value="">-- Seleccionar Almacén --</option>
                  <option value="Almacén Oficina Central">Almacén Oficina Central</option>
                  <option value="Almacén Zacatlan">Almacén Zacatlan</option>
                  <option value="Almacén Chamontoya">Almacén Chamontoya</option>
                  <option value="Almacén Cuacuila">Almacén Cuacuila</option>
                </select>
              </div>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
          <button 
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-slate-600 font-bold hover:bg-slate-200 rounded-xl transition-colors"
          >
            Cancelar
          </button>
          <button 
            type="submit"
            form="refaccionForm"
            disabled={loading}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-xl font-bold shadow-lg shadow-emerald-600/20 flex items-center gap-2 transition-all disabled:opacity-50"
          >
            <Save size={20} />
            {loading ? 'Guardando...' : 'Guardar Refacción'}
          </button>
        </div>
      </div>
    </div>
  );
}
