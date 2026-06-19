import { useEffect, useState, useMemo } from "react";
import api from "../services/api";
import { 
  AlertTriangle, 
  TrendingDown, 
  Download, 
  Plus, 
  Trash2, 
  Edit2, 
  Calendar, 
  DollarSign, 
  CheckCircle, 
  Clock, 
  ArrowRight,
  TrendingUp,
  UploadCloud
} from "lucide-react";

const fmt = (v) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(v || 0);

export default function CuentasPorPagar() {
  const [pagos, setPagos] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [projection, setProjection] = useState([]);
  const [saldoSimulado, setSaldoSimulado] = useState(150000.00);
  const [loading, setLoading] = useState(true);
  
  // Export states
  const [exportMonth, setExportMonth] = useState(new Date().getMonth() + 1);
  const [exportYear, setExportYear] = useState(new Date().getFullYear());
  const [exporting, setExporting] = useState(false);

  // CRUD Modal states
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    account_id: "",
    proveedor: "",
    monto_total: "",
    fecha_emision: new Date().toISOString().split('T')[0],
    fecha_vencimiento: new Date().toISOString().split('T')[0],
    estado_pago: "PENDIENTE",
    concepto: "",
    es_recurrente: false,
    frecuencia: "MENSUAL",
    fecha_fin_recurrencia: "",
    metodo_pago: "TRANSFERENCIA",
    moneda: "MXN",
    tipo_cambio: 1.0
  });

  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [accountSearch, setAccountSearch] = useState("");
  const [viewMode, setViewMode] = useState("LISTA");
  const [currentPage, setCurrentPage] = useState(1);
  const [calMonth, setCalMonth] = useState(new Date().getMonth() + 1);
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [calProvider, setCalProvider] = useState("");
  
  const [listFilterMonth, setListFilterMonth] = useState("CURRENT_AND_NEXT");
  const [listFilterYear, setListFilterYear] = useState(new Date().getFullYear());
  const [listSearchTerm, setListSearchTerm] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [resPagos, resAcc] = await Promise.all([
        api.get("/expenses/cuentas-pagar"),
        api.get("/expenses/accounts")
      ]);
      setPagos(resPagos.data || []);
      setAccounts(resAcc.data || []);
      
      
      // Load projection
      const resProj = await api.get(`/expenses/cashflow-projection/`);
      setProjection(resProj.data?.proyeccion_semanal || []);
      if (resProj.data?.saldo_inicial_simulado) {
        setSaldoSimulado(resProj.data.saldo_inicial_simulado);
      }
    } catch (err) {
      console.error("Error loading accounts payable", err);
    } finally {
      setLoading(false);
    }
  };

  const handlePdfUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setUploadingPdf(true);
    const data = new FormData();
    data.append("file", file);
    
    try {
      const res = await api.post("/budget/upload-statement/", data);
      alert(`Saldo actualizado vía IA: ${fmt(res.data.saldo_actual)}`);
      setSaldoSimulado(res.data.saldo_actual);
      loadData();
    } catch (err) {
      alert(err.response?.data?.detail || "Error subiendo el PDF");
    } finally {
      setUploadingPdf(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUpdateSaldoSimulado = async () => {
    try {
      const resProj = await api.get(`/expenses/cashflow-projection/?saldo_inicial=${saldoSimulado}`);
      setProjection(resProj.data?.proyeccion_semanal || []);
    } catch (err) {
      alert("Error actualizando saldo de proyección");
    }
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const response = await api.get(`/expenses/exportar-flujo/?mes=${exportMonth}&anio=${exportYear}`, {
        responseType: "blob"
      });
      const blob = new Blob([response.data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `Proyeccion_Flujo_TI_${exportMonth}_${exportYear}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      alert("Error descargando el archivo Excel. Asegúrate de que existan gastos en el mes especificado.");
    } finally {
      setExporting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.proveedor || !formData.monto_total || !formData.fecha_emision || !formData.fecha_vencimiento) {
      alert("Todos los campos obligatorios son requeridos");
      return;
    }

    const payload = {
      ...formData,
      monto_total: parseFloat(formData.monto_total),
      account_id: formData.account_id ? parseInt(formData.account_id) : null
    };

    try {
      if (editingId) {
        const res = await api.put(`/expenses/cuentas-pagar/${editingId}`, payload);
        if (res.data?.cloned) {
          alert("Compromiso de pago actualizado. ¡Se ha programado automáticamente el pago para el siguiente periodo!");
        } else {
          alert("Compromiso de pago actualizado exitosamente");
        }
      } else {
        await api.post("/expenses/cuentas-pagar", payload);
        alert("Compromiso de pago registrado exitosamente");
      }
      setShowModal(false);
      setEditingId(null);
      setFormData({
        account_id: "",
        proveedor: "",
        monto_total: "",
        fecha_emision: new Date().toISOString().split('T')[0],
        fecha_vencimiento: new Date().toISOString().split('T')[0],
        estado_pago: "PENDIENTE",
        concepto: "",
        es_recurrente: false,
        frecuencia: "MENSUAL",
        fecha_fin_recurrencia: "",
        metodo_pago: "TRANSFERENCIA",
        moneda: "MXN",
        tipo_cambio: 1.0
      });
      setAccountSearch("");
      loadData();
    } catch (err) {
      alert(err.response?.data?.detail || "Error guardando el registro");
    }
  };

  const handleEdit = (p) => {
    setEditingId(p.id);
    const acc = accounts.find(a => String(a.id) === String(p.account_id));
    setAccountSearch(acc ? `${acc.account_number} - ${acc.description}` : "");
    
    setFormData({
      account_id: p.account_id ? String(p.account_id) : "",
      proveedor: p.proveedor,
      monto_total: String(p.monto_total),
      fecha_emision: p.fecha_emision,
      fecha_vencimiento: p.fecha_vencimiento,
      estado_pago: p.estado_pago,
      concepto: p.concepto || "",
      es_recurrente: p.es_recurrente || false,
      frecuencia: p.frecuencia || "MENSUAL",
      fecha_fin_recurrencia: p.fecha_fin_recurrencia || "",
      metodo_pago: p.metodo_pago || "TRANSFERENCIA",
      moneda: p.moneda || "MXN",
      tipo_cambio: p.tipo_cambio || 1.0
    });
    setShowModal(true);
  };

  const handleDelete = async (p) => {
    let msg = "¿Estás seguro de eliminar este compromiso de pago?";
    let deleteAllFuture = false;
    if (p.es_recurrente && p.estado_pago !== "PAGADO") {
      const resp = confirm(msg + "\\n\\nAl ser recurrente, ¿Deseas eliminar también todos los pagos FUTUROS programados de esta misma suscripción?\\n(Aceptar = Sí, eliminar futuros. Cancelar = Solo este)");
      deleteAllFuture = resp;
    } else {
      if (!confirm(msg)) return;
    }
    
    try {
      await api.delete(`/expenses/cuentas-pagar/${p.id}?delete_all_future=${deleteAllFuture}`);
      loadData();
    } catch (err) {
      alert("Error al eliminar");
    }
  };

  const handleMarcarPagado = async (p) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const userDate = prompt(
      `¿Deseas marcar el pago de ${fmt(p.monto_total)} a ${p.proveedor} como PAGADO?\n\nIntroduce la FECHA DE PAGO REAL (formato AAAA-MM-DD):`,
      todayStr
    );
    if (!userDate) return;

    try {
      await api.put(`/expenses/cuentas-pagar/${p.id}`, {
        ...p,
        estado_pago: "PAGADO",
        fecha_pago_real: userDate
      });
      loadData();
    } catch (err) {
      alert("Error al actualizar estado");
    }
  };

  // Filtrar alertas críticas (Vencidos o Vencen Hoy, que NO estén pagados)
  const todayStr = new Date().toISOString().split('T')[0];
  const alertasCriticas = pagos.filter(p => {
    return p.estado_pago !== "PAGADO" && p.fecha_vencimiento <= todayStr;
  });

  const monthsList = [
    { v: 1, label: "Enero" }, { v: 2, label: "Febrero" }, { v: 3, label: "Marzo" },
    { v: 4, label: "Abril" }, { v: 5, label: "Mayo" }, { v: 6, label: "Junio" },
    { v: 7, label: "Julio" }, { v: 8, label: "Agosto" }, { v: 9, label: "Septiembre" },
    { v: 10, label: "Octubre" }, { v: 11, label: "Noviembre" }, { v: 12, label: "Diciembre" }
  ];

  const tarjetaMensual = useMemo(() => {
    let sum = 0;
    const processedGroups = new Set();
    const today = new Date();
    const currM = today.getMonth() + 1;
    const currY = today.getFullYear();

    pagos.forEach(p => {
      if (p.metodo_pago === "TARJETA" && p.estado_pago !== "PAGADO") {
        const amount = parseFloat(p.monto_total || 0) * (p.moneda === 'USD' ? parseFloat(p.tipo_cambio || 1) : 1);
        
        if (p.es_recurrente && p.grupo_recurrencia_id) {
          if (!processedGroups.has(p.grupo_recurrencia_id)) {
            processedGroups.add(p.grupo_recurrencia_id);
            let monthlyEquivalent = amount;
            if (p.frecuencia === 'ANUAL') monthlyEquivalent = amount / 12;
            else if (p.frecuencia === 'SEMESTRAL') monthlyEquivalent = amount / 6;
            else if (p.frecuencia === 'TRIMESTRAL') monthlyEquivalent = amount / 3;
            
            sum += monthlyEquivalent;
          }
        } else {
          // Gasto único, solo sumarlo si es del mes actual
          const pd = new Date(p.fecha_vencimiento + "T12:00:00");
          if (pd.getMonth() + 1 === currM && pd.getFullYear() === currY) {
            sum += amount;
          }
        }
      }
    });
    return sum;
  }, [pagos]);

  // List filtering logic
  const today = new Date();
  const currentMonth = today.getMonth() + 1;
  const currentYear = today.getFullYear();

  const filteredPagosForList = pagos.filter(p => {
    // 1. Search term
    if (listSearchTerm) {
      const term = listSearchTerm.toLowerCase();
      const prov = (p.proveedor || "").toLowerCase();
      const ccta = accounts.find(a => a.id === p.account_id);
      const subcta = ccta ? (ccta.description || "").toLowerCase() : "";
      if (!prov.includes(term) && !subcta.includes(term)) return false;
    }

    // 2. Year filter
    const effectiveDateStr = p.fecha_emision || p.fecha_vencimiento;
    const d = new Date(effectiveDateStr + "T12:00:00");
    const pMonth = d.getMonth() + 1;
    const pYear = d.getFullYear();

    if (listFilterMonth !== "ALL" && listFilterMonth !== "CURRENT_AND_NEXT" && pYear !== Number(listFilterYear)) {
      return false;
    }

    // 3. Month filter
    if (listFilterMonth === "ALL") {
      // Si eligen ALL, opcionalmente podríamos mostrar TODOS los de ese año, o todos de todos los años.
      // Ya que quieren filtrar por año, lo normal es que si ponen ALL, quieran ver TODOS de ESE año.
      // O podemos simplemente dejarlos ver absolutamente todos sin importar el año. Lo haremos que respete el año actual para que no sea inmanejable.
      return pYear === Number(listFilterYear);
    }

    if (listFilterMonth === "CURRENT_AND_NEXT") {
      let nextMonth = currentMonth + 1;
      let nextYear = currentYear;
      if (nextMonth > 12) {
        nextMonth = 1;
        nextYear++;
      }
      const isCurrentOrNext = (pMonth === currentMonth && pYear === currentYear) || 
                              (pMonth === nextMonth && pYear === nextYear);
      const isPastDue = p.estado_pago !== "PAGADO" && effectiveDateStr < todayStr;
      
      return isCurrentOrNext || isPastDue;
    }

    if (!isNaN(listFilterMonth)) {
      return pMonth === Number(listFilterMonth) && pYear === Number(listFilterYear);
    }

    return true;
  });

  const indexOfLastItem = currentPage * 20;
  const indexOfFirstItem = indexOfLastItem - 20;
  const currentItems = filteredPagosForList.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredPagosForList.length / 20) || 1;

  const renderCalendar = () => {
    const getDaysInMonth = (year, month) => new Date(year, month, 0).getDate();
    const getFirstDayOfMonth = (year, month) => new Date(year, month - 1, 1).getDay(); // 0 = Domingo
    
    const days = getDaysInMonth(calYear, calMonth);
    const firstDay = getFirstDayOfMonth(calYear, calMonth);
    
    const blanks = Array(firstDay).fill(null);
    const daysArr = Array.from({length: days}, (_, i) => i + 1);
    
    const filteredPagos = pagos.filter(p => {
      if (calProvider && !p.proveedor.toLowerCase().includes(calProvider.toLowerCase())) return false;
      const d = new Date(p.fecha_vencimiento + "T12:00:00");
      return d.getMonth() + 1 === calMonth && d.getFullYear() === calYear;
    });

    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mt-6">
        <div className="p-4 border-b border-slate-200 flex flex-wrap gap-4 items-center bg-slate-50 justify-between">
          <div className="flex items-center gap-2">
            <select value={calMonth} onChange={e => setCalMonth(Number(e.target.value))} className="border p-2 rounded-lg text-sm font-semibold outline-none focus:border-blue-500">
              {monthsList.map(m => <option key={m.v} value={m.v}>{m.label}</option>)}
            </select>
            <input type="number" value={calYear} onChange={e => setCalYear(Number(e.target.value))} className="border p-2 rounded-lg text-sm w-24 font-semibold outline-none focus:border-blue-500" />
          </div>
          <div>
            <input type="text" placeholder="Filtrar proveedor..." value={calProvider} onChange={e => setCalProvider(e.target.value)} className="border p-2 rounded-lg text-sm min-w-[200px] outline-none focus:border-blue-500" />
          </div>
        </div>
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-100">
          {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(d => (
            <div key={d} className="p-3 text-center text-xs font-bold text-slate-500 uppercase">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {blanks.map((_, i) => <div key={`blank-${i}`} className="min-h-[120px] border-b border-r border-slate-100 bg-slate-50/50"></div>)}
          {daysArr.map(d => {
            const dayPagos = filteredPagos.filter(p => new Date(p.fecha_vencimiento + "T12:00:00").getDate() === d);
            const isToday = new Date().getDate() === d && new Date().getMonth() + 1 === calMonth && new Date().getFullYear() === calYear;
            
            return (
              <div key={d} className={`min-h-[120px] border-b border-r border-slate-100 p-2 ${isToday ? 'bg-blue-50/50' : 'bg-white'}`}>
                <div className={`text-xs font-bold mb-1 ${isToday ? 'text-blue-600 bg-blue-100 w-6 h-6 rounded-full flex items-center justify-center' : 'text-slate-400'}`}>{d}</div>
                <div className="space-y-1">
                  {dayPagos.map(p => (
                    <div key={p.id} onClick={() => handleEdit(p)} className={`p-1.5 rounded cursor-pointer text-[10px] leading-tight border-l-2 ${p.estado_pago === 'PAGADO' ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : p.estado_pago === 'PROGRAMADO' ? 'bg-blue-50 border-blue-500 text-blue-700' : 'bg-amber-50 border-amber-500 text-amber-700'} hover:opacity-80 transition shadow-sm`}>
                      <div className="font-bold truncate" title={p.proveedor}>{p.proveedor}</div>
                      <div className="font-mono mt-0.5">{fmt(p.monto_total)} {p.moneda}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  if (loading) return <div className="p-8 flex items-center justify-center min-h-screen"><div className="animate-spin w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full"/></div>;

  return (
    <div className="p-6 min-h-screen bg-slate-50">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 border-b pb-5">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800">Control de Pagos y Tesorería TI</h1>
          <p className="text-sm text-slate-500 mt-1">Sincronización de cuentas por pagar con la ejecución de presupuesto de TI</p>
        </div>
        <button
          onClick={() => {
            setEditingId(null);
            setAccountSearch("");
            setFormData({
              account_id: "",
              proveedor: "",
              monto_total: "",
              fecha_emision: new Date().toISOString().split('T')[0],
              fecha_vencimiento: new Date().toISOString().split('T')[0],
              estado_pago: "PENDIENTE",
              concepto: "",
              es_recurrente: false,
              frecuencia: "MENSUAL",
              fecha_fin_recurrencia: "",
              metodo_pago: "TRANSFERENCIA",
              moneda: "MXN",
              tipo_cambio: 1.0
            });
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-xl shadow-md transition-all hover:scale-[1.02]"
        >
          <Plus className="w-5 h-5" />
          Registrar Pago
        </button>
      </div>

      {/* Alertas Críticas */}
      {alertasCriticas.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xs font-bold text-red-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 animate-bounce" />
            Alertas Críticas: Pagos Vencidos o por Vencer Hoy
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {alertasCriticas.map(p => {
              const esHoy = p.fecha_vencimiento === todayStr;
              return (
                <div 
                  key={p.id} 
                  className={`bg-white rounded-2xl p-5 border-l-4 shadow-sm relative overflow-hidden transition-all hover:shadow-md ${esHoy ? 'border-l-amber-500 border-amber-100 bg-amber-50/20' : 'border-l-red-500 border-red-100 bg-red-50/20'}`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <span className={`text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-full ${esHoy ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'}`}>
                      {esHoy ? 'Vence Hoy' : 'Atrasado/Vencido'}
                    </span>
                    <span className="font-mono text-xs text-slate-400">{p.fecha_vencimiento}</span>
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm">{p.proveedor}</h4>
                  <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{p.concepto}</p>
                  <div className="flex justify-between items-center mt-4 pt-3 border-t border-slate-100">
                    <span className="text-lg font-black text-slate-900">{fmt(p.monto_total)}</span>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => handleMarcarPagado(p)}
                        className="px-2.5 py-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg transition"
                      >
                        Pagar
                      </button>
                      <button 
                        onClick={() => {
                          handleEdit(p);
                          setShowModal(true);
                        }}
                        className="p-1.5 text-slate-400 hover:text-blue-600 rounded hover:bg-slate-50 transition"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(p)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors" title="Eliminar">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Grid Principal: Lista de Cuentas x Pagar & Proyección de Flujo */}
      <div className="flex gap-4 mb-4">
        <button 
          onClick={() => setViewMode("LISTA")} 
          className={`px-4 py-2 text-sm font-bold rounded-lg transition-colors ${viewMode === "LISTA" ? "bg-slate-800 text-white" : "bg-white text-slate-500 border border-slate-200 hover:bg-slate-50"}`}
        >
          Vista de Lista
        </button>
        <button 
          onClick={() => setViewMode("CALENDARIO")} 
          className={`px-4 py-2 text-sm font-bold rounded-lg transition-colors flex items-center gap-2 ${viewMode === "CALENDARIO" ? "bg-slate-800 text-white" : "bg-white text-slate-500 border border-slate-200 hover:bg-slate-50"}`}
        >
          <Calendar className="w-4 h-4" />
          Calendario de Pagos
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        
        {/* Panel Principal (2/3 de ancho) */}
        <div className="lg:col-span-2 flex flex-col">
          {viewMode === "LISTA" ? (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mt-6">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap gap-4 items-center justify-between">
                <div className="flex items-center gap-3">
                  <select
                    value={listFilterMonth}
                    onChange={e => { setListFilterMonth(e.target.value); setCurrentPage(1); }}
                    className="border border-slate-200 p-2 rounded-lg text-sm font-semibold outline-none focus:border-blue-500 text-slate-700 bg-white"
                  >
                    <option value="CURRENT_AND_NEXT">Mes Actual y Siguiente (Incluye Atrasados)</option>
                    <option value="ALL">Mostrar Todos</option>
                    {monthsList.map(m => <option key={m.v} value={m.v}>{m.label}</option>)}
                  </select>
                  {listFilterMonth !== "CURRENT_AND_NEXT" && (
                    <input 
                      type="number" 
                      value={listFilterYear} 
                      onChange={e => { setListFilterYear(Number(e.target.value)); setCurrentPage(1); }} 
                      className="border border-slate-200 p-2 rounded-lg text-sm w-24 font-semibold outline-none focus:border-blue-500 text-slate-700 bg-white" 
                    />
                  )}
                </div>
                <div>
                  <input 
                    type="text" 
                    placeholder="Buscar por proveedor o subcuenta..." 
                    value={listSearchTerm}
                    onChange={e => { setListSearchTerm(e.target.value); setCurrentPage(1); }}
                    className="border border-slate-200 p-2 rounded-lg text-sm min-w-[250px] outline-none focus:border-blue-500 text-slate-700 bg-white"
                  />
                </div>
              </div>
              <div className="px-6 py-4 bg-slate-800 text-white flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-lg">Egresos Programados y Cuentas por Pagar</h3>
                  <p className="text-xs text-slate-400">Total: {filteredPagosForList.length} compromisos encontrados</p>
                </div>
              </div>
              
              <div className="overflow-x-auto flex-1">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b">
                <tr>
                  <th className="p-4">Proveedor / Concepto</th>
                  <th className="p-4">Subcuenta</th>
                  <th className="p-4">Vencimiento</th>
                  <th className="p-4 text-right">Monto / Moneda</th>
                  <th className="p-4 text-center">Estado</th>
                  <th className="p-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagos.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-8 text-center text-slate-400">No hay compromisos de pago registrados.</td>
                  </tr>
                ) : (
                  currentItems.map(p => (
                    <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4">
                        <p className="font-semibold text-slate-800">{p.proveedor}</p>
                        <p className="text-xs text-slate-400 max-w-[220px] truncate">{p.concepto}</p>
                      </td>
                      <td className="p-4">
                        {p.account_description ? (
                          <div>
                            <p className="font-medium text-slate-700 text-xs">{p.account_description}</p>
                            <p className="text-[10px] text-slate-400 font-mono">{p.account_number}</p>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic text-xs">General / Sin Cuenta Asociada</span>
                        )}
                      </td>
                      <td className="p-4 text-slate-600 font-mono text-xs">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {p.fecha_vencimiento}
                        </span>
                      </td>
                      <td className="p-4 text-right font-bold text-slate-900">
                        {p.moneda === 'USD' ? (
                          <div className="flex flex-col items-end">
                            <span>{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(p.monto_total)} USD</span>
                            <span className="text-[10px] text-slate-400 font-medium">TC: {p.tipo_cambio}</span>
                            <span className="text-xs text-blue-600 font-semibold mt-0.5">{fmt(p.monto_total * (p.tipo_cambio || 1))}</span>
                          </div>
                        ) : (
                          fmt(p.monto_total)
                        )}
                      </td>
                      <td className="p-4 text-center">
                        <span className={`inline-block text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                          p.estado_pago === "PAGADO" ? "bg-emerald-100 text-emerald-800" :
                          p.estado_pago === "PROGRAMADO" ? "bg-blue-100 text-blue-800" :
                          "bg-amber-100 text-amber-800"
                        }`}>
                          {p.estado_pago}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex gap-2 justify-end">
                          {p.estado_pago !== "PAGADO" && (
                            <button
                              onClick={() => handleMarcarPagado(p)}
                              title="Marcar como Pagado"
                              className="p-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white rounded-lg transition"
                            >
                              <CheckCircle className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => {
                              handleEdit(p);
                              setShowModal(true);
                            }}
                            title="Editar"
                            className="p-1.5 bg-blue-50 text-blue-600 hover:bg-blue-500 hover:text-white rounded-lg transition"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(p)}
                            title="Eliminar"
                            className="p-1.5 bg-red-50 text-red-600 hover:bg-red-500 hover:text-white rounded-lg transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            {totalPages > 1 && (
              <div className="flex justify-between items-center p-4 border-t border-slate-100 bg-slate-50 text-sm text-slate-600">
                <span>Mostrando {indexOfFirstItem + 1} - {Math.min(indexOfLastItem, pagos.length)} de {pagos.length}</span>
                <div className="flex gap-2">
                  <button onClick={() => setCurrentPage(c => Math.max(1, c - 1))} disabled={currentPage === 1} className="px-3 py-1 rounded bg-white border border-slate-200 disabled:opacity-50 hover:bg-slate-50 transition">Anterior</button>
                  <button onClick={() => setCurrentPage(c => Math.min(totalPages, c + 1))} disabled={currentPage === totalPages} className="px-3 py-1 rounded bg-white border border-slate-200 disabled:opacity-50 hover:bg-slate-50 transition">Siguiente</button>
                </div>
              </div>
            )}
          </div>
        </div>
          ) : (
            renderCalendar()
          )}
        </div>

        {/* Proyección de Flujo de Caja (1/3 de ancho) */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 flex flex-col">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h3 className="font-bold text-lg text-slate-800">Proyección Flujo de Efectivo</h3>
              <p className="text-xs text-slate-400">Modelo de liquidez semanal programado</p>
            </div>
            <span className="text-xl">📈</span>
          </div>
          
          <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 mb-5 flex justify-between items-center shadow-sm">
            <div>
              <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider mb-1">Gasto Aproximado Tarjeta / Mes</p>
              <h4 className="text-xl font-black text-indigo-900">{fmt(tarjetaMensual)}</h4>
            </div>
            <div className="bg-white p-2 rounded-lg shadow-sm border border-indigo-50">
              <span className="text-xl">💳</span>
            </div>
          </div>

          {/* Saldo Inicial Simulado */}
          <div className="bg-slate-50 border rounded-xl p-3 mb-6">
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-semibold text-slate-500 uppercase">Saldo Inicial en Caja ($):</label>
              <div>
                <input 
                  type="file" 
                  id="pdfUpload" 
                  className="hidden" 
                  accept=".pdf" 
                  onChange={handlePdfUpload} 
                />
                <label 
                  htmlFor="pdfUpload" 
                  className="cursor-pointer flex items-center gap-1 text-[10px] bg-indigo-50 text-indigo-700 font-bold px-2 py-1 rounded hover:bg-indigo-100 transition"
                >
                  <UploadCloud className="w-3 h-3" />
                  {uploadingPdf ? "Procesando IA..." : "Extraer de PDF Bancario"}
                </label>
              </div>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <DollarSign className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
                <input 
                  type="number" 
                  value={saldoSimulado}
                  onChange={(e) => setSaldoSimulado(parseFloat(e.target.value) || 0)}
                  className="w-full text-slate-700 font-bold border border-slate-200 rounded-lg py-1.5 pl-8 pr-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>
              <button
                onClick={handleUpdateSaldoSimulado}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-lg text-xs transition"
              >
                Actualizar
              </button>
            </div>
          </div>

          {/* Lista Semanal */}
          <div className="space-y-4 flex-1 overflow-y-auto max-h-[350px] pr-1">
            {projection.length === 0 ? (
              <p className="text-slate-400 text-center text-xs py-8">No hay egresos pendientes para proyectar.</p>
            ) : (
              projection.map((w, idx) => (
                <div key={idx} className="border-b border-slate-100 pb-3 last:border-0">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      Semana: {w.semana_inicio}
                    </span>
                    <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${
                      w.semaforo === "VERDE" ? "bg-emerald-100 text-emerald-800" :
                      w.semaforo === "AMARILLO" ? "bg-amber-100 text-amber-800" :
                      "bg-red-100 text-red-800"
                    }`}>
                      {w.semaforo}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1 text-[10px] text-slate-500">
                    <div>
                      <span>Inicial:</span>
                      <span className="block font-medium text-slate-700">{fmt(w.saldo_inicial)}</span>
                    </div>
                    <div>
                      <span>Egresos:</span>
                      <span className="block font-medium text-red-600">-{fmt(w.egresos)}</span>
                    </div>
                    <div>
                      <span>Saldo Final:</span>
                      <span className={`block font-bold ${w.saldo_final < 0 ? 'text-red-600' : 'text-slate-800'}`}>{fmt(w.saldo_final)}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Panel de Exportación a Excel */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
              <Download className="w-5 h-5 text-blue-600" />
              Reporte Mensual Corporativo Excel
            </h3>
            <p className="text-sm text-slate-400 mt-1">Descarga el flujo proyectado TI del mes rellenando la plantilla flujo_template.xlsx</p>
          </div>

          <div className="flex gap-3 items-center flex-wrap">
            <select
              value={exportMonth}
              onChange={(e) => setExportMonth(parseInt(e.target.value))}
              className="border border-slate-200 rounded-lg p-2 bg-white text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {monthsList.map(m => <option key={m.v} value={m.v}>{m.label}</option>)}
            </select>

            <select
              value={exportYear}
              onChange={(e) => setExportYear(parseInt(e.target.value))}
              className="border border-slate-200 rounded-lg p-2 bg-white text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 1 + i).map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>

            <button
              onClick={handleExportExcel}
              disabled={exporting}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white font-semibold text-sm px-4 py-2 rounded-lg transition"
            >
              {exporting ? "Generando..." : "Descargar Flujo Proyectado"}
            </button>
          </div>
        </div>
      </div>

      {/* CRUD Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-slate-800 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-lg">{editingId ? "Editar Compromiso de Pago" : "Registrar Compromiso de Pago"}</h3>
              <button 
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Proveedor (Obligatorio)</label>
                  <input 
                    type="text" 
                    required
                    value={formData.proveedor}
                    onChange={(e) => setFormData({ ...formData, proveedor: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg py-2 px-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g. Cisco Systems"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Monto Total MXN (Obligatorio)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    required
                    value={formData.monto_total}
                    onChange={(e) => setFormData({ ...formData, monto_total: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg py-2 px-3 text-slate-700 font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Moneda</label>
                  <select
                    value={formData.moneda}
                    onChange={(e) => setFormData({ ...formData, moneda: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg py-2 px-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="MXN">Pesos Mexicanos (MXN)</option>
                    <option value="USD">Dólares Americanos (USD)</option>
                  </select>
                </div>
                {formData.moneda === 'USD' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Tipo de Cambio</label>
                    <input 
                      type="number" 
                      step="0.0001"
                      required
                      value={formData.tipo_cambio}
                      onChange={(e) => setFormData({ ...formData, tipo_cambio: e.target.value })}
                      className="w-full border border-slate-200 rounded-lg py-2 px-3 text-slate-700 font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Cuenta Contable a Descontar</label>
                <input 
                  required 
                  list="accounts-list" 
                  placeholder="Escribe número o descripción para buscar..." 
                  className="w-full border border-slate-200 rounded-lg py-2 px-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500" 
                  value={accountSearch}
                  onChange={e => {
                    setAccountSearch(e.target.value);
                    const acc = accounts.find(a => `${a.account_number} - ${a.description}` === e.target.value);
                    if (acc) setFormData({...formData, account_id: acc.id});
                    else setFormData({...formData, account_id: ""});
                  }}
                />
                <datalist id="accounts-list">
                  {accounts.map(a => (
                    <option key={a.id} value={`${a.account_number} - ${a.description}`} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Fecha Emisión</label>
                  <input 
                    type="date" 
                    required
                    value={formData.fecha_emision}
                    onChange={(e) => setFormData({ ...formData, fecha_emision: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg py-2 px-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Fecha Vencimiento</label>
                  <input 
                    type="date" 
                    required
                    value={formData.fecha_vencimiento}
                    onChange={(e) => setFormData({ ...formData, fecha_vencimiento: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg py-2 px-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Estado de Pago</label>
                  <select
                    value={formData.estado_pago}
                    onChange={(e) => setFormData({ ...formData, estado_pago: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg py-2 px-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
                  >
                    <option value="PENDIENTE">PENDIENTE</option>
                    <option value="PROGRAMADO">PROGRAMADO</option>
                    <option value="PAGADO">PAGADO</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Método de Pago</label>
                  <select
                    value={formData.metodo_pago}
                    onChange={(e) => setFormData({ ...formData, metodo_pago: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg py-2 px-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
                  >
                    <option value="FUNDACION">FUNDACIÓN</option>
                    <option value="TARJETA">TARJETA</option>
                    <option value="TRANSFERENCIA">TRANSFERENCIA</option>
                    <option value="EFECTIVO">EFECTIVO</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl space-y-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.es_recurrente}
                    onChange={(e) => setFormData({ ...formData, es_recurrente: e.target.checked })}
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                  />
                  <span className="text-sm font-bold text-slate-700">Pago Recurrente / Suscripción</span>
                </label>
                {formData.es_recurrente && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Frecuencia</label>
                    <select
                      value={formData.frecuencia}
                      onChange={(e) => setFormData({ ...formData, frecuencia: e.target.value })}
                      className="w-full border border-slate-200 rounded-lg py-2 px-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 mb-3"
                    >
                      <option value="Mensual">Mensual</option>
                      <option value="Trimestral">Trimestral</option>
                      <option value="Semestral">Semestral</option>
                      <option value="Anual">Anual</option>
                    </select>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Fecha Límite / Término del Contrato (Opcional)</label>
                    <input 
                      type="date" 
                      value={formData.fecha_fin_recurrencia}
                      onChange={(e) => setFormData({ ...formData, fecha_fin_recurrencia: e.target.value })}
                      className="w-full border border-slate-200 rounded-lg py-2 px-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Concepto / Descripción</label>
                <textarea 
                  value={formData.concepto}
                  onChange={(e) => setFormData({ ...formData, concepto: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg py-2 px-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 h-20"
                  placeholder="Detalles sobre el pago o factura..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border rounded-lg hover:bg-slate-50 text-slate-600 font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm"
                >
                  {editingId ? "Actualizar" : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
