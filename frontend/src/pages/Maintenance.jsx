import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import { 
  BarChart2, Wrench, Calendar, Columns, 
  ShieldCheck, FolderTree, History, Plus
} from "lucide-react";
import OrdenesList from "../components/maintenance/OrdenesList";
import OrdenModal from "../components/maintenance/OrdenModal";
import MaintenanceDashboard from "../components/maintenance/MaintenanceDashboard";
import KanbanBoard from "../components/maintenance/KanbanBoard";
import CalendarioMantenimiento from "../components/maintenance/CalendarioMantenimiento";
import GarantiasView from "../components/maintenance/GarantiasView";
import FamiliasChecklistsView from "../components/maintenance/FamiliasChecklistsView";
import HistorialView from "../components/maintenance/HistorialView";

export default function Maintenance() {
  const [activeView, setActiveView] = useState("ordenes");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOrdenId, setEditingOrdenId] = useState(null);

  const VIEWS = [
    { id: "dashboard", label: "Dashboard", icon: BarChart2 },
    { id: "ordenes", label: "Órdenes", icon: Wrench },
    { id: "calendario", label: "Calendario", icon: Calendar },
    { id: "kanban", label: "Kanban", icon: Columns },
    { id: "garantias", label: "Garantías", icon: ShieldCheck },
    { id: "familias", label: "Familias & Checklists", icon: FolderTree },
    { id: "historial", label: "Historial", icon: History },
  ];

  const handleOpenModal = (id = null) => {
    setEditingOrdenId(id);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setEditingOrdenId(null);
    setIsModalOpen(false);
  };

  return (
    <div className="flex h-screen bg-slate-900 overflow-hidden text-slate-100">
      <Sidebar />
      
      {/* Internal Module Sidebar */}
      <div className="w-64 bg-slate-800 border-r border-slate-700 flex flex-col">
        <div className="p-6 border-b border-slate-700">
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Wrench className="text-emerald-400" /> Mantenimiento
          </h1>
          <p className="text-xs text-slate-400 mt-1">Servicio Técnico y Garantías</p>
        </div>
        
        <div className="flex-1 p-4 space-y-1 overflow-y-auto">
          {VIEWS.map(v => (
            <button
              key={v.id}
              onClick={() => setActiveView(v.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                activeView === v.id 
                ? "bg-emerald-600 text-white shadow-lg shadow-emerald-900/50" 
                : "text-slate-400 hover:bg-slate-700 hover:text-slate-200"
              }`}
            >
              <v.icon size={18} />
              {v.label}
            </button>
          ))}
        </div>
        
        <div className="p-4 border-t border-slate-700">
          <button onClick={() => handleOpenModal()}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-900 rounded-xl text-sm font-bold shadow-lg transition-all">
            <Plus size={18} /> Nueva Orden
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto bg-slate-50 text-slate-900">
        {activeView === "ordenes" && <OrdenesList onEdit={handleOpenModal} />}
        {activeView === "dashboard" && <MaintenanceDashboard />}
        {activeView === "calendario" && <CalendarioMantenimiento onEdit={handleOpenModal} />}
        {activeView === "kanban" && <KanbanBoard onEdit={handleOpenModal} />}
        {activeView === "garantias" && <GarantiasView />}
        {activeView === "familias" && <FamiliasChecklistsView />}
        {activeView === "historial" && <HistorialView />}
      </main>

      {/* Modals */}
      {isModalOpen && (
        <OrdenModal 
          ordenId={editingOrdenId} 
          onClose={handleCloseModal} 
          onSaved={() => setActiveView("ordenes")} 
        />
      )}
    </div>
  );
}
