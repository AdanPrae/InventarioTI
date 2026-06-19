import React, { useState, useEffect } from 'react';
import { Calendar, Wrench, ShieldAlert } from 'lucide-react';
import api from '../../services/api';

const KANBAN_COLUMNS = [
  { id: 'abierta', title: 'Abiertas', color: 'border-blue-500 bg-blue-50', headerColor: 'text-blue-700' },
  { id: 'en_diagnostico', title: 'En Diagnóstico', color: 'border-purple-500 bg-purple-50', headerColor: 'text-purple-700' },
  { id: 'en_proceso', title: 'En Proceso', color: 'border-amber-500 bg-amber-50', headerColor: 'text-amber-700' },
  { id: 'en_espera_refaccion', title: 'Espera Refacción', color: 'border-orange-500 bg-orange-50', headerColor: 'text-orange-700' },
  { id: 'cerrada', title: 'Cerradas', color: 'border-emerald-500 bg-emerald-50', headerColor: 'text-emerald-700' }
];

export default function KanbanBoard({ onEdit }) {
  const [ordenes, setOrdenes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draggedItemId, setDraggedItemId] = useState(null);

  const loadOrdenes = async () => {
    try {
      const { data } = await api.get('/maintenance/ordenes');
      setOrdenes(data.filter(o => o.estado !== 'cancelada')); // Excluir canceladas del tablero activo
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadOrdenes();
  }, []);

  const handleDragStart = (e, id) => {
    setDraggedItemId(id);
    e.dataTransfer.effectAllowed = "move";
    // Required for Firefox
    e.dataTransfer.setData("text/plain", id);
    // Add small delay to allow drag image to form before hiding original
    setTimeout(() => {
      e.target.style.opacity = '0.4';
    }, 0);
  };

  const handleDragEnd = (e) => {
    e.target.style.opacity = '1';
    setDraggedItemId(null);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = async (e, colId) => {
    e.preventDefault();
    if (!draggedItemId) return;
    
    // Find the item
    const item = ordenes.find(o => o.id === draggedItemId);
    if (item && item.estado !== colId) {
      // Optimistic update
      setOrdenes(prev => prev.map(o => o.id === draggedItemId ? { ...o, estado: colId } : o));
      
      try {
        await api.put(`/maintenance/ordenes/${draggedItemId}/estado`, { estado: colId });
      } catch (err) {
        console.error("Error al actualizar estado:", err);
        alert("Hubo un error al actualizar el estado");
        loadOrdenes(); // Revert on failure
      }
    }
    setDraggedItemId(null);
  };

  const getTypeBadge = (type) => {
    if (type === 'preventivo') return "bg-indigo-100 text-indigo-700";
    if (type === 'correctivo') return "bg-rose-100 text-rose-700";
    if (type === 'garantia') return "bg-teal-100 text-teal-700";
    return "bg-slate-100 text-slate-700";
  };

  if (loading) return <div className="p-8 text-slate-500">Cargando tablero...</div>;

  return (
    <div className="p-8 h-full flex flex-col">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-slate-900">Tablero Kanban</h2>
        <p className="text-slate-700">Arrastra las órdenes para actualizar su estado rápidamente.</p>
      </div>

      <div className="flex-1 flex gap-6 overflow-x-auto pb-4">
        {KANBAN_COLUMNS.map(col => {
          const items = ordenes.filter(o => o.estado === col.id);
          
          return (
            <div 
              key={col.id} 
              className={`flex-shrink-0 w-80 rounded-xl border-t-4 shadow-sm flex flex-col ${col.color}`}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, col.id)}
            >
              <div className="p-4 border-b border-slate-200/50 bg-white/50 rounded-t-lg flex justify-between items-center">
                <h3 className={`font-bold ${col.headerColor}`}>{col.title}</h3>
                <span className="bg-white px-2 py-0.5 rounded-full text-xs font-bold shadow-sm border border-slate-200 text-slate-600">
                  {items.length}
                </span>
              </div>
              
              <div className="flex-1 p-3 space-y-3 overflow-y-auto">
                {items.map(o => (
                  <div
                    key={o.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, o.id)}
                    onDragEnd={handleDragEnd}
                    onClick={() => onEdit(o.id)}
                    className="bg-white p-4 rounded-lg shadow-sm border border-slate-200 cursor-grab hover:shadow-md transition-shadow active:cursor-grabbing group"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="font-bold text-slate-800 text-sm">{o.folio}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${getTypeBadge(o.tipo_servicio)}`}>
                        {o.tipo_servicio}
                      </span>
                    </div>
                    
                    <div className="text-sm font-medium text-slate-700 mb-1">
                      {o.asset_tag}
                    </div>
                    <div className="text-xs text-slate-500 mb-3 truncate">
                      {o.categoria} {o.marca}
                    </div>
                    
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <div className="flex items-center gap-1">
                        <Calendar size={12} />
                        {new Date(o.fecha_ingreso).toLocaleDateString()}
                      </div>
                      <div className="font-medium truncate max-w-[120px]" title={o.analista_asignado || 'Sin asignar'}>
                        {o.analista_asignado ? o.analista_asignado.split(' ')[0] : 'Sin asignar'}
                      </div>
                    </div>
                  </div>
                ))}
                
                {items.length === 0 && (
                  <div className="h-24 flex items-center justify-center border-2 border-dashed border-slate-300 rounded-lg text-sm text-slate-400">
                    Soltar aquí
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
