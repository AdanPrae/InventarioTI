import React, { useState, useEffect } from 'react';
import { Clock, Search, Wrench, Shield, CheckCircle, Activity, ChevronLeft } from 'lucide-react';
import api from '../../services/api';

const SearchableSelect = ({ options, value, onChange, placeholder }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  
  const selectedOpt = options.find(o => o.value == value);
  const filteredOptions = options.filter(o => o.label.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="relative w-full max-w-md z-20">
      <div 
        className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm bg-white cursor-pointer flex justify-between items-center shadow-sm"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="truncate font-medium text-slate-700">{selectedOpt ? selectedOpt.label : placeholder}</span>
        <ChevronLeft size={18} className={`transform transition-transform text-slate-400 ${isOpen ? '-rotate-90' : '-rotate-180'}`} />
      </div>
      {isOpen && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-slate-300 rounded-lg shadow-xl max-h-60 flex flex-col">
          <div className="p-2 border-b border-slate-200 sticky top-0 bg-white">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
              <input 
                type="text" 
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded outline-none" 
                placeholder="Buscar por serie, modelo, asignado, asset tag..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                onClick={e => e.stopPropagation()}
                autoFocus
              />
            </div>
          </div>
          <div className="overflow-y-auto">
            {filteredOptions.map(o => (
              <div 
                key={o.value} 
                className="px-4 py-2.5 text-sm hover:bg-blue-50 cursor-pointer border-b border-slate-50 last:border-0 text-slate-700"
                onClick={() => { onChange(o.value); setIsOpen(false); setSearch(''); }}
              >
                {o.label}
              </div>
            ))}
            {filteredOptions.length === 0 && <div className="px-4 py-6 text-sm text-center text-slate-500">No hay coincidencias</div>}
          </div>
        </div>
      )}
    </div>
  );
};

const HistorialView = () => {
  const [historialGlobal, setHistorialGlobal] = useState([]);
  const [equipos, setEquipos] = useState([]);
  const [selectedEquipoId, setSelectedEquipoId] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [hRes, eRes] = await Promise.all([
        api.get('/maintenance/historial'),
        api.get('/assets?limit=1000')
      ]);
      setHistorialGlobal(hRes.data);
      const eqs = Array.isArray(eRes.data) ? eRes.data : (eRes.data.data || eRes.data.items || []);
      setEquipos(eqs);
    } catch (err) {
      console.error("Error cargando historial", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getIconForEvent = (tipo) => {
    switch (tipo) {
      case 'mantenimiento_preventivo': return <CheckCircle className="text-blue-500" size={20} />;
      case 'mantenimiento_correctivo': return <Wrench className="text-rose-500" size={20} />;
      case 'garantia_creada': return <Shield className="text-teal-500" size={20} />;
      case 'garantia_usada': return <Shield className="text-indigo-500" size={20} />;
      default: return <Activity className="text-slate-400" size={20} />;
    }
  };

  const filteredHistory = selectedEquipoId 
    ? historialGlobal.filter(h => h.equipo_id == selectedEquipoId)
    : historialGlobal;

  if (loading) return <div className="p-8">Cargando historial...</div>;

  return (
    <div className="p-8 h-full flex flex-col overflow-hidden">
      <div className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Clock className="text-slate-700" /> Historial de Equipos
          </h2>
          <p className="text-slate-700">Línea de tiempo de mantenimientos, reparaciones y garantías aplicadas.</p>
        </div>
        <div className="flex-1 w-full md:flex-none flex justify-end">
          <SearchableSelect
            options={[
              { value: '', label: 'Todos los equipos (Historial Global)' },
              ...equipos.map(eq => ({
                value: eq.id,
                label: `${eq.asset_tag} - ${eq.categoria} ${eq.marca} (Serie: ${eq.serial_number || 'N/A'}) - Asignado a: ${eq.assigned_to || 'N/A'}`
              }))
            ]}
            value={selectedEquipoId}
            onChange={setSelectedEquipoId}
            placeholder="Filtrar por equipo..."
          />
        </div>
      </div>

      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 overflow-y-auto p-6">
        <div className="relative border-l-2 border-slate-100 ml-4 space-y-8 pb-8">
          {filteredHistory.map(evento => (
            <div key={evento.id} className="relative pl-8">
              <div className="absolute -left-3 top-0 bg-white border-2 border-white rounded-full">
                {getIconForEvent(evento.tipo_evento)}
              </div>
              <div className="bg-slate-50 border border-slate-100 p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h4 className="font-bold text-slate-800 capitalize">
                      {evento.tipo_evento.replace(/_/g, ' ')}
                    </h4>
                    {!selectedEquipoId && (
                      <p className="text-xs font-semibold text-blue-600 mb-1">
                        Equipo: {evento.asset_tag} - {evento.categoria} {evento.marca}
                      </p>
                    )}
                  </div>
                  <span className="text-xs font-bold text-slate-500 bg-white px-2 py-1 rounded border border-slate-200">
                    {new Date(evento.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-slate-700 whitespace-pre-line">{evento.descripcion}</p>
                {evento.orden_id && (
                  <div className="mt-3 pt-3 border-t border-slate-200">
                    <button className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
                      <FileText size={14} /> Ver Orden de Trabajo #{evento.orden_id}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
          
          {filteredHistory.length === 0 && (
            <div className="pl-8 py-10 text-center text-slate-500">
              No se encontraron registros en el historial.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HistorialView;
