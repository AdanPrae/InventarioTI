import { useState, useEffect, useRef } from "react";
import api from "../../services/api";
import { Upload, ImageIcon as ImageIconLucide, FileText, Trash2 } from "lucide-react";

export default function EvidenciasPanel({ ordenId }) {
  const [evidencias, setEvidencias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    loadEvidencias();
  }, [ordenId]);

  const loadEvidencias = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/maintenance/ordenes/${ordenId}/evidencias`);
      setEvidencias(data || []);
    } catch (error) {
      console.error("Error al cargar evidencias:", error);
    }
    setLoading(false);
  };

  const handleFileChange = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    
    // We can upload one by one or all together. Assuming the endpoint accepts single or multiple 'file'
    // Let's iterate and upload
    try {
      for (let i = 0; i < files.length; i++) {
        const formData = new FormData();
        formData.append("file", files[i]);
        
        await api.post(`/maintenance/ordenes/${ordenId}/evidencias`, formData, {
          headers: { "Content-Type": "multipart/form-data" }
        });
      }
      
      // Clear input
      if (fileInputRef.current) fileInputRef.current.value = "";
      
      // Reload
      loadEvidencias();
    } catch (error) {
      console.error("Error uploading file:", error);
      alert("Error al subir evidencia");
    }
    setUploading(false);
  };

  const handleDelete = async (id) => {
    if (!confirm("¿Eliminar esta evidencia? El archivo también se borrará.")) return;
    try {
      await api.delete(`/maintenance/evidencias/${id}`);
      loadEvidencias();
    } catch (error) {
      console.error("Error al eliminar:", error);
      alert("Error al eliminar la evidencia");
    }
  };

  const isImage = (filename) => {
    return /\.(jpg|jpeg|png|gif|webp)$/i.test(filename);
  };

  // We assume the backend serves the files statically or returns a full URL.
  // We'll try to build a URL if it's just a path.
  const getFileUrl = (ruta) => {
    if (ruta.startsWith("http")) return ruta;
    // Fallback based on typical setups
    return `${api.defaults.baseURL}/${ruta.replace(/^\//, '')}`;
  };

  if (loading) return <div className="p-10 text-center text-slate-700">Cargando evidencias...</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex flex-col items-center justify-center border-dashed">
        <Upload size={32} className="text-slate-600 mb-3" />
        <h3 className="font-bold text-slate-800 text-lg mb-1">Subir Nueva Evidencia</h3>
        <p className="text-sm text-slate-700 mb-4 text-center max-w-md">
          Sube fotos del equipo antes/después del mantenimiento, o documentos escaneados relevantes al servicio.
        </p>
        
        <input 
          type="file" 
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden text-slate-900 font-medium"
          multiple
          accept="image/*,.pdf,.doc,.docx"
        />
        
        <button 
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold shadow-lg transition-colors disabled:opacity-50 flex items-center gap-2"
        >
          {uploading ? "Subiendo..." : "Seleccionar Archivos"}
        </button>
      </div>

      <div>
        <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
          <ImageIconLucide size={18} className="text-slate-700" />
          Galería de Evidencias ({evidencias.length})
        </h3>
        
        {evidencias.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-10 text-center text-slate-700">
            No hay evidencias adjuntas a esta orden.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {evidencias.map((ev, idx) => (
              <div key={idx} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm group hover:shadow-md transition-shadow">
                {isImage(ev.ruta_archivo) ? (
                  <div className="aspect-square bg-slate-100 relative">
                    <img 
                      src={getFileUrl(ev.ruta_archivo)} 
                      alt="Evidencia" 
                      className="w-full h-full object-cover"
                      onError={(e) => { e.target.src = "https://via.placeholder.com/300?text=Error+de+Imagen" }}
                    />
                  </div>
                ) : (
                  <div className="aspect-square bg-slate-50 flex flex-col items-center justify-center p-4">
                    <FileText size={48} className="text-slate-600 mb-2" />
                    <span className="text-xs text-slate-700 text-center truncate w-full" title={ev.nombre_archivo}>
                      {ev.nombre_archivo || 'Documento'}
                    </span>
                  </div>
                )}
                
                <div className="p-3 bg-white flex justify-between items-center border-t border-slate-100">
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-slate-700 truncate w-24" title={ev.nombre_archivo}>
                      {ev.nombre_archivo || `Evidencia ${idx+1}`}
                    </span>
                    <span className="text-[10px] text-slate-600">
                      {ev.fecha ? new Date(ev.fecha).toLocaleDateString() : 'Reciente'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <a 
                      href={getFileUrl(ev.ruta_archivo)} 
                      target="_blank" 
                      rel="noreferrer"
                      className="text-emerald-600 hover:bg-emerald-50 p-1.5 rounded-lg transition-colors"
                      title="Ver evidencia"
                    >
                      Ver
                    </a>
                    <button 
                      onClick={() => handleDelete(ev.id)}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1.5 rounded-lg transition-colors"
                      title="Eliminar evidencia"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
