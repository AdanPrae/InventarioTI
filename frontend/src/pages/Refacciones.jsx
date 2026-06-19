import { useState, useEffect } from "react";
import api from "../services/api";
import { Plus, Search, Edit2, Trash2, Package, AlertTriangle } from "lucide-react";
import RefaccionModal from "../components/refacciones/RefaccionModal";

export default function Refacciones() {
  const [refacciones, setRefacciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRefaccion, setEditingRefaccion] = useState(null);

  useEffect(() => {
    loadRefacciones();
  }, [search]);

  const loadRefacciones = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/refacciones?limit=1000${search ? `&q=${search}` : ''}`);
      setRefacciones(data || []);
    } catch (error) {
      console.error("Error al cargar refacciones", error);
    }
    setLoading(false);
  };

  const handleCreate = () => {
    setEditingRefaccion(null);
    setIsModalOpen(true);
  };

  const handleEdit = (refaccion) => {
    setEditingRefaccion(refaccion);
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (!confirm("¿Dar de baja esta refacción? Ya no aparecerá en el sistema, pero su historial de uso se mantendrá.")) return;
    try {
      await api.delete(`/refacciones/${id}`);
      loadRefacciones();
    } catch (error) {
      console.error(error);
      alert("Error al dar de baja");
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
            <Package size={32} className="text-emerald-600" />
            Stock de Refacciones
          </h1>
          <p className="text-slate-600 mt-1 font-medium">Gestiona tu almacén de repuestos, componentes y consumibles.</p>
        </div>
        
        <button 
          onClick={handleCreate}
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-bold shadow-lg shadow-emerald-600/20 flex items-center gap-2 transition-all hover:-translate-y-0.5"
        >
          <Plus size={20} />
          Nueva Refacción
        </button>
      </div>

      {/* Filter */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input 
            type="text" 
            placeholder="Buscar por código, nombre o categoría..." 
            className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-slate-900 font-medium"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-xs">
              <tr>
                <th className="px-6 py-4">Código / SKU</th>
                <th className="px-6 py-4">Descripción</th>
                <th className="px-6 py-4">Categoría</th>
                <th className="px-6 py-4 text-center">Stock</th>
                <th className="px-6 py-4 text-right">Costo Unitario</th>
                <th className="px-6 py-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="6" className="text-center py-10 font-medium text-slate-500">Cargando inventario...</td></tr>
              ) : refacciones.length === 0 ? (
                <tr><td colSpan="6" className="text-center py-10 font-medium text-slate-500">No se encontraron refacciones.</td></tr>
              ) : (
                refacciones.map(item => {
                  const bajoStock = item.stock_actual <= item.stock_minimo;
                  
                  return (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 font-mono text-slate-500 font-medium">
                        {item.codigo_interno || '-'}
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-900">
                        {item.nombre}
                      </td>
                      <td className="px-6 py-4">
                        <span className="bg-slate-100 text-slate-700 px-3 py-1 rounded-full text-xs font-bold">
                          {item.categoria || 'Sin Categoría'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col items-center">
                          <span className={`text-lg font-bold ${bajoStock ? 'text-red-600' : 'text-emerald-600'}`}>
                            {item.stock_actual}
                          </span>
                          {bajoStock && (
                            <span className="text-[10px] text-red-500 font-bold flex items-center gap-1 mt-1">
                              <AlertTriangle size={10} /> Bajo Stock (Min: {item.stock_minimo})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-slate-700">
                        ${Number(item.costo_unitario).toFixed(2)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <button 
                            onClick={() => handleEdit(item)}
                            className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                            title="Editar Stock"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button 
                            onClick={() => handleDelete(item.id)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Dar de Baja"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <RefaccionModal 
          isOpen={isModalOpen} 
          onClose={() => setIsModalOpen(false)} 
          refaccion={editingRefaccion} 
          onSaved={loadRefacciones} 
        />
      )}
    </div>
  );
}
