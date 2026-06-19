import React, { useState, useEffect } from 'react';
import { Shield, Plus, Edit2, Trash2, Calendar, FileText, Search, ChevronLeft } from 'lucide-react';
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
                placeholder="Buscar..."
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

const GarantiasView = () => {
  const [garantias, setGarantias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  // Equipos for select
  const [equipos, setEquipos] = useState([]);

  const [formData, setFormData] = useState({
    equipo_id: '',
    proveedor: '',
    tipo_garantia: 'fabricante',
    fecha_inicio: '',
    fecha_fin: '',
    numero_poliza: '',
    cobertura: '',
    contacto: '',
    notas: ''
  });

  const fetchGarantias = async () => {
    try {
      const { data } = await api.get('/maintenance/garantias');
      setGarantias(data);
    } catch (err) {
      console.error(err);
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
    fetchGarantias();
    fetchEquipos();
  }, []);

  const openModal = (g = null) => {
    if (g) {
      setEditingId(g.id);
      setFormData({
        equipo_id: g.equipo_id || '',
        proveedor: g.proveedor || '',
        tipo_garantia: g.tipo_garantia || 'fabricante',
        fecha_inicio: g.fecha_inicio || '',
        fecha_fin: g.fecha_fin || '',
        numero_poliza: g.numero_poliza || '',
        cobertura: g.cobertura || '',
        contacto: g.contacto || '',
        notas: g.notas || ''
      });
    } else {
      setEditingId(null);
      setFormData({
        equipo_id: '',
        proveedor: '',
        tipo_garantia: 'fabricante',
        fecha_inicio: '',
        fecha_fin: '',
        numero_poliza: '',
        cobertura: '',
        contacto: '',
        notas: ''
      });
    }
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        equipo_id: parseInt(formData.equipo_id) || null
      };

      if (editingId) {
        await api.put(`/maintenance/garantias/${editingId}`, payload);
      } else {
        await api.post('/maintenance/garantias', payload);
      }
      setShowModal(false);
      fetchGarantias();
    } catch (err) {
      console.error(err);
      alert("Error al guardar garantía");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("¿Eliminar esta garantía?")) return;
    try {
      await api.delete(`/maintenance/garantias/${id}`);
      fetchGarantias();
    } catch (err) {
      console.error(err);
    }
  };

  const checkVigencia = (fecha_fin) => {
    if (!fecha_fin) return "Desconocido";
    const hoy = new Date();
    const fin = new Date(fecha_fin);
    if (fin < hoy) return "Vencida";
    const diff = fin - hoy;
    const dias = Math.ceil(diff / (1000 * 60 * 60 * 24));
    if (dias <= 30) return `Vence pronto (${dias} días)`;
    return "Vigente";
  };

  const getVigenciaColor = (estado) => {
    if (estado === "Vencida") return "bg-red-100 text-red-700";
    if (estado.startsWith("Vence")) return "bg-orange-100 text-orange-700";
    return "bg-green-100 text-green-700";
  };

  return (
    <div className="p-8 h-full flex flex-col">
      <div className="mb-6 flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Control de Garantías</h2>
          <p className="text-slate-700">Administra las pólizas y coberturas de los equipos</p>
        </div>
        <button onClick={() => openModal()} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-bold shadow transition-colors">
          <Plus size={18} /> Nueva Garantía
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-sm">
                <th className="p-4 font-bold">Equipo</th>
                <th className="p-4 font-bold">Proveedor</th>
                <th className="p-4 font-bold">Póliza / Tipo</th>
                <th className="p-4 font-bold">Vigencia</th>
                <th className="p-4 font-bold text-center">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="5" className="p-8 text-center text-slate-500">Cargando...</td></tr>
              ) : garantias.length === 0 ? (
                <tr><td colSpan="5" className="p-8 text-center text-slate-500">No hay garantías registradas.</td></tr>
              ) : (
                garantias.map(g => {
                  const estadoVigencia = checkVigencia(g.fecha_fin);
                  return (
                    <tr key={g.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-4">
                        <div className="font-bold text-slate-900">{g.asset_tag || `ID: ${g.equipo_id}`}</div>
                        <div className="text-xs text-slate-500">{g.categoria} {g.marca}</div>
                      </td>
                      <td className="p-4 text-sm text-slate-700">{g.proveedor || '-'}</td>
                      <td className="p-4">
                        <div className="text-sm font-bold text-slate-700">{g.numero_poliza || 'S/N'}</div>
                        <div className="text-xs text-slate-500 capitalize">{g.tipo_garantia}</div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-1 rounded-full text-xs font-bold ${getVigenciaColor(estadoVigencia)}`}>
                            {estadoVigencia}
                          </span>
                          <span className="text-xs text-slate-500">hasta {g.fecha_fin || '?'}</span>
                        </div>
                      </td>
                      <td className="p-4 text-center space-x-2">
                        <button onClick={() => openModal(g)} className="text-blue-600 hover:bg-blue-50 p-2 rounded transition-colors">
                          <Edit2 size={16} />
                        </button>
                        <button onClick={() => handleDelete(g.id)} className="text-red-600 hover:bg-red-50 p-2 rounded transition-colors">
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-slate-200 flex justify-between items-center bg-slate-50 rounded-t-xl">
              <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Shield className="text-blue-600" /> {editingId ? 'Editar Garantía' : 'Nueva Garantía'}
              </h3>
            </div>
            
            <div className="p-6 overflow-y-auto">
              <form id="garantia-form" onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2 z-20 relative">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Equipo</label>
                    <SearchableSelect
                      options={equipos.map(eq => ({
                        value: eq.id,
                        label: `${eq.asset_tag} - ${eq.categoria} ${eq.marca} ${eq.modelo || ''} (Serie: ${eq.serial_number || 'N/A'}) - Asignado a: ${eq.assigned_to || 'N/A'}`
                      }))}
                      value={formData.equipo_id}
                      onChange={val => setFormData({...formData, equipo_id: val})}
                      placeholder="Seleccione un equipo..."
                    />
                    {!formData.equipo_id && <p className="text-xs text-red-500 mt-1">Debe seleccionar un equipo</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Proveedor / Aseguradora</label>
                    <input
                      type="text"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                      value={formData.proveedor}
                      onChange={e => setFormData({...formData, proveedor: e.target.value})}
                      placeholder="Ej. Dell, HP, Aseguradora..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Tipo de Garantía</label>
                    <select
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                      value={formData.tipo_garantia}
                      onChange={e => setFormData({...formData, tipo_garantia: e.target.value})}
                    >
                      <option value="fabricante">Fabricante</option>
                      <option value="extendida">Extendida</option>
                      <option value="vendedor">Vendedor</option>
                      <option value="seguro">Seguro Daños</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Fecha de Inicio</label>
                    <input
                      type="date"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                      value={formData.fecha_inicio}
                      onChange={e => setFormData({...formData, fecha_inicio: e.target.value})}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Fecha de Término</label>
                    <input
                      type="date"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                      value={formData.fecha_fin}
                      onChange={e => setFormData({...formData, fecha_fin: e.target.value})}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Número de Póliza / Factura</label>
                    <input
                      type="text"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                      value={formData.numero_poliza}
                      onChange={e => setFormData({...formData, numero_poliza: e.target.value})}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Contacto de Soporte</label>
                    <input
                      type="text"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                      value={formData.contacto}
                      onChange={e => setFormData({...formData, contacto: e.target.value})}
                      placeholder="Teléfono o Email"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Cobertura (Detalles)</label>
                    <textarea
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm h-20 resize-none"
                      value={formData.cobertura}
                      onChange={e => setFormData({...formData, cobertura: e.target.value})}
                      placeholder="Qué cubre y qué no cubre..."
                    ></textarea>
                  </div>
                  
                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Notas Adicionales</label>
                    <textarea
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm h-16 resize-none"
                      value={formData.notas}
                      onChange={e => setFormData({...formData, notas: e.target.value})}
                    ></textarea>
                  </div>
                </div>
              </form>
            </div>
            
            <div className="p-6 border-t border-slate-200 bg-slate-50 rounded-b-xl flex justify-end gap-3">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 rounded-lg font-bold text-slate-600 hover:bg-slate-200 transition-colors">
                Cancelar
              </button>
              <button type="submit" form="garantia-form" className="px-4 py-2 rounded-lg font-bold bg-blue-600 text-white hover:bg-blue-700 transition-colors">
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GarantiasView;
