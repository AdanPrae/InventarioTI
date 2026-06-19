import React, { useEffect, useState } from "react";
import api from "../services/api";

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  
  // Filters
  const currentYear = new Date().getFullYear();
  const [filterYear, setFilterYear] = useState(currentYear.toString());
  const [filterMonth, setFilterMonth] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  
  // Modal State
  const [uploadFile, setUploadFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isManual, setIsManual] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [accountSearch, setAccountSearch] = useState("");
  const [verifyingId, setVerifyingId] = useState(null);
  const [form, setForm] = useState({
    expense_date: "", invoice_number: "", vendor_name: "", vendor_tax_id: "",
    concept: "", subtotal_mxn: 0, tax_mxn: 0, total_mxn: 0,
    original_currency: "MXN", exchange_rate: 1.0, is_non_deductible: false,
    account_id: "", odoo_ref: "", rfc_emisor: "", rfc_receptor: "FAM880510MV6",
    metodo_pago: "TRANSFERENCIA"
  });

  // Odoo wizard state
  const [odooMode, setOdooMode] = useState(false); // show Odoo wizard panel
  const [odooBuyers, setOdooBuyers] = useState([]);
  const [selectedBuyer, setSelectedBuyer] = useState(null);
  const [odooReqs, setOdooReqs] = useState([]);
  const [odooLoading, setOdooLoading] = useState(false);
  const [odooSearch, setOdooSearch] = useState("");

  const loadData = async () => {
    try {
      const [resExp, resAcc] = await Promise.all([
        api.get("/expenses/"),
        api.get("/expenses/accounts")
      ]);
      setExpenses(resExp.data || []);
      setAccounts(resAcc.data || []);
    } catch (err) {
      console.error("Error loading expenses", err);
    }
  };

  useEffect(() => { loadData(); }, []);

  const formatMXN = (val) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(val || 0);

  // ─── Odoo Handlers ──────────────────────────────────────────────────────────
  const handleOpenOdoo = async () => {
    setOdooMode(true);
    setOdooLoading(true);
    setSelectedBuyer(null);
    setOdooReqs([]);
    try {
      const res = await api.get("/expenses/odoo/buyers");
      setOdooBuyers(res.data || []);
    } catch (e) {
      alert("No se pudo conectar con Odoo. Verifica la conexión.");
      setOdooMode(false);
    } finally {
      setOdooLoading(false);
    }
  };

  const handleSelectBuyer = async (buyer) => {
    setSelectedBuyer(buyer);
    setOdooLoading(true);
    setOdooReqs([]);
    setOdooSearch("");
    try {
      const res = await api.get(`/expenses/odoo/requisitions/${buyer.id}`);
      setOdooReqs(res.data || []);
    } catch (e) {
      alert("Error cargando requisiciones de Odoo.");
    } finally {
      setOdooLoading(false);
    }
  };

  const handleImportRequisition = async (req) => {
    // Try to match account number to our local accounts
    let matchedAccountId = "";
    let matchedAccountSearch = "";
    if (req.account_number) {
      const found = accounts.find(a => a.account_number === req.account_number);
      if (found) {
        matchedAccountId = found.id;
        matchedAccountSearch = `${found.account_number} - ${found.description}`;
      }
    }

    setForm(prev => ({
      ...prev,
      expense_date: req.date_approve || new Date().toISOString().split('T')[0],
      invoice_number: req.invoice_number || "",
      vendor_name: req.partner_name || "",
      vendor_tax_id: "",
      rfc_receptor: "FAM880510MV6",
      concept: req.concepto || "",
      total_mxn: req.amount_total || 0,
      account_id: matchedAccountId,
      odoo_ref: req.name,
    }));
    if (matchedAccountSearch) setAccountSearch(matchedAccountSearch);
    setOdooMode(false);
    setIsManual(true);
  };
  // ─────────────────────────────────────────────────────────────────────────────

  // ─── SAT Verification Handlers ─────────────────────────────────────────────
  const handleVerifySAT = async (expenseId) => {
    setVerifyingId(expenseId);
    try {
      const res = await api.post(`/expenses/verify/${expenseId}`);
      loadData();
      const status = res.data.sat_status;
      if (status === 'Vigente') {
        alert(`✅ Factura VIGENTE ante el SAT.\n${res.data.sat_status_detail}`);
      } else if (status === 'Cancelado') {
        alert(`❌ Factura CANCELADA ante el SAT.\n${res.data.sat_status_detail}`);
      } else {
        alert(`⚠️ Estado: ${status}\n${res.data.sat_status_detail}`);
      }
    } catch (err) {
      alert(err?.response?.data?.detail || "Error verificando con el SAT.");
    } finally {
      setVerifyingId(null);
    }
  };

  const handleUploadXml = async (expenseId) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.xml';
    input.onchange = async (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      const formData = new FormData();
      formData.append('file', file);
      try {
        await api.post(`/expenses/save-xml/${expenseId}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        loadData();
        alert('XML guardado. Ahora puedes verificar la factura ante el SAT.');
      } catch (err) {
        alert(err?.response?.data?.detail || 'Error guardando XML.');
      }
    };
    input.click();
  };

  const handleDownloadVerificationPDF = (expenseId) => {
    const host = window.location.hostname;
    window.open(`http://${host}:8001/expenses/verification-pdf/${expenseId}`, '_blank');
  };
  // ─────────────────────────────────────────────────────────────────────────────
  const handleReconciliationUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setLoading(true);
    const formData = new FormData();
    formData.append("file", file);
    
    try {
      const res = await api.post("/expenses/upload-card-reconciliation", formData);
      alert(res.data.message);
      if (res.data.no_encontrados && res.data.no_encontrados.length > 0) {
        console.warn("Gastos de tarjeta no encontrados en sistema:", res.data.no_encontrados);
        alert(`Ojo: Hubo ${res.data.no_encontrados.length} gastos que no se pudieron cruzar. Revisa la consola para más detalles o captúralos manualmente.`);
      }
      loadData();
    } catch (err) {
      alert(err.response?.data?.detail || "Error subiendo archivo de conciliación");
    } finally {
      setLoading(false);
      e.target.value = null; // reset input
    }
  };

  const handleFileUpload = async () => {
    if (!uploadFile) return alert("Selecciona un archivo XML o PDF");
    const formData = new FormData();
    formData.append("file", uploadFile);
    
    setLoading(true);
    try {
      const endpoint = uploadFile.name.toLowerCase().endsWith('.pdf') ? "/expenses/upload-pdf" : "/expenses/upload-xml";
      const res = await api.post(endpoint, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      const data = res.data.data;
      
      let rate = data.exchange_rate || 1.0;
      if (data.currency === "USD") {
        try {
          const rateRes = await api.get(`/expenses/exchange-rate?date=${data.date}`);
          rate = rateRes.data.rate;
        } catch(e) {}
      }
      
      setForm({
        ...form,
        expense_date: data.date || "",
        invoice_number: data.invoice_number || "",
        vendor_name: data.vendor_name || "",
        vendor_tax_id: data.vendor_tax_id || "",
        rfc_emisor: data.rfc_emisor || data.vendor_tax_id || "",
        rfc_receptor: data.rfc_receptor || "",
        concept: data.concept || "",
        total_mxn: data.currency === "USD" ? data.total * rate : data.total,
        original_currency: data.currency,
        exchange_rate: rate,
        is_non_deductible: !data.invoice_number
      });
      setIsManual(true);
    } catch (err) {
      alert("Error procesando archivo. Si el PDF no se lee bien, ingrésalo manualmente.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    if (!form.account_id) return alert("Debes seleccionar una cuenta contable");
    if (!form.expense_date || !form.concept || !form.total_mxn) return alert("Faltan datos obligatorios");
    
    setLoading(true);
    try {
      let newId = editingId;
      if (editingId) {
        await api.put(`/expenses/${editingId}`, form);
      } else {
        const res = await api.post("/expenses/", form);
        newId = res.data?.id;
      }
      // Auto-upload XML if available
      if (uploadFile && uploadFile.name.toLowerCase().endsWith('.xml') && newId) {
        const xmlFormData = new FormData();
        xmlFormData.append('file', uploadFile);
        try {
          await api.post(`/expenses/save-xml/${newId}`, xmlFormData, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });
        } catch (xmlErr) {
          console.warn("XML save failed, expense was still created:", xmlErr);
        }
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      alert("Error guardando el gasto.");
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (id, field, value) => {
    try {
      await api.patch(`/expenses/${id}/status`, { [field]: value === "true" });
      loadData();
    } catch (err) {
      alert("Error actualizando estado.");
    }
  };

  const handleDelete = async (id, concept) => {
    if (!window.confirm(`¿Seguro que deseas eliminar el gasto: ${concept}? Esto restaurará el saldo en el presupuesto.`)) return;
    try {
      await api.delete(`/expenses/${id}`);
      loadData();
    } catch (err) {
      alert("Error eliminando gasto.");
    }
  };

  const openNewModal = () => {
    setForm({
      expense_date: new Date().toISOString().split('T')[0], invoice_number: "", vendor_name: "", vendor_tax_id: "",
      concept: "", subtotal_mxn: 0, tax_mxn: 0, total_mxn: 0,
      original_currency: "MXN", exchange_rate: 1.0, is_non_deductible: false, account_id: "", odoo_ref: "",
      rfc_emisor: "", rfc_receptor: "FAM880510MV6", metodo_pago: "TRANSFERENCIA"
    });
    setEditingId(null);
    setAccountSearch("");
    setUploadFile(null);
    setIsManual(false);
    setOdooMode(false);
    setOdooReqs([]);
    setSelectedBuyer(null);
    setOdooSearch("");
    setModalOpen(true);
  };

  const openEditModal = (exp) => {
    setForm({
      expense_date: exp.expense_date, invoice_number: exp.invoice_number || "", 
      vendor_name: exp.vendor_name, vendor_tax_id: exp.vendor_tax_id || "",
      concept: exp.concept, subtotal_mxn: exp.subtotal_mxn, tax_mxn: exp.tax_mxn, 
      total_mxn: exp.total_mxn, original_currency: exp.original_currency, 
      exchange_rate: exp.exchange_rate, is_non_deductible: exp.is_non_deductible, 
      account_id: exp.account_id, metodo_pago: exp.metodo_pago || "TRANSFERENCIA"
    });
    setEditingId(exp.id);
    setAccountSearch(`${exp.account_number} - ${exp.account_description}`);
    setIsManual(true);
    setModalOpen(true);
  };

  const filteredExpenses = expenses.filter(exp => {
    const d = new Date(exp.expense_date);
    if (filterYear !== "ALL" && d.getUTCFullYear().toString() !== filterYear) return false;
    if (filterMonth !== "ALL" && (d.getUTCMonth() + 1).toString() !== filterMonth) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const match = (
        (exp.vendor_name || "").toLowerCase().includes(q) ||
        (exp.invoice_number || "").toLowerCase().includes(q) ||
        (exp.concept || "").toLowerCase().includes(q) ||
        (exp.account_description || "").toLowerCase().includes(q) ||
        (exp.account_number || "").toLowerCase().includes(q) ||
        (exp.expense_date || "").includes(q)
      );
      if (!match) return false;
    }
    return true;
  });

  const groupedExpenses = filteredExpenses.reduce((acc, exp) => {
    const d = new Date(exp.expense_date);
    const monthYear = d.toLocaleString('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).toUpperCase();
    if (!acc[monthYear]) acc[monthYear] = [];
    acc[monthYear].push(exp);
    return acc;
  }, {});
  
  const yearsList = Array.from({length: 10}, (_, i) => currentYear - 2 + i);

  const handleSelect = (id) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(x => x !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleSelectAll = (monthExps) => {
    const ids = monthExps.map(e => e.id);
    const allSelected = ids.every(id => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds(selectedIds.filter(id => !ids.includes(id)));
    } else {
      const newIds = new Set([...selectedIds, ...ids]);
      setSelectedIds(Array.from(newIds));
    }
  };

  const handleExport = () => {
    if (selectedIds.length === 0) return alert("Selecciona al menos un gasto para exportar");
    window.open(`http://${window.location.hostname}:8001/expenses/export?ids=${selectedIds.join(',')}`);
  };

  return (
    <div className="p-8 min-h-screen bg-slate-50">
      {/* Header and Filters */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">Control de Gastos</h1>
            <p className="text-slate-500 mt-1">Gestión y registro de facturas</p>
          </div>
          <div className="flex gap-3">
            <div>
              <input type="file" id="recUpload" accept=".xls,.xlsx" className="hidden" onChange={handleReconciliationUpload} />
              <label htmlFor="recUpload" className="px-5 py-2.5 bg-emerald-600 text-white font-medium rounded-xl hover:bg-emerald-700 shadow-sm flex items-center gap-2 cursor-pointer transition-colors" title="Sube el archivo Excel del estado de cuenta de la tarjeta corporativa">
                <span className="text-lg">💳</span> Conciliar Tarjeta
              </label>
            </div>
            <button onClick={handleExport} disabled={selectedIds.length === 0} className="px-5 py-2.5 bg-green-600 text-white font-medium rounded-xl hover:bg-green-700 shadow-sm transition-colors disabled:opacity-50">
              📊 Exportar Rembolso PRAE ({selectedIds.length})
            </button>
            <button onClick={handleOpenOdoo} className="px-5 py-2.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 shadow-sm flex items-center gap-2 transition-colors">
              <span className="text-lg">☁️</span> Importar de Odoo
            </button>
            <button onClick={openNewModal} className="px-5 py-2.5 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 shadow-sm flex items-center gap-2 transition-colors">
              <span className="text-lg">➕</span> Nuevo Gasto
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
          <div className="col-span-1 md:col-span-2 relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg className="h-5 w-5 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" /></svg>
            </div>
            <input
              type="text"
              placeholder="Buscar por proveedor, factura, cuenta, fecha..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border-2 border-slate-200 rounded-lg text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
            />
          </div>
          <select 
            value={filterYear} 
            onChange={e => setFilterYear(e.target.value)}
            className="w-full px-3 py-2 border-2 border-slate-200 rounded-lg text-sm bg-white focus:border-blue-500 outline-none"
          >
            <option value="ALL">Todos los años</option>
            {yearsList.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <select 
            value={filterMonth} 
            onChange={e => setFilterMonth(e.target.value)}
            className="w-full px-3 py-2 border-2 border-slate-200 rounded-lg text-sm bg-white focus:border-blue-500 outline-none"
          >
            <option value="ALL">Todos los meses</option>
            {[1,2,3,4,5,6,7,8,9,10,11,12].map(m => (
              <option key={m} value={m}>{new Date(2000, m-1).toLocaleString('es-ES', {month: 'long'}).toUpperCase()}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-800 text-white font-semibold">
            <tr>
              <th className="p-4 w-12 text-center">✅</th>
              <th className="p-4">Fecha</th>
              <th className="p-4">Factura</th>
              <th className="p-4">Proveedor / Concepto</th>
              <th className="p-4">Cuenta Afectada</th>
              <th className="p-4 text-right">Total MXN</th>
              <th className="p-4 text-center">SAT</th>
              <th className="p-4 text-center">Comprobación</th>
              <th className="p-4 text-center">Pago</th>
              <th className="p-4 text-center">No Deduc.</th>
              <th className="p-4 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {expenses.length === 0 ? (
              <tr><td colSpan="9" className="p-8 text-center text-slate-500">No hay gastos registrados.</td></tr>
            ) : (
              Object.entries(groupedExpenses).map(([month, exps]) => (
                <React.Fragment key={month}>
                  <tr className="bg-slate-200">
                    <td className="p-2 px-4 text-center">
                      <input type="checkbox" className="w-4 h-4 cursor-pointer" onChange={() => handleSelectAll(exps)} checked={exps.every(e => selectedIds.includes(e.id))} />
                    </td>
                    <td colSpan="8" className="p-2 px-4 font-bold text-slate-700 text-xs tracking-wider">{month}</td>
                  </tr>
                  {exps.map(e => (
                    <tr key={e.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.includes(e.id) ? 'bg-blue-50/50' : ''}`}>
                      <td className="p-4 text-center">
                        <input type="checkbox" className="w-4 h-4 cursor-pointer" checked={selectedIds.includes(e.id)} onChange={() => handleSelect(e.id)} />
                      </td>
                      <td className="p-4">{e.expense_date}</td>
                      <td className="p-4 font-mono text-xs">{e.invoice_number || "S/F"}</td>
                      <td className="p-4">
                        <p className="font-semibold text-slate-800">{e.vendor_name}</p>
                        <p className="text-xs text-slate-500 truncate max-w-xs" title={e.concept}>{e.concept}</p>
                      </td>
                      <td className="p-4">
                        <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs font-mono">{e.account_number}</span>
                      </td>
                      <td className="p-4 text-right font-bold text-slate-800">{formatMXN(e.total_mxn)}</td>
                      <td className="p-4 text-center">
                        {e.sat_status === 'Vigente' ? (
                          <div className="flex items-center justify-center gap-1">
                            <span className="text-green-500 text-lg" title={`${e.sat_status_detail}\nEFOS: ${e.sat_efos || 'N/A'}`}>✅</span>
                            {e.xml_file_path && (
                              <button onClick={() => handleDownloadVerificationPDF(e.id)} className="text-blue-500 hover:text-blue-700 text-xs" title="Descargar comprobante PDF">
                                📄
                              </button>
                            )}
                          </div>
                        ) : e.sat_status === 'Cancelado' ? (
                          <span className="text-red-500 text-lg" title={e.sat_status_detail}>❌</span>
                        ) : e.sat_status === 'No Encontrado' ? (
                          <span className="text-orange-500 text-lg" title={e.sat_status_detail}>⚠️</span>
                        ) : e.invoice_number && e.invoice_number.length > 30 ? (
                          <button onClick={() => handleVerifySAT(e.id)} disabled={verifyingId === e.id}
                            className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded-lg text-xs font-medium hover:bg-indigo-200 disabled:opacity-50" title="Verificar ante el SAT">
                            {verifyingId === e.id ? '...' : '🔍 Verificar'}
                          </button>
                        ) : (
                          <button onClick={() => handleUploadXml(e.id)}
                            className="px-2 py-1 bg-slate-100 text-slate-500 rounded-lg text-xs hover:bg-slate-200" title="Subir XML para verificar">
                            📂 XML
                          </button>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        <select 
                          value={e.is_verified ? "true" : "false"}
                          onChange={(ev) => handleStatusChange(e.id, 'is_verified', ev.target.value)}
                          className={`text-xs font-bold rounded-lg px-2 py-1 outline-none cursor-pointer border ${e.is_verified ? 'bg-green-100 text-green-700 border-green-200' : 'bg-red-100 text-red-700 border-red-200'}`}
                        >
                          <option value="true" className="bg-white text-green-700">COMPROBADO</option>
                          <option value="false" className="bg-white text-red-700">NO COMPROBADO</option>
                        </select>
                      </td>
                      <td className="p-4 text-center">
                        <select 
                          value={e.is_paid ? "true" : "false"}
                          onChange={(ev) => handleStatusChange(e.id, 'is_paid', ev.target.value)}
                          className={`text-xs font-bold rounded-lg px-2 py-1 outline-none cursor-pointer border ${e.is_paid ? 'bg-green-100 text-green-700 border-green-200' : 'bg-red-100 text-red-700 border-red-200'}`}
                        >
                          <option value="true" className="bg-white text-green-700">PAGADO</option>
                          <option value="false" className="bg-white text-red-700">NO PAGADO</option>
                        </select>
                      </td>
                      <td className="p-4 text-center">
                        {e.is_non_deductible ? <span className="text-red-500 font-bold" title={`Penalización: ${formatMXN(e.tax_penalty_amount)}`}>SÍ</span> : <span className="text-slate-400">NO</span>}
                      </td>
                      <td className="p-4 text-center flex justify-center gap-2">
                        <button onClick={() => openEditModal(e)} className="text-blue-500 hover:text-blue-700">✏️</button>
                        <button onClick={() => handleDelete(e.id, e.concept)} className="text-red-500 hover:text-red-700">🗑️</button>
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
              <h3 className="text-xl font-bold text-slate-800">{editingId ? "Editar Gasto" : "Registrar Nuevo Gasto"}</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-red-500 text-2xl font-bold">&times;</button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              {!isManual && !odooMode ? (
                <div className="space-y-4 py-4">
                  <h4 className="text-center text-lg font-semibold text-slate-700 mb-6">¿Cómo deseas registrar el gasto?
                  </h4>
                  {/* Option 1: XML/PDF */}
                  <div className="border-2 border-dashed border-slate-200 rounded-2xl p-5">
                    <p className="text-sm font-bold text-slate-600 mb-3">📄 Subir Factura (XML o PDF)</p>
                    <p className="text-xs text-slate-500 mb-4">El sistema extraerá automáticamente la fecha, totales y el tipo de cambio si está en USD.</p>
                    <input type="file" accept=".xml,.pdf" onChange={(e) => setUploadFile(e.target.files[0])} className="mb-3 block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
                    <button onClick={handleFileUpload} disabled={loading || !uploadFile} className="px-5 py-2 bg-blue-600 text-white rounded-full font-medium hover:bg-blue-700 disabled:opacity-40 text-sm">
                      {loading ? "Procesando..." : "Extraer datos del archivo"}
                    </button>
                  </div>
                  {/* Option 2: Odoo */}
                  <div className="border-2 border-purple-200 bg-purple-50 rounded-2xl p-5">
                    <p className="text-sm font-bold text-purple-700 mb-2">🟣 Importar Requisición de Odoo</p>
                    <p className="text-xs text-purple-600 mb-4">Conecta con Odoo 16 y selecciona una Requisición de Compra para importar los datos automáticamente.</p>
                    <button onClick={handleOpenOdoo} disabled={odooLoading} className="px-5 py-2 bg-purple-600 text-white rounded-full font-medium hover:bg-purple-700 disabled:opacity-50 text-sm">
                      {odooLoading ? "Conectando con Odoo..." : "🔗 Conectar con Odoo"}
                    </button>
                  </div>
                  {/* Option 3: Manual */}
                  <div className="text-center pt-2">
                    <button onClick={() => setIsManual(true)} className="text-slate-400 hover:text-slate-700 text-sm underline">
                      O ingresar manualmente
                    </button>
                  </div>
                </div>
              ) : odooMode ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 mb-4">
                    <button onClick={() => { setOdooMode(false); setSelectedBuyer(null); setOdooReqs([]); }} className="text-slate-400 hover:text-slate-700 text-sm">← Volver</button>
                    <h4 className="text-base font-bold text-purple-700">🟣 Importar de Odoo</h4>
                  </div>

                  {!selectedBuyer ? (
                    <div>
                      <p className="text-sm text-slate-500 mb-3">Selecciona el comprador cuyas requisiciones deseas ver:</p>
                      {odooLoading ? (
                        <p className="text-center text-slate-400 py-6">Cargando compradores...</p>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto">
                          {odooBuyers.map(b => (
                            <button key={b.id} onClick={() => handleSelectBuyer(b)}
                              className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 hover:border-purple-400 hover:bg-purple-50 transition-all text-sm font-medium text-slate-700">
                              👤 {b.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <button onClick={() => { setSelectedBuyer(null); setOdooReqs([]); }} className="text-xs text-purple-600 underline">← Cambiar comprador</button>
                        <span className="text-xs text-slate-500">Comprador: <strong>{selectedBuyer.name}</strong></span>
                      </div>
                      <p className="text-xs text-slate-500 mb-2">Selecciona la requisición que deseas importar:</p>
                      <input 
                        type="text" 
                        placeholder="Buscar por proveedor, referencia o concepto..."
                        className="w-full border border-slate-300 rounded-lg p-2 mb-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                        value={odooSearch}
                        onChange={(e) => setOdooSearch(e.target.value)}
                      />
                      {odooLoading ? (
                        <p className="text-center text-slate-400 py-6">Cargando requisiciones...</p>
                      ) : odooReqs.length === 0 ? (
                        <p className="text-center text-slate-400 py-6">Sin requisiciones aprobadas para este comprador.</p>
                      ) : (
                        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                          {odooReqs.filter(req => 
                            (req.name || "").toLowerCase().includes(odooSearch.toLowerCase()) || 
                            (req.partner_name || "").toLowerCase().includes(odooSearch.toLowerCase()) || 
                            (req.concepto || "").toLowerCase().includes(odooSearch.toLowerCase())
                          ).map(req => (
                            <button key={req.odoo_id} onClick={() => handleImportRequisition(req)}
                              className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-purple-400 hover:bg-purple-50 transition-all">
                              <div className="flex justify-between items-center">
                                <span className="font-bold text-sm text-purple-700">{req.name}</span>
                                <span className="text-sm font-bold text-slate-800">${req.amount_total?.toLocaleString('es-MX', {minimumFractionDigits: 2})}</span>
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">{req.partner_name} &bull; {req.date_approve}</div>
                              {req.concepto && <div className="text-xs text-slate-600 mt-1 truncate">{req.concepto}</div>}
                              {req.account_number && <div className="text-xs font-mono text-emerald-600 mt-0.5">📊 {req.account_number}</div>}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (

              <form onSubmit={handleSaveExpense} className="space-y-4">
                  {form.odoo_ref && (
                    <div className="flex items-center gap-2 bg-purple-50 border border-purple-200 rounded-xl px-4 py-2 text-sm">
                      <span className="text-purple-500">🟣</span>
                      <span className="text-purple-700 font-medium">Importado de Odoo:</span>
                      <span className="font-bold text-purple-900 font-mono">{form.odoo_ref}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Fecha</label>
                      <input type="date" required className="w-full border p-2 rounded-lg" value={form.expense_date} onChange={e => setForm({...form, expense_date: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Folio Factura</label>
                      <input type="text" placeholder="Ej. A105 o UUID" className="w-full border p-2 rounded-lg" value={form.invoice_number} onChange={e => setForm({...form, invoice_number: e.target.value})} />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Proveedor (Razón Social)</label>
                      <input type="text" required className="w-full border p-2 rounded-lg" value={form.vendor_name} onChange={e => setForm({...form, vendor_name: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">RFC</label>
                      <input type="text" className="w-full border p-2 rounded-lg" value={form.vendor_tax_id} onChange={e => setForm({...form, vendor_tax_id: e.target.value})} />
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Concepto Completo</label>
                    <textarea required className="w-full border p-2 rounded-lg" rows="2" value={form.concept} onChange={e => setForm({...form, concept: e.target.value})}></textarea>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Total MXN</label>
                      <input type="number" step="0.01" required className="w-full border p-2 rounded-lg font-bold text-blue-700" value={form.total_mxn} onChange={e => setForm({...form, total_mxn: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Moneda Original</label>
                      <select className="w-full border p-2 rounded-lg" value={form.original_currency} onChange={e => setForm({...form, original_currency: e.target.value})}>
                        <option value="MXN">MXN</option>
                        <option value="USD">USD</option>
                        <option value="EUR">EUR</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Método de Pago</label>
                      <select className="w-full border p-2 rounded-lg" value={form.metodo_pago} onChange={e => setForm({...form, metodo_pago: e.target.value})}>
                        <option value="TRANSFERENCIA">TRANSFERENCIA</option>
                        <option value="TARJETA">TARJETA EMPRESARIAL</option>
                        <option value="EFECTIVO">EFECTIVO</option>
                        <option value="FUNDACION">FUNDACIÓN</option>
                      </select>
                    </div>
                    <div className="flex items-center pt-5">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" className="w-5 h-5 text-red-500 rounded focus:ring-red-500" checked={form.is_non_deductible} onChange={e => setForm({...form, is_non_deductible: e.target.checked})} />
                        <span className="text-sm font-bold text-red-600">Gasto No Deducible (+35%)</span>
                      </label>
                    </div>
                  </div>

                  <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                    <label className="block text-xs font-bold text-blue-800 uppercase mb-2">Cuenta Contable a Descontar</label>
                    <input 
                      required 
                      list="accounts-list" 
                      placeholder="Escribe número o descripción para buscar..." 
                      className="w-full border border-blue-200 p-3 rounded-lg bg-white shadow-sm" 
                      value={accountSearch}
                      onChange={e => {
                        setAccountSearch(e.target.value);
                        const acc = accounts.find(a => `${a.account_number} - ${a.description}` === e.target.value);
                        if (acc) setForm({...form, account_id: acc.id});
                        else setForm({...form, account_id: ""});
                      }}
                    />
                    <datalist id="accounts-list">
                      {accounts.map(a => (
                        <option key={a.id} value={`${a.account_number} - ${a.description}`} />
                      ))}
                    </datalist>
                    <p className="text-xs text-blue-600 mt-2">
                      {form.is_non_deductible 
                        ? "⚠️ El total se descontará de esta cuenta, pero la PENALIZACIÓN del 35% se descontará automáticamente de la cuenta de NO DEDUCIBLES (620-006-012-002-000-000)." 
                        : "El total se descontará automáticamente del presupuesto 2026 de esta cuenta."}
                    </p>
                  </div>
                  
                  <div className="pt-4 border-t flex justify-end gap-3">
                    <button type="button" onClick={() => { setIsManual(false); setOdooMode(false); }} className="px-4 py-2 text-slate-500 hover:bg-slate-100 rounded-lg">Volver</button>
                    <button type="submit" disabled={loading} className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow-lg shadow-blue-500/30">
                      Guardar Gasto y Aplicar
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}