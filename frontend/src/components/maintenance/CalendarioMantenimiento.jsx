import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Wrench, AlertTriangle, Calendar, Trash2, Search } from 'lucide-react';
import api from '../../services/api';

const SearchableSelect = ({ options, value, onChange, placeholder }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  
  const selectedOpt = options.find(o => o.value == value);
  const filteredOptions = options.filter(o => o.label.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="relative">
      <div 
        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white cursor-pointer flex justify-between items-center"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="truncate">{selectedOpt ? selectedOpt.label : placeholder}</span>
        <ChevronLeft size={16} className={`transform transition-transform ${isOpen ? '-rotate-90' : '-rotate-180'}`} />
      </div>
      {isOpen && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-60 flex flex-col">
          <div className="p-2 border-b border-slate-200 sticky top-0 bg-white">
            <div className="relative">
              <Search size={14} className="absolute left-2 top-2.5 text-slate-400" />
              <input 
                type="text" 
                className="w-full pl-8 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded outline-none" 
                placeholder="Buscar por serie, modelo, asignado..."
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
                className="px-3 py-2 text-sm hover:bg-blue-50 cursor-pointer border-b border-slate-50 last:border-0"
                onClick={() => { onChange(o.value); setIsOpen(false); setSearch(''); }}
              >
                {o.label}
              </div>
            ))}
            {filteredOptions.length === 0 && <div className="px-3 py-4 text-sm text-center text-slate-500">No hay coincidencias</div>}
          </div>
        </div>
      )}
    </div>
  );
};

const CalendarioMantenimiento = ({ onEdit }) => {
  const [ordenes, setOrdenes] = useState([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [loading, setLoading] = useState(true);
  
  // Modals state
  const [showProgramar, setShowProgramar] = useState(false);
  const [equipos, setEquipos] = useState([]);
  const [progForm, setProgForm] = useState({ equipo_id: '', fecha_inicio: '', notas: '', tipo_servicio: 'preventivo' });
  
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showReprogramar, setShowReprogramar] = useState(false);
  const [reprogForm, setReprogForm] = useState({ fecha_programada: '', motivo: '' });

  const fetchOrdenes = async () => {
    try {
      const { data } = await api.get('/maintenance/ordenes');
      setOrdenes(data);
    } catch (err) {
      console.error("Error al cargar órdenes:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchEquipos = async () => {
    try {
      const { data } = await api.get('/assets?limit=1000');
      setEquipos(Array.isArray(data) ? data : (data.data || data.items || []));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchOrdenes();
    fetchEquipos();
  }, []);

  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const days = new Date(year, month + 1, 0).getDate();
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
    return { days, firstDayIndex };
  };

  const { days, firstDayIndex } = getDaysInMonth(currentDate);

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const getOrdersForDate = (day) => {
    const targetDateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return ordenes.filter(o => {
      if (o.estado === 'programada') return o.fecha_programada === targetDateStr;
      return o.fecha_programada === targetDateStr || o.fecha_ingreso?.startsWith(targetDateStr);
    });
  };

  const getTypeStyle = (type) => {
    if (type === 'preventivo') return "bg-indigo-100 text-indigo-800 border-indigo-200";
    if (type === 'correctivo') return "bg-rose-100 text-rose-800 border-rose-200";
    if (type === 'garantia') return "bg-teal-100 text-teal-800 border-teal-200";
    return "bg-slate-100 text-slate-800 border-slate-200";
  };

  const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

  const handleProgramar = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/maintenance/programar', progForm);
      alert(`Se generaron ${res.data.generadas} órdenes para los próximos 2 años (cada ${res.data.frecuencia_meses} meses).`);
      setShowProgramar(false);
      fetchOrdenes();
    } catch (err) {
      console.error(err);
      alert("Error al programar mantenimiento");
    }
  };

  const handleReprogramar = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/maintenance/ordenes/${selectedOrder.id}/reprogramar`, reprogForm);
      setShowReprogramar(false);
      setSelectedOrder(null);
      fetchOrdenes();
    } catch (err) {
      console.error(err);
      alert("Error al reprogramar");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("¿Eliminar esta programación? Si es una serie automática, se eliminarán todas las órdenes futuras asociadas.")) return;
    try {
      await api.delete(`/maintenance/ordenes/${id}`);
      setSelectedOrder(null);
      fetchOrdenes();
    } catch (err) {
      console.error(err);
      alert("Error al eliminar");
    }
  };

  const handleOrderClick = (o) => {
    if (o.estado === 'programada') {
      setSelectedOrder(o);
    } else {
      onEdit(o.id);
    }
  };

  if (loading) return <div className="p-8 text-slate-500">Cargando calendario...</div>;

  return (
    <div className="p-8 h-full flex flex-col">
      <div className="mb-6 flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Calendario de Mantenimiento</h2>
          <p className="text-slate-700">Visualiza y programa mantenimientos. Haz clic en las etiquetas para gestionar.</p>
        </div>
        <div className="flex gap-4">
          <div className="flex items-center gap-4 bg-white px-4 py-2 rounded-lg shadow-sm border border-slate-200">
            <button onClick={prevMonth} className="p-1 hover:bg-slate-100 rounded text-slate-600 transition-colors">
              <ChevronLeft size={20} />
            </button>
            <span className="font-bold text-slate-800 min-w-[120px] text-center">
              {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
            </span>
            <button onClick={nextMonth} className="p-1 hover:bg-slate-100 rounded text-slate-600 transition-colors">
              <ChevronRight size={20} />
            </button>
          </div>
          <button onClick={() => setShowProgramar(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-bold shadow-sm transition-colors">
            Programar Mantenimiento
          </button>
        </div>
      </div>

      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
        {/* Days Header */}
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
          {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(day => (
            <div key={day} className="py-3 text-center text-sm font-bold text-slate-600">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="flex-1 grid grid-cols-7 grid-rows-5 lg:grid-rows-6">
          {/* Empty prefix cells */}
          {Array.from({ length: firstDayIndex }).map((_, i) => (
            <div key={`empty-${i}`} className="border-b border-r border-slate-100 bg-slate-50/50 p-2"></div>
          ))}
          
          {/* Days */}
          {Array.from({ length: days }).map((_, i) => {
            const day = i + 1;
            const isToday = 
              new Date().getDate() === day && 
              new Date().getMonth() === currentDate.getMonth() && 
              new Date().getFullYear() === currentDate.getFullYear();
              
            const dayOrders = getOrdersForDate(day);

            return (
              <div key={day} className={`border-b border-r border-slate-100 p-2 overflow-y-auto ${isToday ? 'bg-blue-50/30' : 'bg-white'}`}>
                <div className="flex justify-between items-start mb-1">
                  <span className={`text-sm font-semibold w-7 h-7 flex items-center justify-center rounded-full ${isToday ? 'bg-blue-600 text-white' : 'text-slate-700'}`}>
                    {day}
                  </span>
                  {dayOrders.length > 0 && (
                    <span className="text-[10px] font-bold text-slate-400">{dayOrders.length} ord</span>
                  )}
                </div>
                
                <div className="space-y-1">
                  {dayOrders.map(o => (
                    <div 
                      key={o.id} 
                      onClick={() => handleOrderClick(o)}
                      className={`text-xs p-1.5 rounded border cursor-pointer hover:shadow-md transition-shadow truncate ${getTypeStyle(o.tipo_servicio)}`}
                      title={`${o.folio} - ${o.asset_tag}\n${o.tipo_servicio} - ${o.estado.toUpperCase()}`}
                    >
                      <div className="font-bold flex items-center gap-1">
                        {o.prioridad === 'alta' && <AlertTriangle size={10} className="text-red-500" />}
                        {o.estado === 'programada' && <Calendar size={10} className="text-slate-500" />}
                        {o.folio}
                      </div>
                      <div className="truncate opacity-80">{o.asset_tag}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Empty suffix cells (to fill grid) */}
          {Array.from({ length: (42 - (firstDayIndex + days)) % 7 }).map((_, i) => (
            <div key={`suffix-${i}`} className="border-b border-r border-slate-100 bg-slate-50/50 p-2"></div>
          ))}
        </div>
      </div>

      {/* MODAL PROGRAMAR */}
      {showProgramar && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="p-6 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
              <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="text-blue-600" /> Programar Mantenimiento
              </h3>
            </div>
            <div className="p-6">
              <p className="text-sm text-slate-600 mb-4">
                Selecciona un equipo y la fecha de inicio. El sistema programará automáticamente mantenimientos recurrentes para los próximos 2 años basándose en la categoría del equipo.
              </p>
              <form id="prog-form" onSubmit={handleProgramar} className="space-y-4">
                <div className="z-20 relative">
                  <label className="block text-sm font-bold text-slate-700 mb-1">Equipo</label>
                  <SearchableSelect
                    options={equipos.map(eq => ({
                      value: eq.id,
                      label: `${eq.asset_tag} - ${eq.categoria} ${eq.marca} ${eq.modelo || ''} (Serie: ${eq.serial_number || 'N/A'}) - Asignado a: ${eq.assigned_to || 'N/A'}`
                    }))}
                    value={progForm.equipo_id}
                    onChange={val => setProgForm({...progForm, equipo_id: val})}
                    placeholder="Seleccione un equipo..."
                  />
                  {!progForm.equipo_id && <p className="text-xs text-red-500 mt-1">Debe seleccionar un equipo</p>}
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Fecha Inicial</label>
                  <input 
                    type="date" required 
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    value={progForm.fecha_inicio}
                    onChange={e => setProgForm({...progForm, fecha_inicio: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Notas Iniciales (opcional)</label>
                  <textarea 
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm h-20"
                    value={progForm.notas}
                    onChange={e => setProgForm({...progForm, notas: e.target.value})}
                  ></textarea>
                </div>
              </form>
            </div>
            <div className="p-6 border-t border-slate-200 bg-slate-50 flex justify-end gap-3">
              <button onClick={() => setShowProgramar(false)} className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-200 rounded-lg">Cancelar</button>
              <button type="submit" form="prog-form" className="px-4 py-2 font-bold bg-blue-600 text-white hover:bg-blue-700 rounded-lg">Programar (2 Años)</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETALLE / REPROGRAMAR */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-200 bg-slate-50">
              <h3 className="text-xl font-bold text-slate-800">Orden Programada: {selectedOrder.folio}</h3>
              <p className="text-sm text-slate-600">{selectedOrder.asset_tag} - {selectedOrder.categoria}</p>
            </div>
            
            <div className="p-6 space-y-4">
              {!showReprogramar ? (
                <>
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase">Fecha Programada</p>
                    <p className="font-medium text-slate-900">{selectedOrder.fecha_programada}</p>
                  </div>
                  {selectedOrder.notas && (
                    <div>
                      <p className="text-xs font-bold text-slate-500 uppercase">Notas / Historial</p>
                      <div className="text-sm bg-slate-50 p-3 rounded border text-slate-700 whitespace-pre-line max-h-32 overflow-y-auto">
                        {selectedOrder.notas}
                      </div>
                    </div>
                  )}
                  
                  <div className="flex flex-col gap-2 pt-4">
                    <button onClick={() => { setSelectedOrder(null); onEdit(selectedOrder.id); }} className="w-full bg-blue-100 hover:bg-blue-200 text-blue-800 font-bold py-2 rounded-lg transition-colors flex justify-center items-center gap-2">
                      <Wrench size={18} /> Abrir y Atender Orden
                    </button>
                    <button onClick={() => setShowReprogramar(true)} className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2 rounded-lg transition-colors">
                      Reprogramar Fecha
                    </button>
                    <button onClick={() => handleDelete(selectedOrder.id)} className="w-full border border-red-200 hover:bg-red-50 text-red-600 font-bold py-2 rounded-lg transition-colors flex justify-center items-center gap-2">
                      <Trash2 size={18} /> Eliminar Programación
                    </button>
                  </div>
                </>
              ) : (
                <form id="reprog-form" onSubmit={handleReprogramar} className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Nueva Fecha</label>
                    <input 
                      type="date" required 
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                      value={reprogForm.fecha_programada}
                      onChange={e => setReprogForm({...reprogForm, fecha_programada: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Motivo de Reprogramación</label>
                    <textarea 
                      required
                      placeholder="Ej. El usuario no está en oficina..."
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm h-24"
                      value={reprogForm.motivo}
                      onChange={e => setReprogForm({...reprogForm, motivo: e.target.value})}
                    ></textarea>
                  </div>
                  <div className="flex gap-2 justify-end pt-2">
                    <button type="button" onClick={() => setShowReprogramar(false)} className="px-4 py-2 rounded font-bold text-slate-600 hover:bg-slate-100">Cancelar</button>
                    <button type="submit" className="px-4 py-2 rounded font-bold bg-blue-600 text-white hover:bg-blue-700">Guardar</button>
                  </div>
                </form>
              )}
            </div>
            
            {!showReprogramar && (
              <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
                <button onClick={() => setSelectedOrder(null)} className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-200 rounded-lg">Cerrar</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CalendarioMantenimiento;
