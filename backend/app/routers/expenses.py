from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import FileResponse
from sqlalchemy import text
from sqlalchemy.orm import Session
import xml.etree.ElementTree as ET
import os
import requests
import pdfplumber
import re
import json
from datetime import datetime
import google.generativeai as genai
import openpyxl
from copy import copy
from lxml import etree as lxml_etree
import pandas as pd
import io

import xmlrpc.client
import html
import html.parser
from app.database import get_db

genai.configure(api_key="AIzaSyDLxwTaN8TcbOBX6N2fxf9si8X9Z-KwBOs")

# ── Odoo Connection Config ──────────────────────────────────────────────────
ODOO_URL      = 'https://proyectoroberto.odoo.com'
ODOO_DB       = 'mit-mut-prae2-proyecto-roberto-2557001'
ODOO_USER     = 'adan.zavala@proyectoroberto.org.mx'
ODOO_PASSWORD = 'ocRAZB1077'

def _odoo_connect():
    common = xmlrpc.client.ServerProxy(f'{ODOO_URL}/xmlrpc/2/common')
    uid = common.authenticate(ODOO_DB, ODOO_USER, ODOO_PASSWORD, {})
    if not uid:
        raise HTTPException(status_code=401, detail="No se pudo autenticar con Odoo.")
    models = xmlrpc.client.ServerProxy(f'{ODOO_URL}/xmlrpc/2/object')
    return uid, models

RFC_RECEPTOR_FUNDACION = "FAM880510MV6"


def _parse_notes_html(html_text: str) -> dict:
    """Extract CONCEPTO, NUMERO CTA, and invoice number from the Odoo notes HTML table."""
    import re as _re
    result = {"concepto": "", "account_number": "", "invoice_number": ""}
    if not html_text:
        return result

    # Strip HTML tags
    clean = _re.sub(r'<[^>]+>', ' ', html_text)
    clean = html.unescape(clean)
    clean = ' '.join(clean.split())  # collapse whitespace

    # Extract raw CONCEPTO text
    m = _re.search(r'CONCEPTO[:\s]*(.*?)(?:CENTRO DE COSTOS|AREA|NUMERO CTA|$)', clean, _re.IGNORECASE)
    raw_concepto = m.group(1).strip() if m else ""

    # Extract invoice number like FACT-XXXXXXXX, FACT XXXXXXXX or FACT - XXXXXXXX
    m_fact = _re.search(r'FACT[\s\-]*([A-Z0-9]{8})', raw_concepto, _re.IGNORECASE)
    if m_fact:
        result["invoice_number"] = f"FACT-{m_fact.group(1).upper()}"
        # The concepto is everything AFTER the FACT portion
        after_fact = raw_concepto[m_fact.end():].strip()
        # Remove trailing hyphens or colons just in case
        after_fact = _re.sub(r'^[\s\-:]+', '', after_fact)
        result["concepto"] = after_fact if after_fact else raw_concepto
    else:
        result["concepto"] = raw_concepto

    # Extract account number pattern like 620-006-002-001-000-000
    m_cta = _re.search(r'(\d{3}-\d{3}-\d{3}-\d{3}-\d{3}-\d{3})', clean)
    if m_cta:
        result["account_number"] = m_cta.group(1).strip()

    return result

router = APIRouter(prefix="/expenses", tags=["Expenses"])

# ── Odoo Endpoints ──────────────────────────────────────────────────────────

@router.get("/odoo/buyers")
def get_odoo_buyers():
    """Return list of unique buyers (user_id) that have purchase orders in Odoo."""
    try:
        uid, models = _odoo_connect()
        orders = models.execute_kw(
            ODOO_DB, uid, ODOO_PASSWORD, 'purchase.order', 'search_read',
            [[]], {'fields': ['user_id'], 'limit': 1000}
        )
        seen = {}
        for o in orders:
            if o.get('user_id'):
                bid, bname = o['user_id']
                seen[bid] = bname
        return sorted([{"id": k, "name": v} for k, v in seen.items()], key=lambda x: x["name"])
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error Odoo: {str(e)}")

@router.get("/odoo/requisitions/{user_id}")
def get_odoo_requisitions(user_id: int):
    """Return purchase orders (requisitions) for a given buyer."""
    try:
        uid, models = _odoo_connect()
        orders = models.execute_kw(
            ODOO_DB, uid, ODOO_PASSWORD, 'purchase.order', 'search_read',
            [[['user_id', '=', user_id]]],
            {'fields': ['name', 'date_approve', 'partner_id', 'amount_total', 'notes'], 'order': 'date_approve desc', 'limit': 200}
        )
        result = []
        for o in orders:
            parsed = _parse_notes_html(o.get('notes', ''))
            result.append({
                "odoo_id": o['id'],
                "name": o['name'],
                "date_approve": (o.get('date_approve') or '')[:10],  # YYYY-MM-DD
                "partner_name": o['partner_id'][1] if o.get('partner_id') else '',
                "amount_total": o.get('amount_total', 0),
                "concepto": parsed["concepto"],
                "account_number": parsed["account_number"],
                "invoice_number": parsed["invoice_number"],
            })
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error Odoo: {str(e)}")


@router.post("/upload-xml")
async def upload_cfdi_xml(file: UploadFile = File(...)):
    if not file.filename.endswith('.xml'):
        raise HTTPException(status_code=400, detail="El archivo debe ser un XML.")
        
    content = await file.read()
    
    try:
        # Parsear XML (Manejo de Namespaces del SAT)
        root = ET.fromstring(content)
        
        # Encontrar el namespace exacto del CFDI (puede ser v3.3 o v4.0)
        ns = ""
        if "http://www.sat.gob.mx/cfd/4" in root.tag:
            ns = "{http://www.sat.gob.mx/cfd/4}"
        elif "http://www.sat.gob.mx/cfd/3" in root.tag:
            ns = "{http://www.sat.gob.mx/cfd/3}"
            
        tfd_ns = "{http://www.sat.gob.mx/TimbreFiscalDigital}"
            
        fecha = root.attrib.get('Fecha', '')
        if fecha:
            fecha = fecha.split('T')[0] # Quedarse solo con YYYY-MM-DD
            
        total = float(root.attrib.get('Total', 0))
        moneda = root.attrib.get('Moneda', 'MXN')
        tipo_cambio = float(root.attrib.get('TipoCambio', 1.0))
        
        emisor = root.find(f"{ns}Emisor")
        proveedor_rfc = emisor.attrib.get('Rfc', '') if emisor is not None else ''
        proveedor_nombre = emisor.attrib.get('Nombre', '') if emisor is not None else ''
        
        conceptos = root.find(f"{ns}Conceptos")
        conceptos_desc = []
        if conceptos is not None:
            for c in conceptos.findall(f"{ns}Concepto"):
                conceptos_desc.append(c.attrib.get('Descripcion', ''))
        
        concepto_final = " | ".join(conceptos_desc)
        
        # Buscar UUID
        uuid = ""
        complemento = root.find(f"{ns}Complemento")
        if complemento is not None:
            tfd = complemento.find(f"{tfd_ns}TimbreFiscalDigital")
            if tfd is not None:
                uuid = tfd.attrib.get('UUID', '')

        receptor = root.find(f"{ns}Receptor")
        receptor_rfc = receptor.attrib.get('Rfc', '') if receptor is not None else ''

        # Sello (last 8 chars for verification)
        sello = root.attrib.get('Sello', '')
                
        return {
            "success": True,
            "data": {
                "date": fecha,
                "invoice_number": uuid,
                "vendor_name": proveedor_nombre,
                "vendor_tax_id": proveedor_rfc,
                "rfc_emisor": proveedor_rfc,
                "rfc_receptor": receptor_rfc or RFC_RECEPTOR_FUNDACION,
                "concept": concepto_final,
                "total": total,
                "currency": moneda,
                "exchange_rate": tipo_cambio
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error leyendo XML: {str(e)}")


@router.post("/save-xml/{expense_id}")
async def save_xml_file(expense_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    """Save the uploaded XML file to disk and link it to an expense."""
    if not file.filename.endswith('.xml'):
        raise HTTPException(status_code=400, detail="El archivo debe ser un XML.")

    content = await file.read()
    xml_dir = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))),
        "data", "xml_facturas"
    )
    os.makedirs(xml_dir, exist_ok=True)

    filename = f"expense_{expense_id}_{file.filename}"
    filepath = os.path.join(xml_dir, filename)
    with open(filepath, 'wb') as f:
        f.write(content)

    # Also extract RFCs and UUID from the XML in case they're missing
    uuid_verif = ""
    try:
        root = ET.fromstring(content)
        ns = ""
        if "http://www.sat.gob.mx/cfd/4" in root.tag:
            ns = "{http://www.sat.gob.mx/cfd/4}"
        elif "http://www.sat.gob.mx/cfd/3" in root.tag:
            ns = "{http://www.sat.gob.mx/cfd/3}"
            
        tfd_ns = "{http://www.sat.gob.mx/TimbreFiscalDigital}"

        emisor = root.find(f"{ns}Emisor")
        rfc_emisor = emisor.attrib.get('Rfc', '') if emisor is not None else ''
        receptor = root.find(f"{ns}Receptor")
        rfc_receptor = receptor.attrib.get('Rfc', '') if receptor is not None else ''
        
        # Extraer UUID
        complemento = root.find(f"{ns}Complemento")
        if complemento is not None:
            tfd = complemento.find(f"{tfd_ns}TimbreFiscalDigital")
            if tfd is not None:
                uuid_val = tfd.attrib.get('UUID', '')
                if uuid_val:
                    uuid_verif = f"VERIFICACION_{uuid_val[:8].upper()}"
    except Exception:
        rfc_emisor = ''
        rfc_receptor = ''

    db.execute(
        text("""
            UPDATE itam.expenses 
            SET xml_file_path = :path, 
                rfc_emisor = COALESCE(NULLIF(:rfc_e, ''), rfc_emisor), 
                rfc_receptor = COALESCE(NULLIF(:rfc_r, ''), rfc_receptor),
                invoice_number = COALESCE(NULLIF(invoice_number, ''), NULLIF(:uuid_verif, ''))
            WHERE id = :id
        """),
        {"path": filepath, "rfc_e": rfc_emisor, "rfc_r": rfc_receptor, "uuid_verif": uuid_verif, "id": expense_id}
    )
    db.commit()

    return {"success": True, "message": "XML guardado y vinculado al gasto.", "xml_path": filepath}


# ── SAT Verification ────────────────────────────────────────────────────────
def _consultar_sat(rfc_emisor: str, rfc_receptor: str, total: str, uuid: str) -> dict:
    """Call the SAT ConsultaCFDI public SOAP service to verify a CFDI."""
    template = (
        '<Envelope xmlns="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tem="http://tempuri.org/">'
        '<Body><tem:Consulta><tem:expresionImpresa>'
        f'<![CDATA[?re={rfc_emisor}&rr={rfc_receptor}&tt={total}&id={uuid}]]>'
        '</tem:expresionImpresa></tem:Consulta></Body></Envelope>'
    )
    res = requests.post(
        'https://consultaqr.facturaelectronica.sat.gob.mx/ConsultaCFDIService.svc',
        data=template,
        headers={
            'Content-Type': 'text/xml; charset=utf-8',
            'SOAPAction': 'http://tempuri.org/IConsultaCFDIService/Consulta'
        },
        timeout=15
    )
    if res.status_code == 200:
        root = lxml_etree.fromstring(res.content)
        result_node = root.find('.//{http://tempuri.org/}ConsultaResult')
        if result_node is not None:
            return {
                lxml_etree.QName(child.tag).localname: (child.text or '')
                for child in result_node
            }
    return {"Estado": "Error", "CodigoEstatus": "No se pudo contactar al SAT"}


@router.post("/verify/{expense_id}")
def verify_expense_sat(expense_id: int, db: Session = Depends(get_db)):
    """Verify an expense's invoice against the SAT and store the result."""
    row = db.execute(
        text("SELECT invoice_number, vendor_tax_id, rfc_emisor, rfc_receptor, total_mxn FROM itam.expenses WHERE id = :id"),
        {"id": expense_id}
    ).mappings().fetchone()

    if not row:
        raise HTTPException(status_code=404, detail="Gasto no encontrado")

    uuid = row["invoice_number"]
    if not uuid or len(uuid) < 30:
        raise HTTPException(status_code=400, detail="Este gasto no tiene un UUID v\u00e1lido de factura para verificar.")

    rfc_e = row["rfc_emisor"] or row["vendor_tax_id"] or ""
    rfc_r = row["rfc_receptor"] or RFC_RECEPTOR_FUNDACION
    total = str(row["total_mxn"])

    if not rfc_e or not rfc_r:
        raise HTTPException(status_code=400, detail="Faltan RFC emisor o receptor. Sube el XML para completar los datos.")

    result = _consultar_sat(rfc_e, rfc_r, total, uuid)

    estado = result.get("Estado", "Error")
    detalle = result.get("CodigoEstatus", "")
    efos = result.get("ValidacionEFOS", "")
    cancelable = result.get("EsCancelable", "")

    db.execute(
        text("""
            UPDATE itam.expenses
            SET sat_status = :sat_status, sat_status_detail = :detail,
                sat_efos = :efos, sat_cancelable = :cancelable,
                sat_verified_at = NOW()
            WHERE id = :id
        """),
        {"sat_status": estado, "detail": detalle, "efos": efos, "cancelable": cancelable, "id": expense_id}
    )
    db.commit()

    return {
        "expense_id": expense_id,
        "sat_status": estado,
        "sat_status_detail": detalle,
        "sat_efos": efos,
        "sat_cancelable": cancelable
    }


def _build_verification_html(uuid, emisor_rfc, emisor_nombre, receptor_rfc, receptor_nombre,
                              total, fecha, efecto_comprobante, sat_status, sat_cancelable, 
                              fecha_timbrado, rfc_prov_certif, moneda, sello, sello_sat,
                              no_cert_sat, verifica_url, conceptos_html):
    """Build a clean HTML document for CFDI verification matching the custom ITAM print layout."""
    if sat_status == "Vigente":
        status_html = '<div style="background:#d4edda;border:1px solid #28a745;color:#155724;padding:10px;font-weight:bold;text-align:center;font-size:14px;margin:10px 0">COMPROBANTE VIGENTE ANTE EL SAT</div>'
    elif sat_status == "Cancelado":
        status_html = '<div style="background:#f8d7da;border:1px solid #dc3545;color:#721c24;padding:10px;font-weight:bold;text-align:center;font-size:14px;margin:10px 0">COMPROBANTE CANCELADO ANTE EL SAT</div>'
    else:
        status_html = '<div style="background:#fff3cd;border:1px solid #ffc107;color:#856404;padding:10px;font-weight:bold;text-align:center;font-size:14px;margin:10px 0">Estado no verificado</div>'

    return f"""<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
body {{ font-family: Arial, sans-serif; font-size: 11px; margin: 30px; color: #333; }}
h1 {{ color: #1a5276; font-size: 18px; border-bottom: 2px solid #1a5276; padding-bottom: 5px; }}
h2 {{ color: #2c3e50; font-size: 14px; margin-top: 20px; }}
.box {{ border: 1px solid #ccc; padding: 10px; margin: 8px 0; background: #f9f9f9; }}
table {{ width: 100%; border-collapse: collapse; margin: 10px 0; }}
table th {{ background: #2c3e50; color: white; padding: 6px 8px; text-align: left; font-size: 10px; }}
table td {{ padding: 5px 8px; border-bottom: 1px solid #eee; font-size: 10px; }}
.lbl {{ font-weight: bold; color: #555; }}
.uuid {{ font-family: monospace; font-size: 12px; color: #c0392b; font-weight: bold; }}
.footer {{ margin-top: 20px; font-size: 9px; color: #888; text-align: center; border-top: 1px solid #ccc; padding-top: 10px; }}
</style></head><body>
<h1>Comprobante Fiscal Digital por Internet (CFDI)</h1>
{status_html}
<div class="box">
<p><span class="lbl">Folio Fiscal (UUID): </span><span class="uuid">{uuid}</span></p>
<p><span class="lbl">Fecha de Emisi&oacute;n: </span>{fecha}</p>
<p><span class="lbl">Fecha de Timbrado: </span>{fecha_timbrado}</p>
<p><span class="lbl">No. Certificado SAT: </span>{no_cert_sat}</p>
<p><span class="lbl">Efecto del comprobante: </span>{efecto_comprobante}</p>
<p><span class="lbl">Estatus de cancelaci&oacute;n: </span>{sat_cancelable}</p>
<p><span class="lbl">PAC que certific&oacute;: </span>{rfc_prov_certif}</p>
</div>
<h2>Emisor</h2>
<div class="box"><p><span class="lbl">RFC: </span>{emisor_rfc}</p><p><span class="lbl">Nombre: </span>{emisor_nombre}</p></div>
<h2>Receptor</h2>
<div class="box"><p><span class="lbl">RFC: </span>{receptor_rfc}</p><p><span class="lbl">Nombre: </span>{receptor_nombre}</p></div>
<h2>Conceptos</h2>
<table><thead><tr><th>Cant.</th><th>Descripci&oacute;n</th><th style="text-align:right">P. Unit.</th><th style="text-align:right">Importe</th></tr></thead>
<tbody>{conceptos_html}</tbody></table>
<div class="box" style="text-align:right;font-size:14px"><strong>Total: ${total} {moneda}</strong></div>
<h2>Sellos Digitales</h2>
<div class="box" style="font-family:monospace;font-size:8px;word-break:break-all">
<p><strong>Sello Emisor:</strong> <br/>{sello}</p>
<p><strong>Sello SAT:</strong> <br/>{sello_sat}</p>
</div>
<p style="text-align:center;font-size:9px;color:#2980b9;margin-top:15px">{verifica_url}</p>
<div class="footer">
<p>Documento generado por Sistema ITAM - PROYECTO ROBERTO</p>
<p>Valide en: verificacfdi.facturaelectronica.sat.gob.mx</p>
</div></body></html>"""


@router.get("/verification-pdf/{expense_id}")
def download_verification_pdf(expense_id: int, db: Session = Depends(get_db)):
    """Generate a SAT verification PDF for an expense."""
    from satcfdi.cfdi import CFDI as SatCFDI

    row = db.execute(
        text("SELECT xml_file_path, invoice_number, sat_status, sat_cancelable FROM itam.expenses WHERE id = :id"),
        {"id": expense_id}
    ).mappings().fetchone()

    if not row:
        raise HTTPException(status_code=404, detail="Gasto no encontrado")

    xml_path = row.get("xml_file_path")
    if not xml_path or not os.path.exists(xml_path):
        raise HTTPException(status_code=400, detail="No se encontr\u00f3 el archivo XML asociado a este gasto. Sube el XML para poder generar el comprobante.")

    try:
        invoice = SatCFDI.from_file(xml_path)

        uuid = invoice['Complemento']['TimbreFiscalDigital']['UUID']
        emisor_rfc = invoice['Emisor']['Rfc']
        emisor_nombre = invoice['Emisor'].get('Nombre', '')
        receptor_rfc = invoice['Receptor']['Rfc']
        receptor_nombre = invoice['Receptor'].get('Nombre', '')
        total = invoice['Total']
        fecha = str(invoice['Fecha']).replace('T', ' ')
        moneda = invoice.get('Moneda', 'MXN')
        sello = invoice['Sello']  # Full seal
        verifica_url = invoice.verifica_url
        
        tipo_comp = invoice.get('TipoDeComprobante', '')
        efecto_comprobante = 'Ingreso'
        if tipo_comp == 'I': efecto_comprobante = 'Ingreso'
        elif tipo_comp == 'E': efecto_comprobante = 'Egreso'
        elif tipo_comp == 'T': efecto_comprobante = 'Traslado'
        elif tipo_comp == 'N': efecto_comprobante = 'Nómina'
        elif tipo_comp == 'P': efecto_comprobante = 'Pago'

        tfd = invoice['Complemento']['TimbreFiscalDigital']
        fecha_timbrado = str(tfd.get('FechaTimbrado', '')).replace('T', ' ')
        rfc_prov_certif = tfd.get('RfcProvCertif', '')
        sello_sat = tfd.get('SelloSAT', '') or ''  # Full seal
        no_cert_sat = tfd.get('NoCertificadoSAT', '')

        conceptos_html = ""
        for c in invoice['Conceptos']:
            desc = c.get('Descripcion', '')
            cantidad = c.get('Cantidad', '')
            valor_u = c.get('ValorUnitario', '')
            importe = c.get('Importe', '')
            conceptos_html += f"<tr><td>{cantidad}</td><td>{desc}</td><td style='text-align:right'>${valor_u}</td><td style='text-align:right'>${importe}</td></tr>"

        sat_status = row.get("sat_status", "")
        sat_cancelable = row.get("sat_cancelable", "") or "Cancelable sin aceptación"

        verification_html = _build_verification_html(
            uuid, emisor_rfc, emisor_nombre, receptor_rfc, receptor_nombre,
            total, fecha, efecto_comprobante, sat_status, sat_cancelable,
            fecha_timbrado, rfc_prov_certif, moneda, sello, sello_sat,
            no_cert_sat, verifica_url, conceptos_html
        )

        import io as _io
        from xhtml2pdf import pisa
        pdf_buffer = _io.BytesIO()
        pisa.CreatePDF(verification_html, dest=pdf_buffer)
        pdf_data = pdf_buffer.getvalue()

        out_dir = os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))),
            "data", "verifications"
        )
        os.makedirs(out_dir, exist_ok=True)
        pdf_filename = f"VERIFICACION_{uuid[:8].upper()}.pdf"
        pdf_path = os.path.join(out_dir, pdf_filename)

        with open(pdf_path, 'wb') as f:
            f.write(pdf_data)

        return FileResponse(pdf_path, filename=pdf_filename, media_type="application/pdf")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generando PDF: {str(e)}")

@router.get("/export")
def export_expenses(ids: str, db: Session = Depends(get_db)):
    expense_ids = [int(x) for x in ids.split(",") if x.strip()]
    if not expense_ids:
        raise HTTPException(status_code=400, detail="No ids provided")

    ids_str = ",".join(map(str, expense_ids))
    # JOIN correcto: expenses -> accounts
    query = text(f"""
        SELECT
            e.expense_date, e.invoice_number, e.vendor_name, e.vendor_tax_id, e.concept,
            e.total_mxn, e.is_non_deductible,
            a.account_number, a.description as acc_description,
            a.line, a.program, a.subaccount
        FROM itam.expenses e
        JOIN itam.accounts a ON e.account_id = a.id
        WHERE e.id IN ({ids_str})
        ORDER BY e.expense_date ASC
    """)
    results = db.execute(query).fetchall()

    CDC_MAP = {
        "610": "GASTOS OPERATIVOS CDC CHAMONTOYA",
        "620": "GASTOS OPERATIVOS OFICINA CENTRAL CDC'S",
        "630": "GASTOS OPERATIVOS ASISTENCIA",
    }
    LINEA_MAP = {
        "001": "LINEA ESTRATEGICA DE EDUCACION",
        "002": "LINEA ESTRATEGICA DE SALUD",
        "003": "LINEA ESTRATEGICA DE CULTURA",
        "005": "DIRECCION Y COORDINACION",
        "006": "TECNOLOGIAS DE LA INFORMACION",
    }

    deductibles = []
    non_deductibles = []

    for r in results:
        account_number = r.account_number or ""
        line_code = r.line or ""
        program_code = r.program or ""
        subaccount_code = r.subaccount or ""

        cdc = CDC_MAP.get(line_code, "GASTOS OPERATIVOS OFICINA CENTRAL CDC'S")
        linea = LINEA_MAP.get(program_code, r.acc_description or "")
        fecha = r.expense_date.strftime("%d/%m/%Y") if hasattr(r.expense_date, "strftime") else str(r.expense_date)

        row_data = [
            "",
            fecha,
            r.invoice_number if r.invoice_number else "-",
            r.vendor_tax_id if r.vendor_tax_id else "-",
            r.vendor_name or "-",
            r.concept or "-",
            account_number,
            cdc,
            linea,
            r.acc_description or "-",
            "-", # Col K debe quedar vacia (limpieza)
            "-",
            "-",
            float(r.total_mxn),
            0,
            0,
            0,
            0,
            float(r.total_mxn),
        ]

        if r.is_non_deductible:
            non_deductibles.append(row_data)
        else:
            deductibles.append(row_data)

    # Cargar SIEMPRE el template original
    template_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))),
        "data", "2. Rembolsos_PRAE 2026.xlsm"
    )
    wb = openpyxl.load_workbook(template_path, keep_vba=True)
    sheet = wb["REPORTE"]

    # Borrar filas de ejemplo y sus filas de relleno (que tenían fórmulas residuales)
    # Row 15, 16 (no deducibles)
    sheet.delete_rows(15, 2)
    # Rows 9, 10, 11 (deducibles)
    sheet.delete_rows(9, 3)

    # Insertar filas deducibles en fila 9 (empuja el total hacia abajo)
    n_ded = max(len(deductibles), 1)
    sheet.insert_rows(9, n_ded)

    if not deductibles:
        sheet.cell(row=9, column=2).value = "-"
        sheet.cell(row=9, column=14).value = 0.0
        sheet.cell(row=9, column=19).value = 0.0
    else:
        for i, row_data in enumerate(deductibles):
            for col_i, val in enumerate(row_data, start=1):
                sheet.cell(row=9 + i, column=col_i).value = val

    # Encontrar la fila del encabezado de no deducibles dinámicamente
    no_ded_header_row = -1
    for r in range(1, sheet.max_row + 1):
        val = str(sheet.cell(row=r, column=7).value or "").strip()
        if val == "GASTOS NO DEDUCIBLES (SIN FACTURA)":
            no_ded_header_row = r
            break
            
    if no_ded_header_row == -1:
        no_ded_header_row = 9 + n_ded + 2 # Fallback por si acaso

    # Insertar filas no deducibles
    no_ded_start = no_ded_header_row + 1
    n_no_ded = max(len(non_deductibles), 1)
    sheet.insert_rows(no_ded_start, n_no_ded)

    if not non_deductibles:
        sheet.cell(row=no_ded_start, column=2).value = "-"
        sheet.cell(row=no_ded_start, column=14).value = 0.0
        sheet.cell(row=no_ded_start, column=19).value = 0.0
    else:
        for i, row_data in enumerate(non_deductibles):
            for col_i, val in enumerate(row_data, start=1):
                sheet.cell(row=no_ded_start + i, column=col_i).value = val

    # =========================================================================
    # CALCULO DINÁMICO DE TOTALES EN COLUMNAS N (14) y S (19)
    # Buscamos las etiquetas y ponemos el resultado matemático al lado
    # =========================================================================
    total_ded = sum(d[13] for d in deductibles) if deductibles else 0.0
    total_no_ded = sum(n[13] for n in non_deductibles) if non_deductibles else 0.0

    for r in range(1, sheet.max_row + 1):
        lbl = str(sheet.cell(row=r, column=13).value or "").strip()
        
        if "TOTAL DEDUCIBLE" in lbl:
            sheet.cell(row=r, column=14).value = total_ded
            sheet.cell(row=r, column=19).value = total_ded
            
        elif "TOTAL NO DEDUCIBLES" in lbl:
            sheet.cell(row=r, column=14).value = total_no_ded
            sheet.cell(row=r, column=19).value = total_no_ded
            
        elif "SUMA NETA" in lbl:
            sheet.cell(row=r, column=14).value = total_ded + total_no_ded
            sheet.cell(row=r, column=19).value = total_ded + total_no_ded

    # Actualizar periodo
    meses = ["Enero","Febrero","Marzo","Abril","Mayo","Junio",
             "Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"]
    mes_actual = meses[datetime.now().month - 1]
    ano_actual = datetime.now().year
    dia_actual = datetime.now().day
    sheet.cell(row=4, column=4).value = f"1 DE {mes_actual.upper()} AL {dia_actual} DE {mes_actual.upper()} {ano_actual}"

    filename = f"Rembolsos_PRAE_TI_{mes_actual}_{ano_actual}.xlsm"
    out_path = os.path.join(os.path.dirname(template_path), filename)
    wb.save(out_path)

    return FileResponse(
        out_path,
        filename=filename,
        media_type="application/vnd.ms-excel.sheet.macroEnabled.12"
    )

@router.post("/upload-pdf")
async def upload_pdf(file: UploadFile = File(...)):
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="El archivo debe ser un PDF.")
        
    try:
        content = await file.read()
        temp_path = f"/tmp/{file.filename}"
        os.makedirs("/tmp", exist_ok=True)
        with open(temp_path, "wb") as f:
            f.write(content)
            
        # Intentar extraer con Google Gemini primero (¡Magia de IA!)
        try:
            model = genai.GenerativeModel('gemini-2.5-flash')
            prompt = """
            Extract the following information from this invoice/receipt.
            Return ONLY a valid JSON object with these exact keys, nothing else, no markdown formatting:
            {
              "date": "YYYY-MM-DD",
              "invoice_number": "the invoice or transaction number, empty string if none",
              "vendor_name": "Name of the company/vendor",
              "concept": "A brief description of what was purchased",
              "total": float number of the final total amount,
              "currency": "USD" or "MXN"
            }
            """
            # gemini-1.5-flash natively supports application/pdf
            response = model.generate_content([{"mime_type": "application/pdf", "data": content}, prompt])
            resp_text = response.text.strip()
            if resp_text.startswith("```json"):
                resp_text = resp_text[7:-3]
            elif resp_text.startswith("```"):
                resp_text = resp_text[3:-3]
                
            ia_data = json.loads(resp_text)
            
            return {
                "success": True,
                "data": {
                    "date": ia_data.get("date", datetime.now().strftime("%Y-%m-%d")),
                    "invoice_number": ia_data.get("invoice_number", ""),
                    "vendor_name": ia_data.get("vendor_name", "Proveedor Desconocido"),
                    "vendor_tax_id": "",
                    "concept": ia_data.get("concept", f"Pago a {ia_data.get('vendor_name')}"),
                    "total": float(ia_data.get("total", 0)),
                    "currency": ia_data.get("currency", "MXN"),
                    "exchange_rate": 1.0
                }
            }
        except Exception as e:
            print(f"Gemini Extraction Failed, falling back to heuristic: {e}")

        # Fallback a Heurísticas de extracción locales si Gemini falla
        text_data = ""
        with pdfplumber.open(temp_path) as pdf:
            for page in pdf.pages:
                text_data += page.extract_text() + "\n"
        
        # Heurísticas de extracción mejoradas
        # 1. Total: Encontrar la cantidad monetaria más alta (suele ser el Total)
        totales = re.findall(r'\$[\s]*([0-9,]+\.[0-9]{2})', text_data)
        total_float = 0
        if totales:
            total_float = max(float(t.replace(',', '')) for t in totales)
            
        # 2. Fecha
        fecha = ""
        date_match1 = re.search(r'([0-9]{2})/([0-9]{2})/([0-9]{4})', text_data)
        date_match2 = re.search(r'([0-9]{1,2})[\s]+de[\s]+([A-Za-z]+)[\s]+de[\s]+([0-9]{4})', text_data, re.IGNORECASE)
        
        if date_match2:
            m = date_match2.group(2)
            meses = {'ene':'01','feb':'02','mar':'03','abr':'04','may':'05','jun':'06','jul':'07','ago':'08','sep':'09','oct':'10','nov':'11','dic':'12'}
            m_num = meses.get(m[:3].lower(), '01')
            fecha = f"{date_match2.group(3)}-{m_num}-{int(date_match2.group(1)):02d}"
        elif date_match1:
            fecha = f"{date_match1.group(3)}-{date_match1.group(1)}-{date_match1.group(2)}"
            
        if not fecha:
            fecha = datetime.now().strftime("%Y-%m-%d")

        # 3. Proveedor
        vendor = ""
        filename_lower = file.filename.lower()
        text_lower = text_data.lower()
        
        if "hootsuite" in text_lower or "hootsuite" in filename_lower:
            vendor = "Hootsuite"
        elif "apple" in text_lower or "apple" in filename_lower:
            vendor = "Apple Services LATAM LLC"
        elif "paypal" in text_lower or "paypal" in filename_lower:
            vendor = "PayPal"
        elif "anthropic" in text_lower or "anthropic" in filename_lower:
            vendor = "Anthropic, PBC."

        # 4. Número de Factura / Transacción
        invoice_number = ""
        inv_match = re.search(r'(?:factura|transacci[oó]n|invoice)[\s\S]{0,40}?([A-Z0-9\-]{8,25})', text_data, re.IGNORECASE)
        if inv_match:
            invoice_number = inv_match.group(1)
            
        # Si el texto está vacío (es una imagen PDF como Anthropic), solo mandamos el vendor.
        if len(text_data.strip()) == 0:
            vendor = "Anthropic, PBC." if "anthropic" in filename_lower else vendor
            
        return {
            "success": True,
            "data": {
                "date": fecha,
                "invoice_number": invoice_number,
                "vendor_name": vendor,
                "vendor_tax_id": "",
                "concept": f"Pago a {vendor}" if vendor else f"Gasto extraído de {file.filename}",
                "total": total_float,
                "currency": "USD" if ("usd" in text_lower or "dolares" in text_lower or vendor in ["Hootsuite", "Anthropic, PBC.", "PayPal", "Apple Services LATAM LLC"]) else "MXN",
                "exchange_rate": 1.0
            }
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/upload-card-reconciliation")
async def upload_card_reconciliation(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.lower().endswith(('.xls', '.xlsx')):
        raise HTTPException(status_code=400, detail="El archivo debe ser un Excel (.xls, .xlsx)")
    
    try:
        content = await file.read()
        df = pd.read_excel(io.BytesIO(content), header=None)
        
        # Encontrar la fila de encabezados (busca la columna GASTO)
        header_idx = -1
        for i, row in df.iterrows():
            row_list = [str(x).upper() for x in row.tolist()]
            if 'GASTO' in row_list:
                header_idx = i
                break
                
        if header_idx == -1:
            raise HTTPException(status_code=400, detail="No se encontró la columna GASTO en el archivo Excel.")
            
        df.columns = df.iloc[header_idx]
        df = df.iloc[header_idx+1:]
        
        actualizados = 0
        no_encontrados = []
        
        for _, row in df.iterrows():
            try:
                gasto_val = row.get('GASTO', 0)
                if pd.isna(gasto_val):
                    gasto_val = 0
                gasto = float(gasto_val)
            except:
                gasto = 0
                
            if gasto > 0:
                concepto = str(row.get('CONCEPTO', ''))
                if pd.isna(row.get('CONCEPTO')):
                    concepto = "Gasto con Tarjeta"
                
                # Buscar gastos que coincidan exacto con el monto y no estén pagados con tarjeta
                match_query = text("""
                    SELECT id, vendor_name, concept FROM itam.expenses 
                    WHERE total_mxn = :monto 
                    AND (is_paid = False OR metodo_pago != 'TARJETA')
                """)
                matches = db.execute(match_query, {"monto": gasto}).mappings().all()
                
                best_match_id = None
                if matches:
                    if len(matches) == 1:
                        best_match_id = matches[0]["id"]
                    else:
                        excel_words = set(concepto.lower().replace(',', ' ').replace('.', ' ').split())
                        best_score = -1
                        for m in matches:
                            db_words = set((str(m["vendor_name"]) + " " + str(m["concept"])).lower().replace(',', ' ').replace('.', ' ').split())
                            score = len(excel_words.intersection(db_words))
                            if score > best_score and score > 0:
                                best_score = score
                                best_match_id = m["id"]
                                
                        if not best_match_id:
                            best_match_id = matches[0]["id"] # fallback to first if no words matched but amounts match
                
                if best_match_id:
                    db.execute(text("""
                        UPDATE itam.expenses 
                        SET is_paid = True, metodo_pago = 'TARJETA' 
                        WHERE id = :id
                    """), {"id": best_match_id})
                    
                    db.execute(text("""
                        UPDATE itam.cuentas_por_pagar 
                        SET estado_pago = 'PAGADO', metodo_pago = 'TARJETA' 
                        WHERE gasto_id = :id
                    """), {"id": best_match_id})
                    
                    actualizados += 1
                else:
                    no_encontrados.append({"concepto": concepto, "monto": gasto})
                    
        db.commit()
        return {
            "success": True, 
            "actualizados": actualizados, 
            "no_encontrados": no_encontrados,
            "message": f"Conciliación finalizada. {actualizados} gastos actualizados y pagados."
        }
        
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Error leyendo archivo: {str(e)}")

@router.get("/exchange-rate")
def get_exchange_rate(date: str):
    # Llama a Frankfurter API: GET /YYYY-MM-DD?from=USD&to=MXN
    try:
        resp = requests.get(f"https://api.frankfurter.app/{date}?from=USD&to=MXN")
        if resp.status_code == 200:
            data = resp.json()
            rate = data.get("rates", {}).get("MXN", 1.0)
            return {"rate": rate}
        return {"rate": 20.0} # Fallback
    except:
        return {"rate": 20.0} # Fallback

@router.get("/accounts")
def get_accounts(db: Session = Depends(get_db)):
    rows = db.execute(text("SELECT id, account_number, description FROM itam.accounts ORDER BY account_number")).mappings().all()
    return [dict(r) for r in rows]

@router.get("/")
def get_expenses(db: Session = Depends(get_db)):
    query = text("""
        SELECT e.*, a.account_number, a.description as account_description
        FROM itam.expenses e
        JOIN itam.accounts a ON e.account_id = a.id
        ORDER BY e.expense_date DESC, e.created_at DESC
    """)
    rows = db.execute(query).mappings().all()
    return [dict(r) for r in rows]

@router.post("/")
def create_expense(data: dict, db: Session = Depends(get_db)):
    is_non_deductible = data.get("is_non_deductible", False)
    total_mxn = float(data.get("total_mxn", 0))
    metodo_pago = data.get("metodo_pago", "TRANSFERENCIA")
    
    tax_penalty_amount = 0
    if metodo_pago == "EFECTIVO":
        if is_non_deductible or total_mxn > 2000:
            tax_penalty_amount = total_mxn * 0.35
    else:
        if is_non_deductible:
            tax_penalty_amount = total_mxn * 0.35

    try:
        # Insert expense
        insert_query = text("""
            INSERT INTO itam.expenses (
                expense_date, invoice_number, is_non_deductible, vendor_name, vendor_tax_id,
                concept, subtotal_mxn, tax_mxn, total_mxn, original_currency, total_foreign,
                exchange_rate, account_id, tax_penalty_amount, asset_id, rfc_emisor, rfc_receptor,
                is_verified, is_paid, metodo_pago
            ) VALUES (
                :expense_date, :invoice_number, :is_non_deductible, :vendor_name, :vendor_tax_id,
                :concept, :subtotal_mxn, :tax_mxn, :total_mxn, :original_currency, :total_foreign,
                :exchange_rate, :account_id, :tax_penalty_amount, :asset_id, :rfc_emisor, :rfc_receptor,
                :is_verified, :is_paid, :metodo_pago
            ) RETURNING id
        """)
        
        payload = {
            "expense_date": data.get("expense_date"),
            "invoice_number": data.get("invoice_number"),
            "is_non_deductible": is_non_deductible,
            "vendor_name": data.get("vendor_name"),
            "vendor_tax_id": data.get("vendor_tax_id"),
            "concept": data.get("concept"),
            "subtotal_mxn": data.get("subtotal_mxn", 0),
            "tax_mxn": data.get("tax_mxn", 0),
            "total_mxn": total_mxn,
            "original_currency": data.get("original_currency", "MXN"),
            "total_foreign": data.get("total_foreign"),
            "exchange_rate": data.get("exchange_rate", 1.0),
            "account_id": data.get("account_id"),
            "tax_penalty_amount": tax_penalty_amount,
            "asset_id": data.get("asset_id"),
            "rfc_emisor": data.get("rfc_emisor"),
            "rfc_receptor": data.get("rfc_receptor") or RFC_RECEPTOR_FUNDACION,
            "is_verified": data.get("is_verified", False),
            "is_paid": data.get("is_paid", False),
            "metodo_pago": metodo_pago
        }
        
        result = db.execute(insert_query, payload)
        expense_id = result.scalar()
        
        # Determine penalty account
        penalty_account_id = None
        if tax_penalty_amount > 0:
            penalty_account_id = db.execute(text("SELECT id FROM itam.accounts WHERE account_number = '620-006-012-002-000-000'")).scalar()
            if not penalty_account_id:
                penalty_account_id = data.get("account_id") # fallback

        # Update budget main account
        year = int(str(data.get("expense_date")).split('-')[0])
        db.execute(text("""
            UPDATE itam.budgets
            SET spent = spent + :total_mxn
            WHERE year = :year AND account_id = :account_id
        """), {
            "total_mxn": total_mxn,
            "year": year,
            "account_id": data.get("account_id")
        })
        
        # Update budget penalty account
        if penalty_account_id and tax_penalty_amount > 0:
            db.execute(text("""
                UPDATE itam.budgets
                SET non_deductible_tax = non_deductible_tax + :penalty
                WHERE year = :year AND account_id = :account_id
            """), {
                "penalty": tax_penalty_amount,
                "year": year,
                "account_id": penalty_account_id
            })
        
        # Auto-create cuenta por pagar if not paid and subcuenta provided
        if not data.get("is_paid", False) and data.get("subcuenta_id"):
            db.execute(text("""
                INSERT INTO itam.cuentas_por_pagar (gasto_id, subcuenta_id, proveedor, monto_total, fecha_emision, fecha_vencimiento, estado_pago, concepto, metodo_pago)
                VALUES (:gasto_id, :subcuenta_id, :proveedor, :monto_total, :fecha_emision, :fecha_vencimiento, 'PENDIENTE', :concepto, :metodo_pago)
            """), {
                "gasto_id": expense_id,
                "subcuenta_id": data.get("subcuenta_id"),
                "proveedor": data.get("vendor_name") or "Desconocido",
                "monto_total": total_mxn,
                "fecha_emision": data.get("expense_date"),
                "fecha_vencimiento": data.get("fecha_vencimiento") or data.get("expense_date"),
                "concepto": data.get("concept"),
                "metodo_pago": data.get("metodo_pago")
            })
            _sync_subcuenta_montos(data.get("subcuenta_id"), db)

        db.commit()
        return {"id": expense_id, "message": "Gasto registrado exitosamente"}
        
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/{expense_id}")
def update_expense(expense_id: int, data: dict, db: Session = Depends(get_db)):
    try:
        # Get old expense
        old_expense = db.execute(text("SELECT * FROM itam.expenses WHERE id = :id"), {"id": expense_id}).mappings().fetchone()
        if not old_expense:
            raise HTTPException(status_code=404, detail="Gasto no encontrado")
            
        old_year = int(str(old_expense["expense_date"]).split('-')[0])
        old_total = float(old_expense["total_mxn"])
        old_penalty = float(old_expense["tax_penalty_amount"])
        old_account = old_expense["account_id"]
        
        # Determine penalty account
        old_penalty_account_id = None
        if old_penalty > 0:
            old_penalty_account_id = db.execute(text("SELECT id FROM itam.accounts WHERE account_number = '620-006-012-002-000-000'")).scalar()
            if not old_penalty_account_id:
                old_penalty_account_id = old_account # fallback

        # Reverse old budget
        db.execute(text("""
            UPDATE itam.budgets
            SET spent = spent - :total_mxn
            WHERE year = :year AND account_id = :account_id
        """), {"total_mxn": old_total, "year": old_year, "account_id": old_account})
        
        if old_penalty_account_id and old_penalty > 0:
            db.execute(text("""
                UPDATE itam.budgets
                SET non_deductible_tax = non_deductible_tax - :penalty
                WHERE year = :year AND account_id = :account_id
            """), {"penalty": old_penalty, "year": old_year, "account_id": old_penalty_account_id})
        
        # New values
        is_non_deductible = data.get("is_non_deductible", False)
        new_total = float(data.get("total_mxn", 0))
        metodo_pago = data.get("metodo_pago", "TRANSFERENCIA")
        
        new_penalty = 0
        if metodo_pago == "EFECTIVO":
            if is_non_deductible or new_total > 2000:
                new_penalty = new_total * 0.35
        else:
            if is_non_deductible:
                new_penalty = new_total * 0.35
                
        new_year = int(str(data.get("expense_date")).split('-')[0])
        new_account = data.get("account_id")
        
        # Update expense
        db.execute(text("""
            UPDATE itam.expenses SET
                expense_date = :expense_date, invoice_number = :invoice_number,
                is_non_deductible = :is_non_deductible, vendor_name = :vendor_name,
                vendor_tax_id = :vendor_tax_id, concept = :concept,
                subtotal_mxn = :subtotal_mxn, tax_mxn = :tax_mxn, total_mxn = :total_mxn,
                original_currency = :original_currency, total_foreign = :total_foreign,
                exchange_rate = :exchange_rate, account_id = :account_id,
                tax_penalty_amount = :tax_penalty_amount,
                is_verified = :is_verified, is_paid = :is_paid, metodo_pago = :metodo_pago
            WHERE id = :id
        """), {
            "id": expense_id,
            "expense_date": data.get("expense_date"),
            "invoice_number": data.get("invoice_number"),
            "is_non_deductible": is_non_deductible,
            "vendor_name": data.get("vendor_name"),
            "vendor_tax_id": data.get("vendor_tax_id"),
            "concept": data.get("concept"),
            "subtotal_mxn": data.get("subtotal_mxn", 0),
            "tax_mxn": data.get("tax_mxn", 0),
            "total_mxn": new_total,
            "original_currency": data.get("original_currency", "MXN"),
            "total_foreign": data.get("total_foreign"),
            "exchange_rate": data.get("exchange_rate", 1.0),
            "account_id": new_account,
            "tax_penalty_amount": new_penalty,
            "is_verified": data.get("is_verified", False),
            "is_paid": data.get("is_paid", False),
            "metodo_pago": metodo_pago
        })
        
        # Apply new budget main account
        new_penalty_account_id = None
        if new_penalty > 0:
            new_penalty_account_id = db.execute(text("SELECT id FROM itam.accounts WHERE account_number = '620-006-012-002-000-000'")).scalar()
            if not new_penalty_account_id:
                new_penalty_account_id = new_account

        db.execute(text("""
            UPDATE itam.budgets
            SET spent = spent + :total_mxn
            WHERE year = :year AND account_id = :account_id
        """), {"total_mxn": new_total, "year": new_year, "account_id": new_account})
        
        if new_penalty_account_id and new_penalty > 0:
            db.execute(text("""
                UPDATE itam.budgets
                SET non_deductible_tax = non_deductible_tax + :penalty
                WHERE year = :year AND account_id = :account_id
            """), {"penalty": new_penalty, "year": new_year, "account_id": new_penalty_account_id})
        
        db.commit()
        return {"success": True, "message": "Gasto actualizado exitosamente"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.delete("/{expense_id}")
def delete_expense(expense_id: int, db: Session = Depends(get_db)):
    try:
        old_expense = db.execute(text("SELECT * FROM itam.expenses WHERE id = :id"), {"id": expense_id}).mappings().fetchone()
        if not old_expense:
            raise HTTPException(status_code=404, detail="Gasto no encontrado")
            
        old_year = int(str(old_expense["expense_date"]).split('-')[0])
        old_total = float(old_expense["total_mxn"])
        old_penalty = float(old_expense["tax_penalty_amount"])
        old_account = old_expense["account_id"]
        
        old_penalty_account_id = None
        if old_penalty > 0:
            old_penalty_account_id = db.execute(text("SELECT id FROM itam.accounts WHERE account_number = '620-006-012-002-000-000'")).scalar()
            if not old_penalty_account_id:
                old_penalty_account_id = old_account # fallback

        # Reverse budget
        db.execute(text("""
            UPDATE itam.budgets
            SET spent = spent - :total_mxn
            WHERE year = :year AND account_id = :account_id
        """), {"total_mxn": old_total, "year": old_year, "account_id": old_account})
        
        if old_penalty_account_id and old_penalty > 0:
            db.execute(text("""
                UPDATE itam.budgets
                SET non_deductible_tax = non_deductible_tax - :penalty
                WHERE year = :year AND account_id = :account_id
            """), {"penalty": old_penalty, "year": old_year, "account_id": old_penalty_account_id})
        
        db.execute(text("DELETE FROM itam.expenses WHERE id = :id"), {"id": expense_id})
        db.commit()
        return {"success": True, "message": "Gasto eliminado exitosamente"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.patch("/{expense_id}/status")
def update_expense_status(expense_id: int, data: dict, db: Session = Depends(get_db)):
    try:
        db.execute(text("""
            UPDATE itam.expenses
            SET is_verified = COALESCE(:is_verified, is_verified),
                is_paid = COALESCE(:is_paid, is_paid)
            WHERE id = :id
        """), {
            "id": expense_id,
            "is_verified": data.get("is_verified"),
            "is_paid": data.get("is_paid")
        })
        db.commit()
        return {"success": True, "message": "Estado actualizado"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

def _ensure_excel_template():
    import os
    template_dir = "uploads/templates"
    os.makedirs(template_dir, exist_ok=True)
    template_path = os.path.join(template_dir, "flujo_template.xlsx")
    if not os.path.exists(template_path):
        import openpyxl
        from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "PROYECCION"
        
        # Titulo elegante
        ws.merge_cells("A1:E1")
        title_cell = ws["A1"]
        title_cell.value = "ITAM - PROYECCIÓN DE FLUJO DE CAJA TI"
        title_cell.font = Font(name="Segoe UI", size=14, bold=True, color="1F497D")
        title_cell.alignment = Alignment(horizontal="center")
        
        # Subtitulo
        ws.merge_cells("A2:E2")
        sub_cell = ws["A2"]
        sub_cell.value = "Cuentas por Pagar TI - Reporte Corporativo"
        sub_cell.font = Font(name="Segoe UI", size=10, italic=True, color="555555")
        sub_cell.alignment = Alignment(horizontal="center")
        
        # Headers
        headers = ["PROVEEDOR", "PROGRAMA", "SUBPROGRAMA", "CONCEPTO", "MXN"]
        for col_idx, h in enumerate(headers, 1):
            cell = ws.cell(row=4, column=col_idx, value=h)
            cell.font = Font(name="Segoe UI", size=11, bold=True, color="FFFFFF")
            cell.fill = PatternFill(start_color="1F497D", end_color="1F497D", fill_type="solid")
            cell.alignment = Alignment(horizontal="center", vertical="center")
            
        # Set column widths
        ws.column_dimensions["A"].width = 25
        ws.column_dimensions["B"].width = 30
        ws.column_dimensions["C"].width = 25
        ws.column_dimensions["D"].width = 35
        ws.column_dimensions["E"].width = 18
        
        wb.save(template_path)

def _sync_subcuenta_montos(subcuenta_id: int, db: Session):
    if not subcuenta_id:
        return
    # Sumar reservados (PENDIENTE, PROGRAMADO)
    reservado = db.execute(text("""
        SELECT COALESCE(SUM(monto_total), 0) FROM itam.cuentas_por_pagar 
        WHERE subcuenta_id = :sid AND estado_pago IN ('PENDIENTE', 'PROGRAMADO')
    """), {"sid": subcuenta_id}).scalar()
    
    # Sumar ejecutados (PAGADO)
    ejecutado = db.execute(text("""
        SELECT COALESCE(SUM(monto_total), 0) FROM itam.cuentas_por_pagar 
        WHERE subcuenta_id = :sid AND estado_pago = 'PAGADO'
    """), {"sid": subcuenta_id}).scalar()
    
    db.execute(text("""
        UPDATE itam.presupuesto_subcuentas 
        SET monto_reservado = :res, monto_ejecutado = :eje
        WHERE id = :sid
    """), {"res": reservado, "eje": ejecutado, "sid": subcuenta_id})

@router.get("/cuentas-pagar")
def get_cuentas_pagar(db: Session = Depends(get_db)):
    query = text("""
        SELECT cpp.*, a.account_number, a.description as account_description
        FROM itam.cuentas_por_pagar cpp
        LEFT JOIN itam.accounts a ON cpp.account_id = a.id
        ORDER BY cpp.fecha_vencimiento ASC
    """)
    rows = db.execute(query).mappings().all()
    return [dict(r) for r in rows]

@router.post("/cuentas-pagar")
def create_cuenta_pagar(data: dict, db: Session = Depends(get_db)):
    gasto_id = data.get("gasto_id")
    account_id = data.get("account_id")
    proveedor = data.get("proveedor")
    monto_total = data.get("monto_total", 0)
    fecha_emision = data.get("fecha_emision")
    fecha_vencimiento = data.get("fecha_vencimiento")
    estado_pago = data.get("estado_pago", "PENDIENTE")
    concepto = data.get("concepto")
    es_recurrente = data.get("es_recurrente", False)
    frecuencia = data.get("frecuencia")
    metodo_pago = data.get("metodo_pago")
    moneda = data.get("moneda", "MXN")
    tipo_cambio = data.get("tipo_cambio", 1.0)
    fecha_fin_recurrencia = data.get("fecha_fin_recurrencia") or None
    
    if not proveedor or not fecha_emision or not fecha_vencimiento:
        raise HTTPException(status_code=400, detail="proveedor, fecha_emision y fecha_vencimiento son requeridos")
        
    try:
        import uuid
        from dateutil.relativedelta import relativedelta
        from datetime import datetime
        
        grupo_id = str(uuid.uuid4()) if es_recurrente else None
        
        base_fecha_emision = datetime.strptime(fecha_emision[:10], "%Y-%m-%d") if fecha_emision else None
        base_fecha_vencimiento = datetime.strptime(fecha_vencimiento[:10], "%Y-%m-%d") if fecha_vencimiento else None
        fecha_fin = datetime.strptime(fecha_fin_recurrencia[:10], "%Y-%m-%d") if fecha_fin_recurrencia else None
        
        num_payments = 12 if es_recurrente else 1
        
        delta = relativedelta(months=1) # default
        frec_upper = (frecuencia or "").upper()
        if frec_upper == "ANUAL": delta = relativedelta(years=1)
        elif frec_upper == "SEMESTRAL": delta = relativedelta(months=6)
        elif frec_upper == "TRIMESTRAL": delta = relativedelta(months=3)
        
        # Check if PAGADO to create expense for the FIRST item only
        first_gasto_id = gasto_id
        if estado_pago == "PAGADO" and not gasto_id:
            tax_penalty_amount = 0
            if metodo_pago == "EFECTIVO" and float(monto_total) > 2000:
                tax_penalty_amount = float(monto_total) * 0.35
            
            fecha_real = data.get("fecha_pago_real") or fecha_emision
            insert_expense_query = text("""
                INSERT INTO itam.expenses (
                    expense_date, concept, total_mxn, vendor_name, original_currency, exchange_rate,
                    account_id, is_verified, is_paid, metodo_pago, tax_penalty_amount
                ) VALUES (
                    :expense_date, :concept, :total_mxn, :vendor_name, :moneda, :tipo_cambio,
                    :account_id, False, True, :metodo_pago, :tax_penalty_amount
                ) RETURNING id
            """)
            first_gasto_id = db.execute(insert_expense_query, {
                "expense_date": fecha_real,
                "concept": concepto or "Pago Programado",
                "total_mxn": float(monto_total) * (float(tipo_cambio) if moneda == 'USD' else 1.0),
                "vendor_name": proveedor,
                "moneda": moneda,
                "tipo_cambio": float(tipo_cambio),
                "account_id": account_id,
                "metodo_pago": metodo_pago,
                "tax_penalty_amount": tax_penalty_amount
            }).scalar()
            
        new_id = None
        for i in range(num_payments):
            cur_emision = base_fecha_emision + (delta * i) if base_fecha_emision else None
            cur_vencimiento = base_fecha_vencimiento + (delta * i) if base_fecha_vencimiento else None
            
            if fecha_fin and cur_vencimiento and cur_vencimiento.date() > fecha_fin.date():
                break
                
            cur_estado = estado_pago if i == 0 else "PROGRAMADO"
            cur_gasto_id = first_gasto_id if i == 0 else None
            
            res = db.execute(text("""
                INSERT INTO itam.cuentas_por_pagar (
                    gasto_id, account_id, proveedor, monto_total, fecha_emision, fecha_vencimiento, 
                    estado_pago, concepto, es_recurrente, frecuencia, metodo_pago, moneda, tipo_cambio, fecha_fin_recurrencia, grupo_recurrencia_id
                ) VALUES (
                    :gasto_id, :account_id, :proveedor, :monto_total, :fecha_emision, :fecha_vencimiento, 
                    :estado_pago, :concepto, :es_recurrente, :frecuencia, :metodo_pago, :moneda, :tipo_cambio, :fecha_fin_recurrencia, :grupo_id
                ) RETURNING id
            """), {
                "gasto_id": cur_gasto_id,
                "account_id": account_id,
                "proveedor": proveedor,
                "monto_total": monto_total,
                "fecha_emision": cur_emision.strftime("%Y-%m-%d") if cur_emision else fecha_emision,
                "fecha_vencimiento": cur_vencimiento.strftime("%Y-%m-%d") if cur_vencimiento else fecha_vencimiento,
                "estado_pago": cur_estado,
                "concepto": concepto,
                "es_recurrente": es_recurrente,
                "frecuencia": frecuencia,
                "metodo_pago": metodo_pago,
                "moneda": moneda,
                "tipo_cambio": tipo_cambio,
                "fecha_fin_recurrencia": fecha_fin_recurrencia,
                "grupo_id": grupo_id
            })
            if i == 0:
                new_id = res.scalar()
            
        db.commit()
        return {"success": True, "id": new_id, "message": "Cuenta por pagar registrada exitosamente"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/cuentas-pagar/{id}")
def update_cuenta_pagar(id: int, data: dict, db: Session = Depends(get_db)):
    try:
        old = db.execute(text("SELECT account_id, gasto_id, estado_pago FROM itam.cuentas_por_pagar WHERE id = :id"), {"id": id}).mappings().fetchone()
        if not old:
            raise HTTPException(status_code=404, detail="Cuenta por pagar no encontrada")
            
        estado_pago_nuevo = data.get("estado_pago", "PENDIENTE")
        gasto_id_actual = data.get("gasto_id") or old["gasto_id"]
        
        # Auto-create expense if marked as PAGADO and no expense linked yet
        if estado_pago_nuevo == "PAGADO" and not gasto_id_actual:
            fecha_emision = data.get("fecha_pago_real") or data.get("fecha_emision")
            total_mxn = float(data.get("monto_total", 0))
            metodo_pago = data.get("metodo_pago", "TRANSFERENCIA")
            
            tax_penalty_amount = 0
            if metodo_pago == "EFECTIVO" and total_mxn > 2000:
                tax_penalty_amount = total_mxn * 0.35
                
            moneda = data.get("moneda", "MXN")
            tipo_cambio = float(data.get("tipo_cambio", 1.0))
            
            insert_expense_query = text("""
                INSERT INTO itam.expenses (
                    expense_date, concept, total_mxn, vendor_name, original_currency, exchange_rate,
                    account_id, is_verified, is_paid, metodo_pago, tax_penalty_amount
                ) VALUES (
                    :expense_date, :concept, :total_mxn, :vendor_name, :moneda, :tipo_cambio,
                    :account_id, False, True, :metodo_pago, :tax_penalty_amount
                ) RETURNING id
            """)
            gasto_id_actual = db.execute(insert_expense_query, {
                "expense_date": fecha_emision,
                "concept": data.get("concepto") or "Pago Programado",
                "total_mxn": total_mxn * (tipo_cambio if moneda == 'USD' else 1.0),
                "vendor_name": data.get("proveedor"),
                "moneda": moneda,
                "tipo_cambio": tipo_cambio,
                "account_id": data.get("account_id"),
                "metodo_pago": metodo_pago,
                "tax_penalty_amount": tax_penalty_amount
            }).scalar()
            
        # Update itam.cuentas_por_pagar
        db.execute(text("""
            UPDATE itam.cuentas_por_pagar SET
                gasto_id = :gasto_id,
                account_id = :account_id,
                proveedor = :proveedor,
                monto_total = :monto_total,
                fecha_emision = :fecha_emision,
                fecha_vencimiento = :fecha_vencimiento,
                estado_pago = :estado_pago,
                concepto = :concepto,
                es_recurrente = :es_recurrente,
                frecuencia = :frecuencia,
                metodo_pago = :metodo_pago,
                moneda = :moneda,
                tipo_cambio = :tipo_cambio,
                fecha_fin_recurrencia = :fecha_fin_recurrencia
            WHERE id = :id
        """), {
            "id": id,
            "gasto_id": gasto_id_actual,
            "account_id": data.get("account_id"),
            "proveedor": data.get("proveedor"),
            "monto_total": data.get("monto_total", 0),
            "fecha_emision": data.get("fecha_emision"),
            "fecha_vencimiento": data.get("fecha_vencimiento"),
            "estado_pago": estado_pago_nuevo,
            "concepto": data.get("concepto"),
            "es_recurrente": data.get("es_recurrente", False),
            "frecuencia": data.get("frecuencia"),
            "metodo_pago": data.get("metodo_pago"),
            "moneda": data.get("moneda", "MXN"),
            "tipo_cambio": data.get("tipo_cambio", 1.0),
            "fecha_fin_recurrencia": data.get("fecha_fin_recurrencia") or None
        })
        
        # If recurring and end date is set, delete future occurrences in the group
        if data.get("es_recurrente") and data.get("fecha_fin_recurrencia"):
            old_row = db.execute(text("SELECT grupo_recurrencia_id FROM itam.cuentas_por_pagar WHERE id = :id"), {"id": id}).mappings().fetchone()
            if old_row and old_row.get("grupo_recurrencia_id"):
                db.execute(text("""
                    DELETE FROM itam.cuentas_por_pagar 
                    WHERE grupo_recurrencia_id = :grupo_id 
                    AND fecha_vencimiento > :end_date
                """), {
                    "grupo_id": old_row["grupo_recurrencia_id"],
                    "end_date": data.get("fecha_fin_recurrencia")
                })
        
        db.commit()
        return {
            "success": True, 
            "message": "Cuenta por pagar actualizada exitosamente", 
            "gasto_generado_id": gasto_id_actual
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.delete("/cuentas-pagar/{id}")
def delete_cuenta_pagar(id: int, delete_all_future: bool = False, db: Session = Depends(get_db)):
    try:
        old = db.execute(text("SELECT account_id, grupo_recurrencia_id, fecha_vencimiento FROM itam.cuentas_por_pagar WHERE id = :id"), {"id": id}).mappings().fetchone()
        if not old:
            raise HTTPException(status_code=404, detail="Registro no encontrado")
            
        if delete_all_future and old["grupo_recurrencia_id"]:
            db.execute(text("""
                DELETE FROM itam.cuentas_por_pagar 
                WHERE grupo_recurrencia_id = :gid 
                  AND fecha_vencimiento >= :f_venc 
                  AND estado_pago != 'PAGADO'
            """), {"gid": old["grupo_recurrencia_id"], "f_venc": old["fecha_vencimiento"]})
        else:
            db.execute(text("DELETE FROM itam.cuentas_por_pagar WHERE id = :id"), {"id": id})
            
        db.commit()
        return {"success": True, "message": "Registro eliminado"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/cashflow-projection/")
def cashflow_projection(db: Session = Depends(get_db)):
    # 0. Obtener saldo banco
    saldo_banco_row = db.execute(text("SELECT saldo_bancos_actual FROM itam.configuracion_tesoreria ORDER BY id DESC LIMIT 1")).mappings().fetchone()
    saldo_inicial = float(saldo_banco_row["saldo_bancos_actual"]) if saldo_banco_row else 100000.00

    # 1. Obtener cuentas por pagar no pagadas o recurrentes (solo TARJETA)
    query = text("""
        SELECT id, proveedor, monto_total, fecha_vencimiento, estado_pago, concepto, es_recurrente, frecuencia, metodo_pago, moneda, tipo_cambio
        FROM itam.cuentas_por_pagar
        WHERE (estado_pago != 'PAGADO' OR es_recurrente = TRUE)
          AND metodo_pago = 'TARJETA'
        ORDER BY fecha_vencimiento ASC
    """)
    rows = db.execute(query).mappings().all()
    
    # 2. Agrupar por semana de vencimiento (calculando el lunes de esa semana)
    from datetime import datetime as dt, timedelta
    from dateutil.relativedelta import relativedelta
    
    weeks_data = {}
    today_date = dt.now().date()
    max_projection_date = today_date + timedelta(days=90) # 3 months limit

    def add_to_week(p_dict, fv):
        if not fv: return
        if isinstance(fv, str):
            fv = dt.strptime(fv, "%Y-%m-%d").date()
            
        if fv > max_projection_date:
            return
            
        lunes = fv - timedelta(days=fv.weekday())
        lunes_str = lunes.strftime("%Y-%m-%d")
        
        if lunes_str not in weeks_data:
            weeks_data[lunes_str] = {
                "lunes": lunes_str,
                "domingo": (lunes + timedelta(days=6)).strftime("%Y-%m-%d"),
                "egresos": 0.0,
                "pagos": []
            }
        
        # Avoid duplicating same item in the same week
        monto = float(p_dict["monto_total"])
        if p_dict.get("moneda") == "USD":
            monto *= float(p_dict.get("tipo_cambio") or 1.0)
            
        weeks_data[lunes_str]["egresos"] += monto
        weeks_data[lunes_str]["pagos"].append(p_dict)

    for r in rows:
        fv = r["fecha_vencimiento"]
        if isinstance(fv, str):
            fv = dt.strptime(fv, "%Y-%m-%d").date()
        
        # Add original if not paid
        if r["estado_pago"] != "PAGADO":
            add_to_week(dict(r), fv)
            
        # Add recurrences
        if r["es_recurrente"]:
            # generate future instances up to max_projection_date
            next_fv = fv
            while next_fv <= max_projection_date:
                if r["frecuencia"] == "MENSUAL":
                    next_fv = next_fv + relativedelta(months=1)
                elif r["frecuencia"] == "ANUAL":
                    next_fv = next_fv + relativedelta(years=1)
                else:
                    break # unknown frequency
                
                if next_fv <= max_projection_date:
                    future_p = dict(r)
                    future_p["fecha_vencimiento"] = next_fv.strftime("%Y-%m-%d")
                    future_p["concepto"] = f"{future_p['concepto'] or ''} (Proyección Recurrente)"
                    add_to_week(future_p, next_fv)
        
    # 3. Ordenar semanas cronológicamente y simular el saldo semanal
    sorted_weeks = sorted(weeks_data.keys())
    
    projection = []
    saldo = saldo_inicial
    for w_key in sorted_weeks:
        w = weeks_data[w_key]
        egresos = w["egresos"]
        saldo_final = saldo - egresos
        
        # Semáforo de liquidez
        if saldo_final >= 50000.00:
            semaforo = "VERDE"
        elif saldo_final >= 0.00:
            semaforo = "AMARILLO"
        else:
            semaforo = "ROJO"
            
        projection.append({
            "semana_inicio": w["lunes"],
            "semana_fin": w["domingo"],
            "saldo_inicial": round(saldo, 2),
            "egresos": round(egresos, 2),
            "saldo_final": round(saldo_final, 2),
            "semaforo": semaforo,
            "pagos_asociados": w["pagos"]
        })
        
        saldo = saldo_final
        
    return {
        "saldo_inicial_simulado": saldo_inicial,
        "proyeccion_semanal": projection
    }

@router.get("/exportar-flujo/")
def exportar_flujo(mes: int, anio: int, db: Session = Depends(get_db)):
    from fastapi.responses import StreamingResponse
    import io
    
    # 1. Asegurar plantilla
    _ensure_excel_template()
    template_path = "uploads/templates/flujo_template.xlsx"
    
    # 2. Cargar plantilla
    import openpyxl
    wb = openpyxl.load_workbook(template_path)
    ws = wb["PROYECCION"]
    
    # 3. Limpiar celdas anteriores (filas 5 a 300) por seguridad
    for r in range(5, 300):
        for c in range(1, 8):
            ws.cell(row=r, column=c).value = None
            
    budget_sum_cols = " + ".join([f"COALESCE(b.m{i}_budget, 0)" for i in range(1, mes + 1)])
    
    # 4. Consultar cuentas por pagar con presupuesto acumulado
    query = text(f"""
        SELECT 
            cpp.*, 
            a.description as subcuenta_nombre,
            a.account_number,
            (SELECT COALESCE(SUM({budget_sum_cols}), 0) FROM itam.budgets b WHERE b.account_id = cpp.account_id AND b.year = :anio) as pres_acumulado,
            (SELECT COALESCE(SUM(e.total_mxn), 0) FROM itam.expenses e WHERE e.account_id = cpp.account_id AND EXTRACT(YEAR FROM e.expense_date) = :anio AND EXTRACT(MONTH FROM e.expense_date) < :mes AND e.is_paid = TRUE) as gasto_ejecutado_ant
        FROM itam.cuentas_por_pagar cpp
        LEFT JOIN itam.accounts a ON cpp.account_id = a.id
        WHERE EXTRACT(MONTH FROM COALESCE(cpp.fecha_emision, cpp.fecha_vencimiento)) = :mes
          AND EXTRACT(YEAR FROM COALESCE(cpp.fecha_emision, cpp.fecha_vencimiento)) = :anio
          AND cpp.estado_pago != 'PAGADO'
        ORDER BY COALESCE(cpp.fecha_emision, cpp.fecha_vencimiento) ASC
    """)
    rows = db.execute(query, {"mes": mes, "anio": anio}).mappings().all()
    
    # 5. Escribir datos
    from openpyxl.styles import Font, Alignment, Border, Side
    thin_border = Border(
        left=Side(style='thin', color='D3D3D3'),
        right=Side(style='thin', color='D3D3D3'),
        top=Side(style='thin', color='D3D3D3'),
        bottom=Side(style='thin', color='D3D3D3')
    )
    
    # Escribir cabeceras extras si se necesita
    ws.cell(row=4, column=3, value="CUENTA CONTABLE").font = Font(name="Segoe UI", size=10, bold=True, color="FFFFFF")
    ws.cell(row=4, column=4, value="SUBCUENTA").font = Font(name="Segoe UI", size=10, bold=True, color="FFFFFF")
    ws.cell(row=4, column=5, value="CONCEPTO").font = Font(name="Segoe UI", size=10, bold=True, color="FFFFFF")
    ws.cell(row=4, column=6, value="MONTO SOLICITADO").font = Font(name="Segoe UI", size=10, bold=True, color="FFFFFF")
    ws.cell(row=4, column=7, value="REMANENTE (TARJETA)").font = Font(name="Segoe UI", size=10, bold=True, color="FFFFFF")
    
    for c in [3, 4, 5, 6, 7]:
        ws.cell(row=4, column=c).border = thin_border
        from openpyxl.styles import PatternFill
        ws.cell(row=4, column=c).fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
    
    for idx, r in enumerate(rows):
        row_num = 5 + idx
        ws.cell(row=row_num, column=1, value=r["proveedor"]).font = Font(name="Segoe UI", size=10)
        ws.cell(row=row_num, column=2, value="TECNOLOGIAS DE LA INFORMACION").font = Font(name="Segoe UI", size=10)
        ws.cell(row=row_num, column=3, value=r["account_number"] or "").font = Font(name="Segoe UI", size=10)
        ws.cell(row=row_num, column=4, value=r["subcuenta_nombre"] or "General TI").font = Font(name="Segoe UI", size=10)
        ws.cell(row=row_num, column=5, value=r["concepto"] or "").font = Font(name="Segoe UI", size=10)
        
        val_cell = ws.cell(row=row_num, column=6, value=float(r["monto_total"] or 0))
        val_cell.font = Font(name="Segoe UI", size=10, bold=True)
        val_cell.number_format = '$#,##0.00'
        
        remanente = float(r["pres_acumulado"] or 0) - float(r["gasto_ejecutado_ant"] or 0)
        if r["metodo_pago"] == "TARJETA":
            rem_cell = ws.cell(row=row_num, column=7, value=remanente)
            rem_cell.font = Font(name="Segoe UI", size=10, bold=True, color="059669" if remanente >= 0 else "DC2626")
            rem_cell.number_format = '$#,##0.00'
        else:
            ws.cell(row=row_num, column=7, value="-").font = Font(name="Segoe UI", size=10)
        
        for c in range(1, 8):
            ws.cell(row=row_num, column=c).border = thin_border
            if c in [6, 7]:
                ws.cell(row=row_num, column=c).alignment = Alignment(horizontal="right")
            else:
                ws.cell(row=row_num, column=c).alignment = Alignment(horizontal="left")
                
    # 6. Escribir periodo
    ws["A3"] = f"Periodo: {mes}/{anio} (No Pagados)"
    ws["A3"].font = Font(name="Segoe UI", size=10, bold=True, color="555555")
    
    # 7. Retornar archivo
    out = io.BytesIO()
    wb.save(out)
    out.seek(0)
    
    filename = f"flujo_proyeccion_{mes:02d}_{anio}.xlsx"
    return StreamingResponse(
        out,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "Access-Control-Expose-Headers": "Content-Disposition"
        }
    )