import { useEffect, useState } from "react";
import api from "../services/api";

export default function Budget() {
  const [budgets, setBudgets] = useState([]);
  const [summary, setSummary] = useState(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  
  const currentYear = new Date().getFullYear();
  const yearsList = Array.from({length: 10}, (_, i) => currentYear - 2 + i);
  
  // Upload State
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const loadBudgets = async () => {
    setLoading(true);
    try {
      const [resBudgets, resSummary] = await Promise.all([
        api.get(`/budget?year=${year}`),
        api.get(`/budget/summary?year=${year}`)
      ]);
      setBudgets(resBudgets.data || []);
      setSummary(resSummary.data || null);
    } catch (err) {
      console.error("Error loading budgets", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBudgets();
  }, [year]);

  const handleUpload = async () => {
    if (!uploadFile) return alert("Selecciona un archivo Excel");
    const formData = new FormData();
    formData.append("year", year);
    formData.append("file", uploadFile);
    
    setUploading(true);
    try {
      const res = await api.post("/budget/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      alert(res.data.message);
      setUploadFile(null);
      loadBudgets();
    } catch (err) {
      alert(err.response?.data?.detail || "Error subiendo el presupuesto");
    } finally {
      setUploading(false);
    }
  };

  const formatMXN = (val) => {
    return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(val || 0);
  };

  return (
    <div className="p-8 min-h-screen bg-slate-50">
      <div className="flex justify-between items-center mb-8 border-b pb-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-800">Control Presupuestal</h2>
          <p className="text-sm text-slate-500 mt-1">Gestión de partidas asignadas y saldo disponible</p>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-2 shadow-sm">
            <input 
              type="file" 
              accept=".xlsx" 
              onChange={(e) => setUploadFile(e.target.files[0])}
              className="text-sm text-slate-500 file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 w-60"
            />
            <button 
              onClick={handleUpload} 
              disabled={!uploadFile || uploading}
              className="px-4 py-1.5 bg-blue-600 text-white font-medium rounded-lg shadow-sm hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {uploading ? "Cargando..." : "Cargar Excel"}
            </button>
          </div>

          <select
            className="border-2 border-slate-200 rounded-xl p-3 bg-white font-bold text-slate-700 shadow-sm w-32 text-center"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          >
            {yearsList.map(y=><option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 border-l-4 border-l-blue-500">
            <p className="text-sm font-medium text-slate-500 mb-1">Presupuesto {year}</p>
            <h3 className="text-2xl font-bold text-slate-800">{formatMXN(summary.total_budget)}</h3>
          </div>
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 border-l-4 border-l-emerald-500">
            <p className="text-sm font-medium text-slate-500 mb-1">Total Disponible</p>
            <h3 className="text-2xl font-bold text-emerald-600">{formatMXN(summary.total_available)}</h3>
          </div>
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 border-l-4 border-l-orange-500">
            <p className="text-sm font-medium text-slate-500 mb-1">Ejercido / Gastado</p>
            <h3 className="text-2xl font-bold text-orange-600">{formatMXN(summary.total_spent)}</h3>
          </div>
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 border-l-4 border-l-red-500">
            <p className="text-sm font-medium text-slate-500 mb-1">Retención No Deducibles</p>
            <h3 className="text-2xl font-bold text-red-600">{formatMXN(summary.total_penalty)}</h3>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-800 text-white">
          <h3 className="font-semibold text-lg">Desglose por Cuentas</h3>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="p-4">No. Cuenta</th>
                <th className="p-4">Descripción</th>
                <th className="p-4 text-right">Asignado</th>
                <th className="p-4 text-right">Ejercido</th>
                <th className="p-4 text-right">Penalización</th>
                <th className="p-4 text-right">Disponible</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {budgets.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-8 text-center text-slate-500">No hay presupuestos cargados para el año {year}.</td>
                </tr>
              ) : (
                budgets.map(b => {
                  const percent = b.annual_budget > 0 ? ((b.annual_budget - b.available) / b.annual_budget) * 100 : 0;
                  return (
                    <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 font-mono text-xs text-blue-600 font-medium">{b.account_number}</td>
                      <td className="p-4">
                        <p className="font-medium text-slate-800">{b.description}</p>
                        <p className="text-xs text-slate-400">{b.line} / {b.program}</p>
                      </td>
                      <td className="p-4 text-right font-medium">{formatMXN(b.annual_budget)}</td>
                      <td className="p-4 text-right text-orange-600">{formatMXN(b.spent)}</td>
                      <td className="p-4 text-right text-red-500">{formatMXN(b.non_deductible_tax)}</td>
                      <td className="p-4 text-right font-bold text-emerald-600">
                        {formatMXN(b.available)}
                        <div className="w-full bg-slate-200 rounded-full h-1.5 mt-2">
                          <div 
                            className={`h-1.5 rounded-full ${percent > 90 ? 'bg-red-500' : percent > 75 ? 'bg-orange-500' : 'bg-emerald-500'}`} 
                            style={{ width: `${Math.min(100, percent)}%` }}
                          ></div>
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
    </div>
  );
}