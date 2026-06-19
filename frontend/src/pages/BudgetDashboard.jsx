import { useEffect, useState, Fragment } from "react";
import api from "../services/api";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, ComposedChart, Line
} from "recharts";

const MONTHS = ["","Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
const PIE_COLORS = ["#6366f1","#f59e0b","#10b981","#ef4444","#3b82f6","#8b5cf6","#ec4899","#14b8a6","#f97316","#84cc16","#06b6d4","#e11d48","#a855f7","#22d3ee","#facc15"];

const fmt = (v) => new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN",maximumFractionDigits:0}).format(v||0);
const fmtPct = (v) => `${(v||0).toFixed(1)}%`;

function KPI({label,value,sub,color,icon}){
  return(
    <div className={`bg-white rounded-2xl p-5 shadow-sm border border-slate-100 border-l-4 ${color}`}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{label}</p>
        <span className="text-lg">{icon}</span>
      </div>
      <h3 className="text-2xl font-extrabold text-slate-800">{value}</h3>
      {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
    </div>
  );
}

const CustomTooltip = ({active,payload,label})=>{
  if(!active||!payload?.length) return null;
  return(
    <div className="bg-slate-800 text-white rounded-xl p-3 shadow-xl text-xs">
      <p className="font-bold mb-1">{label}</p>
      {payload.map((p,i)=><p key={i} style={{color:p.color}}>{p.name}: {fmt(p.value)}</p>)}
    </div>
  );
};

export default function BudgetDashboard() {
  const [data, setData] = useState(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [subcuentas, setSubcuentas] = useState([]);
  
  // Accounting Excel Upload State
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [filtroMetodo, setFiltroMetodo] = useState("TODOS");

  const loadDashboard = () => {
    setLoading(true);
    Promise.all([
      api.get(`/dashboard/budget-expenses?year=${year}`),
      api.get(`/dashboard/budget-subaccounts?year=${year}&metodo_pago=${filtroMetodo}`)
    ])
      .then(([resDash, resSub]) => {
        setData(resDash.data);
        setSubcuentas(resSub.data || []);
      })
      .catch(e => console.error(e))
      .finally(() => setLoading(false));
  };


  useEffect(()=>{
    loadDashboard();
  },[year, filtroMetodo]);

  const handleUploadAccounting = async () => {
    if (!uploadFile) return alert("Selecciona el archivo Excel de Contabilidad");
    const formData = new FormData();
    formData.append("year", year);
    formData.append("file", uploadFile);
    
    setUploading(true);
    try {
      const res = await api.post("/dashboard/upload-accounting", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      alert(res.data.message);
      setUploadFile(null);
      loadDashboard();
    } catch (err) {
      alert(err.response?.data?.detail || "Error subiendo el archivo contable");
    } finally {
      setUploading(false);
    }
  };

  if(loading) return <div className="p-8 flex items-center justify-center min-h-screen"><div className="animate-spin w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full"/></div>;
  if(!data) return <div className="p-8 text-center text-slate-500">No se pudo cargar la información.</div>;

  const {summary,by_vendor,monthly,by_category,budget_by_account,recent_expenses,matrix} = data;
  const totalBudget = Number(summary.total_budget)||0;
  const totalSpent = Number(summary.total_spent)||0;
  const totalPenalty = Number(summary.total_penalty)||0;
  const totalAvailable = Number(summary.total_available)||0;
  const pctSpent = totalBudget>0 ? (totalSpent/totalBudget)*100 : 0;
  const pctUsed = totalBudget>0 ? ((totalSpent+totalPenalty)/totalBudget)*100 : 0;

  const monthlyChart = monthly.map(m=>({
    name: MONTHS[m.month]||m.month,
    Presupuesto: Number(m.budget_monthly)||0,
    Gastado: Number(m.spent)||0,
  }));

  const pieData = budget_by_account.map((b,i)=>({name:b.category, value:Number(b.budget)||0, color:PIE_COLORS[i%PIE_COLORS.length]}));
  const pieTotal = pieData.reduce((s,d)=>s+d.value,0);
  
  const currentYear = new Date().getFullYear();
  const yearsList = Array.from({length: 10}, (_, i) => currentYear - 2 + i);

  return(
    <div className="p-6 min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800">Dashboard Presupuesto & Gastos</h1>
          <p className="text-sm text-slate-500 mt-1">Análisis financiero — PROYECTO ROBERTO</p>
        </div>
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-2 shadow-sm">
            <input 
              type="file" 
              accept=".xlsx,.xls" 
              onChange={(e) => setUploadFile(e.target.files[0])}
              className="text-sm text-slate-500 file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 w-52"
            />
            <button 
              onClick={handleUploadAccounting} 
              disabled={!uploadFile || uploading}
              className="px-4 py-1.5 bg-teal-600 text-white font-medium rounded-lg shadow-sm hover:bg-teal-700 disabled:opacity-50 transition whitespace-nowrap"
            >
              {uploading ? "Cargando..." : "Cargar Gasto Real"}
            </button>
          </div>
          <select value={year} onChange={e=>setYear(Number(e.target.value))} className="border-2 border-slate-200 rounded-xl px-4 py-2.5 bg-white font-bold text-slate-700 shadow-sm w-32 text-center focus:ring-2 focus:ring-blue-500 focus:outline-none">
            {yearsList.map(y=><option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        <KPI label="Presupuesto Total" value={fmt(totalBudget)} icon="💰" color="border-l-blue-500" sub={`Año ${year}`}/>
        <KPI label="Total Gastado" value={fmt(totalSpent)} icon="📉" color="border-l-orange-500" sub={`${fmtPct(pctSpent)} del presupuesto`}/>
        <KPI label="Diferencia" value={fmt(totalAvailable)} icon="📊" color="border-l-emerald-500" sub="Disponible"/>
        <KPI label="% Ejercido" value={fmtPct(pctUsed)} icon="⚡" color="border-l-amber-500" sub={`${fmtPct(100-pctUsed)} restante`}/>
        <KPI label="No Deducibles" value={fmt(totalPenalty)} icon="🚫" color="border-l-red-500" sub="Retenciones"/>
      </div>

      {/* Progress Bar */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 mb-8">
        <div className="flex justify-between text-sm mb-2">
          <span className="font-semibold text-slate-700">Avance de Ejercicio Presupuestal</span>
          <span className="font-bold text-slate-800">{fmtPct(pctUsed)}</span>
        </div>
        <div className="w-full bg-slate-200 rounded-full h-4 overflow-hidden">
          <div className="h-4 rounded-full transition-all duration-700 ease-out" style={{width:`${Math.min(100,pctUsed)}%`, background: pctUsed>90?'linear-gradient(90deg,#ef4444,#dc2626)': pctUsed>70?'linear-gradient(90deg,#f59e0b,#d97706)':'linear-gradient(90deg,#6366f1,#4f46e5)'}}/>
        </div>
        <div className="flex justify-between text-xs text-slate-400 mt-1">
          <span>$0</span>
          <span>{fmt(totalBudget)}</span>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Monthly Bar Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Gastos Mensuales vs Presupuesto</h3>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={monthlyChart} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0"/>
              <XAxis dataKey="name" tick={{fontSize:12}} stroke="#94a3b8"/>
              <YAxis tick={{fontSize:11}} stroke="#94a3b8" tickFormatter={v=>`$${(v/1000).toFixed(0)}k`}/>
              <Tooltip content={<CustomTooltip/>}/>
              <Legend wrapperStyle={{fontSize:12}}/>
              <Bar dataKey="Presupuesto" fill="#6366f1" radius={[6,6,0,0]}/>
              <Bar dataKey="Gastado" fill="#f59e0b" radius={[6,6,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Pie Chart */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Distribución Presupuesto</h3>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} dataKey="value" stroke="none">
                {pieData.map((d,i)=><Cell key={i} fill={d.color}/>)}
              </Pie>
              <Tooltip formatter={(v)=>fmt(v)}/>
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-2 max-h-40 overflow-y-auto space-y-1">
            {pieData.slice(0,10).map((d,i)=>(
              <div key={i} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 truncate flex-1 mr-2">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{background:d.color}}/>
                  <span className="truncate text-slate-600">{d.name}</span>
                </div>
                <span className="font-semibold text-slate-700 whitespace-nowrap">{pieTotal>0?fmtPct((d.value/pieTotal)*100):"-"}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Ejecución Presupuestal por Subcuentas (Tesorería) */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 mb-8">
        <div className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center">
          <div>
            <h3 className="text-xl font-bold text-slate-800">Ejecución Presupuestal por Subcuenta</h3>
            <p className="text-sm text-slate-500 mt-1">Control de fondos ejecutados (pagados) y reservados (pendientes/programados) contra el límite asignado</p>
          </div>
          <div className="mt-4 md:mt-0">
            <select
              value={filtroMetodo}
              onChange={(e) => setFiltroMetodo(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="TODOS">Todos los Métodos</option>
              <option value="TARJETA">Tarjeta</option>
              <option value="EFECTIVO">Efectivo</option>
              <option value="TRANSFERENCIA">Transferencia</option>
              <option value="FUNDACION">Fundación</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Gráfico Apilado */}
          <div className="lg:col-span-2">
            <ResponsiveContainer width="100%" height={340}>
              <ComposedChart data={subcuentas.map(s => ({
                name: s.nombre,
                "Ejecutado": Number(s.monto_ejecutado) || 0,
                "Reservado": Number(s.monto_reservado) || 0,
                "Límite": Number(s.monto_anual_asignado) || 0
              }))} barCategoryGap="25%">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{fontSize:10}} stroke="#94a3b8" />
                <YAxis tick={{fontSize:11}} stroke="#94a3b8" tickFormatter={v=>`$${(v/1000).toFixed(0)}k`} />
                <Tooltip formatter={(value, name) => [fmt(value), name]} />
                <Legend wrapperStyle={{fontSize:11}} />
                <Bar dataKey="Ejecutado" stackId="sub" fill="#10b981" name="Monto Ejecutado" />
                <Bar dataKey="Reservado" stackId="sub" fill="#f59e0b" name="Monto Reservado" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="Límite" stroke="#ef4444" strokeWidth={3} name="Límite Asignado" dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Tabla de Resumen */}
          <div className="overflow-y-auto max-h-[340px] border border-slate-100 rounded-xl p-2 bg-slate-50/50">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide px-2 mb-2">Desglose de Subcuentas</h4>
            <div className="space-y-3">
              {subcuentas.map((s, idx) => {
                const totalComprometido = (Number(s.monto_ejecutado) || 0) + (Number(s.monto_reservado) || 0);
                const limite = Number(s.monto_anual_asignado) || 0;
                const disponible = limite - totalComprometido;
                const pct = limite > 0 ? (totalComprometido / limite) * 100 : 0;
                
                return (
                  <div key={idx} className="bg-white rounded-lg p-3 shadow-xs border border-slate-100">
                    <div className="flex justify-between items-start mb-1">
                      <div className="truncate pr-2">
                        <p className="font-semibold text-xs text-slate-800 truncate">{s.nombre}</p>
                        <p className="font-mono text-[9px] text-slate-400">{s.codigo_cuenta}-{s.codigo_subcuenta}</p>
                      </div>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${disponible < 0 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {disponible < 0 ? 'Sobregiro' : 'Disponible'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1 text-[10px] text-slate-600 mb-2">
                      <div>
                        <span className="block text-slate-400">Límite:</span>
                        <span className="font-bold">{fmt(limite)}</span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Ejecutado:</span>
                        <span className="font-semibold text-emerald-600">{fmt(s.monto_ejecutado)}</span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Reservado:</span>
                        <span className="font-semibold text-amber-600">{fmt(s.monto_reservado)}</span>
                      </div>
                    </div>

                    <div className="w-full bg-slate-100 rounded-full h-1.5 mb-1 overflow-hidden">
                      <div className={`h-1.5 rounded-full ${pct > 100 ? 'bg-red-500' : pct > 80 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                    <div className="flex justify-between text-[9px] text-slate-400">
                      <span>Uso: {pct.toFixed(1)}%</span>
                      <span className={disponible < 0 ? 'text-red-500 font-bold' : ''}>Disp: {fmt(disponible)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Detail Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 mb-8 overflow-hidden">

        <div className="px-6 py-4 bg-gradient-to-r from-slate-800 to-slate-700 text-white">
          <h3 className="font-bold text-lg">Detalle Mensual: Presupuesto vs Gasto</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b">
              <tr>
                <th className="p-3 text-left">Mes</th>
                <th className="p-3 text-right">Presupuesto</th>
                <th className="p-3 text-right">Gastado</th>
                <th className="p-3 text-right">Diferencia</th>
                <th className="p-3 text-right">% Ejercido</th>
                <th className="p-3 text-left" style={{width:'25%'}}>Progreso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthly.map(m=>{
                const pct = Number(m.pct_spent)||0;
                return(
                  <tr key={m.month} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-semibold text-slate-800">{MONTHS[m.month]||m.month}</td>
                    <td className="p-3 text-right text-blue-600 font-medium">{fmt(m.budget_monthly)}</td>
                    <td className="p-3 text-right text-orange-600 font-medium">{fmt(m.spent)}</td>
                    <td className={`p-3 text-right font-bold ${Number(m.difference)>=0?'text-emerald-600':'text-red-600'}`}>{fmt(m.difference)}</td>
                    <td className="p-3 text-right font-bold">{fmtPct(pct)}</td>
                    <td className="p-3">
                      <div className="w-full bg-slate-200 rounded-full h-2">
                        <div className={`h-2 rounded-full ${pct>100?'bg-red-500':pct>80?'bg-amber-500':'bg-emerald-500'}`} style={{width:`${Math.min(100,pct)}%`}}/>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Vendor Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 mb-8 overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-indigo-700 to-indigo-600 text-white">
          <h3 className="font-bold text-lg">Gastos por Proveedor</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b">
              <tr>
                <th className="p-3 text-left">#</th>
                <th className="p-3 text-left">Proveedor</th>
                <th className="p-3 text-right">Facturas</th>
                <th className="p-3 text-right">Total Gastado</th>
                <th className="p-3 text-right">% del Gasto Total</th>
                <th className="p-3" style={{width:'20%'}}>Proporción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {by_vendor.map((v,i)=>{
                const pctV = totalSpent>0?(Number(v.total)/totalSpent)*100:0;
                return(
                  <tr key={i} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 text-slate-400 font-mono text-xs">{i+1}</td>
                    <td className="p-3 font-semibold text-slate-800">{v.vendor}</td>
                    <td className="p-3 text-right text-slate-600">{v.num_facturas}</td>
                    <td className="p-3 text-right font-bold text-indigo-600">{fmt(v.total)}</td>
                    <td className="p-3 text-right font-medium">{fmtPct(pctV)}</td>
                    <td className="p-3">
                      <div className="w-full bg-slate-200 rounded-full h-2">
                        <div className="h-2 rounded-full bg-indigo-500" style={{width:`${Math.min(100,pctV)}%`}}/>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabla Presupuestal Completa (Estilo Excel) */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 mb-8 overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-teal-700 to-teal-600 text-white">
          <h3 className="font-bold text-lg">Control Presupuestal por Cuenta</h3>
          <p className="text-teal-100 text-xs mt-1">Presupuesto y gasto mensual por cuenta contable — Año {year}</p>
        </div>
        <div className="overflow-x-auto pb-4">
          <table className="w-full text-sm whitespace-nowrap border-collapse">
            <thead className="bg-slate-100 text-slate-700 font-semibold">
              <tr>
                <th className="p-3 text-left sticky left-0 bg-slate-100 z-10 border-r min-w-[280px]" rowSpan="2">Cuenta / Descripción</th>
                <th className="p-3 text-center border-r bg-slate-200" rowSpan="2">Ppto Anual</th>
                {MONTHS.slice(1).map(m=>(
                  <th key={m} className="p-2 text-center border-r text-xs" colSpan="3">{m}</th>
                ))}
                <th className="p-3 text-center bg-slate-200 border-r" rowSpan="2">Total Gasto</th>
                <th className="p-3 text-center bg-slate-200 border-r" rowSpan="2">Disponible (TI)</th>
                <th className="p-3 text-center bg-teal-100" rowSpan="2">Disponible Contable</th>
              </tr>
              <tr>
                {MONTHS.slice(1).map((m,i)=>(
                  <Fragment key={i}>
                    <th className="p-1.5 text-right text-[10px] bg-indigo-50 font-semibold">Ppto</th>
                    <th className="p-1.5 text-right text-[10px] bg-orange-50 font-semibold border-r">Gasto (TI)</th>
                    <th className="p-1.5 text-right text-[10px] bg-teal-50 font-semibold border-r">Gasto (Contable)</th>
                  </Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix?.map((r,i) => {
                const isParent = r.account_number.endsWith('000-000-000');
                
                // For parent accounts, we want to roll up the spent amounts of their children
                let parts = r.account_number.split('-');
                let lastNonZero = 0;
                for(let j=0; j<parts.length; j++) if(parts[j] !== '000') lastNonZero = j;
                const prefix = parts.slice(0, lastNonZero+1).join('-') + '-';

                // Helper to get spent for a month, resolving children if parent
                const getSpent = (m) => {
                  if (!isParent) return Number(r[`m${m}_spent`]) || 0;
                  return matrix
                    .filter(o => o.account_number.startsWith(prefix) && o.account_number !== r.account_number && !o.account_number.endsWith('000-000-000'))
                    .reduce((sum, o) => sum + (Number(o[`m${m}_spent`]) || 0), 0);
                };

                let extraSpent = 0;
                if (!isParent) {
                  extraSpent = Number(r.non_deductible_tax) || 0;
                } else {
                  extraSpent = matrix
                    .filter(o => o.account_number.startsWith(prefix) && o.account_number !== r.account_number && !o.account_number.endsWith('000-000-000'))
                    .reduce((sum, o) => sum + (Number(o.non_deductible_tax) || 0), 0);
                }

                const totalSpentRow = [1,2,3,4,5,6,7,8,9,10,11,12].reduce((s,m)=>s+getSpent(m),0) + extraSpent;
                const totalContableRow = [1,2,3,4,5,6,7,8,9,10,11,12].reduce((sum,m)=>sum+(Number(r[`m${m}_accounting_spent`])||0),0);
                
                const annualBudget = Number(r.annual_budget)||0;
                const disponible = annualBudget - totalSpentRow;
                const disponibleContable = annualBudget - totalContableRow;
                
                return (
                  <tr key={i} className={`group transition-colors border-b border-slate-100 ${isParent ? 'bg-slate-50 font-bold' : 'hover:bg-blue-50/30'}`}>
                    <td className={`p-2.5 text-left sticky left-0 z-10 border-r ${isParent ? 'bg-slate-50 group-hover:bg-slate-50' : 'bg-white group-hover:bg-blue-50/30'}`}>
                      <p className={`font-mono text-[10px] ${isParent ? 'text-slate-800 font-bold' : 'text-blue-500'}`}>{r.account_number}</p>
                      <p className={`text-xs truncate max-w-[250px] ${isParent ? 'text-slate-900 font-bold' : 'text-slate-700 pl-3'}`} title={r.description}>{r.description}</p>
                    </td>
                    <td className={`p-2 text-right text-xs border-r ${isParent ? 'font-bold text-slate-800 bg-slate-100' : 'text-slate-600'}`}>{fmt(annualBudget)}</td>
                    {[1,2,3,4,5,6,7,8,9,10,11,12].map(m => {
                      const b = Number(r[`m${m}_budget`])||0;
                      const s = getSpent(m);
                      const c = Number(r[`m${m}_accounting_spent`])||0;
                      
                      let contableColor = 'text-slate-300';
                      let contableBg = isParent ? 'bg-teal-50/40' : 'bg-teal-50/10';
                      let contableTitle = '';
                      
                      if (c > 0 || s > 0) {
                        if (c === s && c > 0) {
                          contableColor = 'text-green-600 font-bold';
                        } else if (isParent) {
                          contableColor = 'text-red-600 font-bold';
                          contableTitle = 'Revisar';
                        } else if (s === 0 && c > 0) {
                          contableColor = 'text-orange-500 font-bold';
                          contableTitle = 'Registrar';
                        } else if (c > 0 && c !== s) {
                          // Check if another account has this exact spent amount in this month
                          const matchOther = matrix.some(other => other.account_number !== r.account_number && (Number(other[`m${m}_spent`])||0) === c);
                          if (matchOther) {
                            contableColor = 'text-amber-500 font-bold';
                            contableTitle = 'Cambiar gasto';
                          } else {
                            contableColor = 'text-red-600 font-bold';
                          }
                        } else {
                          contableColor = 'text-red-600 font-bold';
                        }
                      }
                      
                      return (
                        <Fragment key={m}>
                          <td className={`p-1.5 text-right text-[11px] ${isParent ? 'font-bold bg-indigo-50/40' : 'text-slate-600 bg-indigo-50/10'}`}>{b ? fmt(b) : '-'}</td>
                          <td className={`p-1.5 text-right text-[11px] border-r ${s > 0 ? (s > b && b > 0 ? 'text-red-600 font-bold' : 'text-orange-600') : 'text-slate-300'} ${isParent ? 'bg-orange-50/40' : 'bg-orange-50/10'}`}>{s ? fmt(s) : '-'}</td>
                          <td className={`p-1.5 text-right text-[11px] border-r ${contableColor} ${contableBg} cursor-default`} title={contableTitle}>
                            {c ? fmt(c) : '-'}
                          </td>
                        </Fragment>
                      )
                    })}
                    <td className={`p-2 text-right text-xs border-r font-bold ${isParent ? 'bg-slate-100' : ''} ${totalSpentRow > 0 ? 'text-orange-700' : 'text-slate-300'}`}>{fmt(totalSpentRow)}</td>
                    <td className={`p-2 text-right text-xs border-r font-bold ${isParent ? 'bg-slate-100' : ''} ${disponible >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{fmt(disponible)}</td>
                    <td className={`p-2 text-right text-xs font-bold ${isParent ? 'bg-teal-50/50' : 'bg-teal-50/20'} ${disponibleContable >= 0 ? 'text-teal-700' : 'text-red-600'}`}>{fmt(disponibleContable)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Expenses */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-emerald-700 to-emerald-600 text-white">
          <h3 className="font-bold text-lg">Últimos Gastos Registrados</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b">
              <tr>
                <th className="p-3 text-left">Fecha</th>
                <th className="p-3 text-left">Folio</th>
                <th className="p-3 text-left">Proveedor</th>
                <th className="p-3 text-left">Concepto</th>
                <th className="p-3 text-left">Cuenta</th>
                <th className="p-3 text-right">Total</th>
                <th className="p-3 text-center">SAT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent_expenses.map(e=>(
                <tr key={e.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-3 text-slate-600 whitespace-nowrap">{e.expense_date}</td>
                  <td className="p-3 font-mono text-xs text-blue-600">{e.invoice_number||"-"}</td>
                  <td className="p-3 font-medium text-slate-800 max-w-[160px] truncate">{e.vendor_name||"-"}</td>
                  <td className="p-3 text-slate-600 max-w-[200px] truncate">{e.concept||"-"}</td>
                  <td className="p-3 text-xs text-slate-500 max-w-[140px] truncate">{e.account_desc||"-"}</td>
                  <td className="p-3 text-right font-bold">{fmt(e.total_mxn)}</td>
                  <td className="p-3 text-center">{e.sat_status==="Vigente"?"✅":e.sat_status==="Cancelado"?"❌":"⚪"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
