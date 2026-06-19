import React, { useState, useEffect } from 'react';
import { Layers, CheckSquare, Plus, Edit2, Trash2, X, FileText } from 'lucide-react';
import api from '../../services/api';

const FamiliasChecklistsView = () => {
  const [familias, setFamilias] = useState([]);
  const [plantillas, setPlantillas] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal Familias
  const [showFamiliaModal, setShowFamiliaModal] = useState(false);
  const [editFamiliaId, setEditFamiliaId] = useState(null);
  const [familiaForm, setFamiliaForm] = useState({ nombre: '', descripcion: '', requiere_mantenimiento: true, frecuencia_default_dias: 180 });

  // Modal Plantillas
  const [showPlantillaModal, setShowPlantillaModal] = useState(false);
  const [editPlantillaId, setEditPlantillaId] = useState(null);
  const [plantillaForm, setPlantillaForm] = useState({ nombre: '', familia_id: '', tipo_servicio: 'preventivo', items_json: [] });
  const [newItemText, setNewItemText] = useState('');

  const fetchData = async () => {
    try {
      const [fRes, pRes] = await Promise.all([
        api.get('/maintenance/familias'),
        api.get('/maintenance/plantillas')
      ]);
      setFamilias(fRes.data);
      setPlantillas(pRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // --- Familias Handlers ---
  const openFamiliaModal = (f = null) => {
    if (f) {
      setEditFamiliaId(f.id);
      setFamiliaForm({ nombre: f.nombre, descripcion: f.descripcion || '', requiere_mantenimiento: f.requiere_mantenimiento, frecuencia_default_dias: f.frecuencia_default_dias });
    } else {
      setEditFamiliaId(null);
      setFamiliaForm({ nombre: '', descripcion: '', requiere_mantenimiento: true, frecuencia_default_dias: 180 });
    }
    setShowFamiliaModal(true);
  };

  const saveFamilia = async (e) => {
    e.preventDefault();
    try {
      if (editFamiliaId) await api.put(`/maintenance/familias/${editFamiliaId}`, familiaForm);
      else await api.post('/maintenance/familias', familiaForm);
      setShowFamiliaModal(false);
      fetchData();
    } catch (err) { console.error(err); alert("Error al guardar"); }
  };

  const deleteFamilia = async (id) => {
    if(!confirm("¿Eliminar familia?")) return;
    try { await api.delete(`/maintenance/familias/${id}`); fetchData(); } 
    catch (err) { console.error(err); }
  };

  // --- Plantillas Handlers ---
  const openPlantillaModal = (p = null) => {
    if (p) {
      setEditPlantillaId(p.id);
      setPlantillaForm({ 
        nombre: p.nombre, 
        familia_id: p.familia_id || '', 
        tipo_servicio: p.tipo_servicio, 
        items_json: p.items_json || [] 
      });
    } else {
      setEditPlantillaId(null);
      setPlantillaForm({ nombre: '', familia_id: '', tipo_servicio: 'preventivo', items_json: [] });
    }
    setNewItemText('');
    setShowPlantillaModal(true);
  };

  const addItemToPlantilla = () => {
    if (!newItemText.trim()) return;
    setPlantillaForm({ ...plantillaForm, items_json: [...plantillaForm.items_json, newItemText.trim()] });
    setNewItemText('');
  };

  const removeItemFromPlantilla = (index) => {
    const newItems = [...plantillaForm.items_json];
    newItems.splice(index, 1);
    setPlantillaForm({ ...plantillaForm, items_json: newItems });
  };

  const savePlantilla = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...plantillaForm, familia_id: parseInt(plantillaForm.familia_id) || null };
      if (editPlantillaId) await api.put(`/maintenance/plantillas/${editPlantillaId}`, payload);
      else await api.post('/maintenance/plantillas', payload);
      setShowPlantillaModal(false);
      fetchData();
    } catch (err) { console.error(err); alert("Error al guardar"); }
  };

  const deletePlantilla = async (id) => {
    if(!confirm("¿Eliminar plantilla?")) return;
    try { await api.delete(`/maintenance/plantillas/${id}`); fetchData(); } 
    catch (err) { console.error(err); }
  };

  if (loading) return <div className="p-8">Cargando módulos...</div>;

  return (
    <div className="p-8 h-full flex flex-col gap-6 overflow-hidden">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Familias y Checklists</h2>
        <p className="text-slate-700">Configura familias de equipos y sus plantillas de revisión para autogenerar checklists en las órdenes de mantenimiento.</p>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-0">
        
        {/* PANEL FAMILIAS */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <Layers className="text-indigo-600" size={20} /> Familias de Equipos
            </h3>
            <button onClick={() => openFamiliaModal()} className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-sm font-bold transition-colors">
              <Plus size={16} /> Nueva Familia
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {familias.map(f => (
              <div key={f.id} className="mb-3 p-4 border border-slate-100 rounded-lg hover:shadow-md transition-shadow bg-white flex justify-between items-start">
                <div>
                  <h4 className="font-bold text-slate-900">{f.nombre}</h4>
                  <p className="text-sm text-slate-500 mb-2">{f.descripcion || 'Sin descripción'}</p>
                  <div className="flex gap-2">
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded font-bold">
                      Frecuencia: {f.frecuencia_default_dias} días
                    </span>
                    {f.requiere_mantenimiento && (
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded font-bold">Req. Mantenimiento</span>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openFamiliaModal(f)} className="text-indigo-600 hover:bg-indigo-50 p-1.5 rounded"><Edit2 size={16} /></button>
                  <button onClick={() => deleteFamilia(f.id)} className="text-red-600 hover:bg-red-50 p-1.5 rounded"><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
            {familias.length === 0 && <p className="text-center text-slate-500 py-8">No hay familias configuradas</p>}
          </div>
        </div>

        {/* PANEL PLANTILLAS */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <CheckSquare className="text-teal-600" size={20} /> Plantillas de Checklist
            </h3>
            <button onClick={() => openPlantillaModal()} className="flex items-center gap-1 bg-teal-600 hover:bg-teal-700 text-white px-3 py-1.5 rounded-lg text-sm font-bold transition-colors">
              <Plus size={16} /> Nueva Plantilla
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {plantillas.map(p => (
              <div key={p.id} className="mb-3 p-4 border border-slate-100 rounded-lg hover:shadow-md transition-shadow bg-white flex justify-between items-start">
                <div>
                  <h4 className="font-bold text-slate-900">{p.nombre}</h4>
                  <p className="text-sm text-slate-500 mb-2">Familia: {p.familia_nombre || 'N/A'}</p>
                  <div className="flex gap-2">
                    <span className="text-xs bg-teal-50 text-teal-700 px-2 py-1 rounded font-bold capitalize">
                      {p.tipo_servicio}
                    </span>
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded font-bold">
                      {p.items_json ? p.items_json.length : 0} items
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openPlantillaModal(p)} className="text-teal-600 hover:bg-teal-50 p-1.5 rounded"><Edit2 size={16} /></button>
                  <button onClick={() => deletePlantilla(p.id)} className="text-red-600 hover:bg-red-50 p-1.5 rounded"><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
            {plantillas.length === 0 && <p className="text-center text-slate-500 py-8">No hay plantillas configuradas</p>}
          </div>
        </div>

      </div>

      {/* MODAL FAMILIA */}
      {showFamiliaModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
            <div className="p-4 border-b border-slate-200 bg-slate-50 rounded-t-xl flex justify-between items-center">
              <h3 className="font-bold text-slate-800">{editFamiliaId ? 'Editar Familia' : 'Nueva Familia'}</h3>
              <button onClick={() => setShowFamiliaModal(false)} className="text-slate-500 hover:bg-slate-200 p-1 rounded"><X size={20} /></button>
            </div>
            <form onSubmit={saveFamilia} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Nombre (Categoría base)</label>
                <input required type="text" className="w-full border border-slate-300 rounded px-3 py-2 text-sm" value={familiaForm.nombre} onChange={e => setFamiliaForm({...familiaForm, nombre: e.target.value})} placeholder="Ej. LAPTOP, DESKTOP..." />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Descripción</label>
                <textarea className="w-full border border-slate-300 rounded px-3 py-2 text-sm" value={familiaForm.descripcion} onChange={e => setFamiliaForm({...familiaForm, descripcion: e.target.value})}></textarea>
              </div>
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-bold text-slate-700 mb-1">Frecuencia (Días)</label>
                  <input required type="number" className="w-full border border-slate-300 rounded px-3 py-2 text-sm" value={familiaForm.frecuencia_default_dias} onChange={e => setFamiliaForm({...familiaForm, frecuencia_default_dias: e.target.value})} />
                </div>
                <div className="flex-1 flex items-center pt-6">
                  <label className="flex items-center gap-2 cursor-pointer text-sm font-bold text-slate-700">
                    <input type="checkbox" checked={familiaForm.requiere_mantenimiento} onChange={e => setFamiliaForm({...familiaForm, requiere_mantenimiento: e.target.checked})} />
                    Aplica Mantenimiento
                  </label>
                </div>
              </div>
              <div className="pt-4 flex justify-end gap-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowFamiliaModal(false)} className="px-4 py-2 font-bold text-slate-600">Cancelar</button>
                <button type="submit" className="px-4 py-2 font-bold bg-indigo-600 text-white rounded">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PLANTILLA */}
      {showPlantillaModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg">
            <div className="p-4 border-b border-slate-200 bg-slate-50 rounded-t-xl flex justify-between items-center">
              <h3 className="font-bold text-slate-800">{editPlantillaId ? 'Editar Plantilla' : 'Nueva Plantilla'}</h3>
              <button onClick={() => setShowPlantillaModal(false)} className="text-slate-500 hover:bg-slate-200 p-1 rounded"><X size={20} /></button>
            </div>
            <div className="p-4 flex flex-col gap-4" style={{ maxHeight: 'calc(100vh - 100px)' }}>
              <div className="grid grid-cols-2 gap-4 flex-shrink-0">
                <div className="col-span-2">
                  <label className="block text-sm font-bold text-slate-700 mb-1">Nombre de Plantilla</label>
                  <input required type="text" className="w-full border border-slate-300 rounded px-3 py-2 text-sm" value={plantillaForm.nombre} onChange={e => setPlantillaForm({...plantillaForm, nombre: e.target.value})} placeholder="Ej. Revisión Estándar Laptop..." />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Familia</label>
                  <select required className="w-full border border-slate-300 rounded px-3 py-2 text-sm" value={plantillaForm.familia_id} onChange={e => setPlantillaForm({...plantillaForm, familia_id: e.target.value})}>
                    <option value="">Seleccione familia...</option>
                    {familias.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Tipo de Servicio</label>
                  <select className="w-full border border-slate-300 rounded px-3 py-2 text-sm" value={plantillaForm.tipo_servicio} onChange={e => setPlantillaForm({...plantillaForm, tipo_servicio: e.target.value})}>
                    <option value="preventivo">Preventivo</option>
                    <option value="correctivo">Correctivo</option>
                    <option value="garantia">Garantía</option>
                  </select>
                </div>
              </div>
              
              <div className="flex-1 flex flex-col border border-slate-200 rounded-lg overflow-hidden min-h-0">
                <div className="bg-slate-50 p-2 border-b border-slate-200 flex gap-2">
                  <input 
                    type="text" 
                    className="flex-1 border border-slate-300 rounded px-3 py-1.5 text-sm" 
                    placeholder="Nuevo ítem de revisión..." 
                    value={newItemText}
                    onChange={e => setNewItemText(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addItemToPlantilla(); } }}
                  />
                  <button onClick={addItemToPlantilla} className="bg-teal-600 hover:bg-teal-700 text-white px-3 py-1.5 rounded text-sm font-bold"><Plus size={16} /></button>
                </div>
                <div className="flex-1 overflow-y-auto p-2 bg-slate-50/50">
                  {plantillaForm.items_json.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center bg-white border border-slate-200 p-2 mb-2 rounded shadow-sm text-sm">
                      <span className="flex items-center gap-2 text-slate-700"><FileText size={14} className="text-slate-400"/> {item}</span>
                      <button onClick={() => removeItemFromPlantilla(idx)} className="text-red-500 hover:bg-red-50 p-1 rounded"><Trash2 size={14} /></button>
                    </div>
                  ))}
                  {plantillaForm.items_json.length === 0 && <p className="text-center text-slate-400 text-sm py-4">Agregue ítems a la plantilla</p>}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 flex-shrink-0">
                <button type="button" onClick={() => setShowPlantillaModal(false)} className="px-4 py-2 font-bold text-slate-600">Cancelar</button>
                <button onClick={savePlantilla} className="px-4 py-2 font-bold bg-teal-600 text-white rounded">Guardar Plantilla</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FamiliasChecklistsView;
