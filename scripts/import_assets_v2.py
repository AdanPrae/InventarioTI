r"""
import_assets_v2.py - version final corregida
Ejecutar con:
  D:\SistemasNuevos\InventarioTI\venv\Scripts\python.exe scripts\import_assets_v2.py
"""

import pandas as pd
import psycopg2
import json
from datetime import datetime

DB_CONFIG = {
    "host":     "localhost",
    "port":     5432,
    "dbname":   "postgres",
    "user":     "postgres",
    "password": "Pr0y3ct0r0bt1",
}
EXCEL_PATH = r"D:\SistemasNuevos\InventarioTI\data\INV TIM .xlsx"

# ─── HELPERS ──────────────────────────────────────────────────────────────────
def cn(val):
    if val is None:
        return None
    if isinstance(val, float):
        import math
        if math.isnan(val):
            return None
    s = str(val).strip()
    return None if s in ('', 'nan', 'NaT', 'None', 'NaN') else s

def clean_date(val):
    if cn(val) is None:
        return None
    try:
        d = pd.to_datetime(val, errors='coerce')
        if pd.isna(d):
            return None
        if d.year < 1990 or d.year > 2100:
            return None
        return d.date()
    except Exception:
        return None

def clean_cost(val):
    if cn(val) is None:
        return None
    s = str(val).replace('$', '').replace(',', '').strip()
    try:
        return float(s)
    except Exception:
        return None

def clean_bool(val):
    if cn(val) is None:
        return None
    return str(val).strip().upper() in ('SI', 'SÍ', 'YES', 'TRUE', '1', 'S')

def clean_int(val):
    if cn(val) is None:
        return None
    try:
        return int(float(str(val)))
    except Exception:
        return None

# ─── STATUS ───────────────────────────────────────────────────────────────────
def normalize_status(sheet, row):
    if sheet == 'BAJAS':
        return 'BAJA'
    if sheet == 'TABLETS':
        raw = cn(row.get('Estatus')) or ''
        return {'ACTIVA':'ACTIVO','VENDIDA':'VENDIDO','DAÑADA':'DANADO','PERDIDA':'PERDIDO'}.get(raw.upper(), 'ACTIVO')
    if sheet == 'EQUIPOS':
        mant = (cn(row.get('Mantenimiento')) or '').upper()
        if 'OBSOLETO' in mant:   return 'OBSOLETO'
        if 'ACTUALIZAR' in mant: return 'REQUIERE_ACTUALIZACION'
        return 'ACTIVO'
    raw = (cn(row.get('ESTATUS')) or '').upper().replace('X','').strip()
    if 'FUNCIONANDO' in raw or raw == 'ACTIVO': return 'ACTIVO'
    if 'INACTIVO' in raw:  return 'INACTIVO'
    if 'DAÑADO' in raw or 'DANADO' in raw: return 'DANADO'
    if 'BAJA' in raw:      return 'BAJA'
    return 'ACTIVO'

# ─── CATÁLOGOS ────────────────────────────────────────────────────────────────
_caches = {'itam.locations':{}, 'itam.categories':{}, 'itam.vendors':{}, 'itam.departments':{}}
_mod_cache = {}

def get_or_create(cur, table, name_col, name_val, extra_cols=None):
    if not name_val:
        return None
    name_val = name_val.strip().upper()
    cache = _caches.get(table, {})
    if name_val in cache:
        return cache[name_val]
    cur.execute(f"SELECT id FROM {table} WHERE UPPER({name_col}) = %s", (name_val,))
    row = cur.fetchone()
    if row:
        cache[name_val] = row[0]
        return row[0]
    if extra_cols:
        cols = ', '.join([name_col] + list(extra_cols.keys()))
        vals = ', '.join(['%s'] * (1 + len(extra_cols)))
        cur.execute(f"INSERT INTO {table} ({cols}) VALUES ({vals}) RETURNING id",
                    [name_val] + list(extra_cols.values()))
    else:
        cur.execute(f"INSERT INTO {table} ({name_col}) VALUES (%s) RETURNING id", (name_val,))
    new_id = cur.fetchone()[0]
    cache[name_val] = new_id
    return new_id

def get_or_create_model(cur, brand, model_name_val):
    if not brand and not model_name_val:
        return None
    brand          = (brand or 'DESCONOCIDO').strip().upper()
    model_name_val = (model_name_val or 'DESCONOCIDO').strip().upper()
    key = f"{brand}::{model_name_val}"
    if key in _mod_cache:
        return _mod_cache[key]
    cur.execute(
        "SELECT id FROM itam.asset_models WHERE UPPER(brand)=%s AND UPPER(model_name)=%s",
        (brand, model_name_val)
    )
    row = cur.fetchone()
    if row:
        _mod_cache[key] = row[0]
        return row[0]
    cur.execute(
        "INSERT INTO itam.asset_models (brand, model_name) VALUES (%s, %s) RETURNING id",
        (brand, model_name_val)
    )
    new_id = cur.fetchone()[0]
    _mod_cache[key] = new_id
    return new_id

# ─── BUILD ASSET ──────────────────────────────────────────────────────────────
def build_asset_dict(sheet, row, row_num):
    r = row
    if sheet in ('EQUIPOS', 'BAJAS', 'TABLETS'):
        serial       = cn(r.get('Número de serie'))
        brand        = cn(r.get('Marca'))
        model_val    = cn(r.get('Modelo'))
        location_raw = cn(r.get('Oficina/CDC')) or cn(r.get('CDC'))
        cost         = clean_cost(r.get('COSTO'))
        cost_link    = cn(r.get('ENLACE DE COSTO')) or cn(r.get('LINK FACTURA'))
        vendor_name  = cn(r.get('Proveedor')) or cn(r.get('PROVEEDOR'))
    else:
        serial       = cn(r.get('SERIE')) or cn(r.get('NS'))
        brand        = cn(r.get('MARCA'))
        model_val    = cn(r.get('MODELO'))
        location_raw = cn(r.get('LOCALIDAD'))
        cost         = clean_cost(r.get('COSTO'))
        cost_link    = cn(r.get('LINK DE FACTURA')) or cn(r.get('LINK FACTURA'))
        vendor_name  = cn(r.get('PROVEEDOR'))

    asset_name = (cn(r.get('Nombre de Equipo')) or cn(r.get('NOMBRE DE EQUIPO'))
                  or cn(r.get('EQUIPO')) or cn(r.get('No de Tablet')))

    if not serial and not asset_name:
        return None

    dept_raw = (cn(r.get('Departamento/Espacio físico'))
                or cn(r.get('Departamento/Ubicación'))
                or cn(r.get('Área específico')))

    cat_map = {
        'EQUIPOS':'EQUIPOS DE COMPUTO', 'BAJAS':'EQUIPOS DE COMPUTO',
        'TABLETS':'TABLETS', 'CCTV':'CCTV', 'RED':'RED',
        'PANTALLAS Y CAÑONES':'PANTALLAS Y CAÑONES',
        'IMPRESORAS':'IMPRESORAS', 'UPS Y REGULADORES':'UPS Y REGULADORES',
    }

    extra = {}
    if sheet == 'TABLETS' and cn(r.get('No de Tablet')):
        extra['no_tablet'] = cn(r.get('No de Tablet'))
    if sheet == 'CCTV' and cn(r.get('EQUIPO')):
        extra['equipo_cctv'] = cn(r.get('EQUIPO'))

    comments = cn(r.get('Comentarios'))

    return {
        'serial_number':       serial or f"SIN-SERIE-{sheet}-{row_num}",
        'asset_name':          asset_name,
        'source_sheet':        sheet,
        'source_row':          row_num,
        '_category_name':      cat_map.get(sheet, sheet),
        '_location_raw':       location_raw,
        '_model_brand':        brand,
        '_model_val':          model_val,
        '_vendor_name':        vendor_name,
        '_dept_raw':           dept_raw,
        'status':              normalize_status(sheet, r),
        'purchase_date':       clean_date(r.get('Adquisición')),
        'purchase_cost':       cost,
        'cost_link':           cost_link,
        'os_name':             cn(r.get('SISTEMA OPERATIVO')) or cn(r.get('Sistema Operativo')),
        'ram_text':            cn(r.get('RAM')),
        'cpu_text':            cn(r.get('Procesador')),
        'cpu_generation':      clean_int(r.get('Generacion')),
        'storage_1_text':      cn(r.get('Almacenamiento 1')),
        'storage_2_text':      cn(r.get('Almacenamiento 2')),
        'device_form_factor':  cn(r.get('Tipo')) or cn(r.get('TIPO')) or cn(r.get('TIPO DE EQUIPO')),
        'program':             cn(r.get('Programa')),
        'assigned_user':       cn(r.get('Usuario')),
        'assigned_position':   cn(r.get('Asignada')),
        'user_type':           cn(r.get('Tipo de usuario')),
        'office_cdc_raw':      location_raw,
        'acquisition_type':    cn(r.get('Tipo\nActivo')) or cn(r.get('Tipo de Activo')) or cn(r.get('TIPO ACTIVO')),
        'lease_details':       cn(r.get('Arrendamiento')),
        'has_insurance':       clean_bool(r.get('Seguro')),
        'ip_assigned_raw':     cn(r.get('IP Asignada')),
        'mac_lan_raw':         cn(r.get('MAC LAN')),
        'mac_wifi_raw':        cn(r.get('MAC WIFI')),
        'license_os':          cn(r.get('Licencia SO')),
        'license_office':      cn(r.get('Licencia Office')),
        'antivirus':           cn(r.get('Antivirus')),
        'anydesk_id':          cn(r.get('ACCESO ANYDESK')),
        'anydesk_password':    cn(r.get('CONTRASEÑA ANYDESK')),
        'channel_or_port':     cn(r.get('CANAL / PUERTO')),
        'connected_equipment': cn(r.get('EQUIPO CONECTADO')),
        'source_updated_by':   cn(r.get('Actualizado por')),
        'source_updated_at':   clean_date(r.get('Fecha')),
        'comments_raw':        comments,
        'notes':               comments,
        'extra':               json.dumps(extra),
    }

# ─── MAIN ─────────────────────────────────────────────────────────────────────
def main():
    print(f"[{datetime.now():%H:%M:%S}] Conectando a PostgreSQL...")
    conn = psycopg2.connect(**DB_CONFIG)
    cur  = conn.cursor()

    print("Limpiando tablas para re-importacion...")
    for t in ['itam.asset_health','itam.alerts','itam.warranties','itam.assets']:
        cur.execute(f"TRUNCATE {t} RESTART IDENTITY CASCADE")
    conn.commit()

    sheets_order = ['EQUIPOS','TABLETS','CCTV','RED',
                    'PANTALLAS Y CAÑONES','IMPRESORAS','UPS Y REGULADORES','BAJAS']

    total_ins = total_skip = total_err = 0
    seen_serials = set()

    for sheet in sheets_order:
        print(f"\n-- Procesando hoja: {sheet} --")
        df = pd.read_excel(EXCEL_PATH, sheet_name=sheet)
        df = df[[c for c in df.columns if not str(c).startswith('Unnamed')]]
        df = df.where(pd.notnull(df), None)

        ins = skip = err = 0

        for row_num, row in enumerate(df.to_dict('records'), start=2):
            asset = build_asset_dict(sheet, row, row_num)
            if asset is None:
                skip += 1
                continue

            serial = asset['serial_number']
            if serial in seen_serials:
                skip += 1
                continue
            seen_serials.add(serial)

            try:
                cat_id = get_or_create(cur, 'itam.categories', 'name', asset.pop('_category_name'))
                loc_id = get_or_create(cur, 'itam.locations',  'name', asset.pop('_location_raw'),
                                       extra_cols={'location_type': 'UBICACION'})
                mod_id = get_or_create_model(cur, asset.pop('_model_brand'), asset.pop('_model_val'))
                ven_id = get_or_create(cur, 'itam.vendors',     'name', asset.pop('_vendor_name'))
                dep_id = get_or_create(cur, 'itam.departments', 'name', asset.pop('_dept_raw'))

                asset['category_id']   = cat_id
                asset['location_id']   = loc_id
                asset['model_id']      = mod_id
                asset['vendor_id']     = ven_id
                asset['department_id'] = dep_id

                cols = list(asset.keys())
                vals = [asset[c] for c in cols]
                cur.execute(
                    f"INSERT INTO itam.assets ({', '.join(cols)}) VALUES ({', '.join(['%s']*len(cols))})",
                    vals
                )
                conn.commit()
                ins += 1

            except Exception as e:
                conn.rollback()
                err += 1
                if err <= 5:   # solo muestra los primeros 5 errores por hoja
                    print(f"  ERROR fila {row_num}: {e}")

        print(f"  OK {ins} insertados | {skip} omitidos | {err} errores")
        total_ins += ins; total_skip += skip; total_err += err

    cur.close()
    conn.close()
    print(f"""
+--------------------------------------+
  IMPORTACION COMPLETA
  Insertados : {total_ins}
  Omitidos   : {total_skip} (vacios/duplicados)
  Errores    : {total_err}
+--------------------------------------+
""")

if __name__ == '__main__':
    main()