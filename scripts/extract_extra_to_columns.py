"""
Extract fields from the 'extra' JSONB column into proper DB columns.
This fixes the issue where clicking an asset in the modal shows empty fields.
Maps: sistema_operativo -> os_name, ram -> ram, procesador -> cpu, etc.
Also populates assigned_to, assigned_position, departamento, ownership_type, etc.
"""
from sqlalchemy import create_engine, text
import json
from datetime import datetime

engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')

# Mapping from extra JSON keys -> DB columns
FIELD_MAP = {
    # Technical specs
    'sistema_operativo': 'os_name',
    'ram': 'ram',
    'procesador': 'cpu',
    'generacion_procesador': 'cpu_generation',
    'almacenamiento_1': 'storage_1',
    'almacenamiento_2': 'storage_2',
    'direccion_ip': 'ip_address',
    'mac_lan': 'mac_lan',
    'mac_wifi': 'mac_wifi',
    'licencia_so': 'license_os',
    'licencia_office': 'license_office',
    'antivirus': 'antivirus',
    'acceso_anydesk': 'anydesk_id',
    'contrasena_anydesk': 'anydesk_password',
    # Assignment
    'usuario_asignado': 'assigned_to',
    'Puesto_Posicion': 'assigned_position',
    'programa_asociado': 'program',
    # Device info
    'nombre_equipo': 'hostname',
    'tipo_equipo': 'device_form_factor',
    'tipo_activo': 'ownership_type',
    'comentarios': 'notes',
    'enlace_factura': 'cost_link',
    # Network equipment
    'canal_puerto': 'channel_or_port',
    'equipo_conectado': 'connected_equipment',
    'mac_address': 'mac_lan',
}

# Date fields in extra that need special parsing
DATE_FIELDS = {
    'fecha_adquisicion': 'purchase_date',
    'anio_adquisicion': 'purchase_date',
}

def parse_date(val):
    if val is None:
        return None
    if isinstance(val, str):
        val = val.strip()
        if val.upper() in ('REQUIERE_VERIFICACION', '', 'NAN', 'NONE'):
            return None
        # Try ISO
        for fmt in ('%Y-%m-%dT%H:%M:%S', '%Y-%m-%d', '%d/%m/%Y', '%Y-%m-%dT%H:%M:%SZ'):
            try:
                return datetime.strptime(val, fmt).strftime('%Y-%m-%d')
            except ValueError:
                continue
        # Try year only
        try:
            y = int(float(val))
            if 1990 < y < 2030:
                return f"{y}-01-01"
        except:
            pass
    elif isinstance(val, (int, float)):
        y = int(val)
        if 1990 < y < 2030:
            return f"{y}-01-01"
    return None

def clean_str(v):
    if v is None:
        return None
    s = str(v).strip()
    if s.upper() in ('REQUIERE_VERIFICACION', 'NAN', 'NONE', ''):
        return None
    return s

def map_ownership(val):
    if not val:
        return None
    v = str(val).upper().strip()
    if v in ('COMPRADO', 'DONADO', 'RENTADO'):
        return v
    return None

with engine.connect() as db:
    rows = db.execute(text("SELECT id, extra FROM itam.assets WHERE extra IS NOT NULL")).fetchall()
    print(f"Processing {len(rows)} assets...")
    
    updated = 0
    for row in rows:
        asset_id = row[0]
        extra = row[1]
        if isinstance(extra, str):
            try:
                extra = json.loads(extra)
            except:
                continue
        if not isinstance(extra, dict):
            continue
        
        updates = {}
        
        # Map string fields
        for extra_key, db_col in FIELD_MAP.items():
            val = extra.get(extra_key)
            cleaned = clean_str(val)
            if cleaned:
                # Special handling
                if db_col == 'ownership_type':
                    cleaned = map_ownership(cleaned)
                if cleaned:
                    updates[db_col] = cleaned
        
        # Map date fields
        for extra_key, db_col in DATE_FIELDS.items():
            if db_col not in updates or updates[db_col] is None:
                val = extra.get(extra_key)
                parsed = parse_date(val)
                if parsed:
                    updates[db_col] = parsed
        
        # Extract purchase_cost from 'costo'
        costo = extra.get('costo')
        if costo is not None:
            try:
                cost_val = float(str(costo).replace(',', '').strip())
                if cost_val > 0:
                    updates['purchase_cost'] = cost_val
            except:
                pass
        
        # Departamento from programa_asociado
        prog = extra.get('programa_asociado')
        if prog and clean_str(prog):
            updates['departamento'] = clean_str(prog)
        
        # Fix assigned_to: don't append position
        user = clean_str(extra.get('usuario_asignado'))
        pos = clean_str(extra.get('Puesto_Posicion'))
        if user:
            updates['assigned_to'] = user
        if pos:
            updates['assigned_position'] = pos
        
        if not updates:
            continue
        
        # Build dynamic UPDATE
        set_parts = []
        params = {'id': asset_id}
        for col, val in updates.items():
            set_parts.append(f"{col} = :{col}")
            params[col] = val
        
        if set_parts:
            sql = f"UPDATE itam.assets SET {', '.join(set_parts)}, updated_at = NOW() WHERE id = :id"
            try:
                db.execute(text(sql), params)
                updated += 1
            except Exception as e:
                print(f"  Error on asset {asset_id}: {e}")
    
    db.commit()
    print(f"\nExtraction complete. Updated {updated}/{len(rows)} assets.")
    
    # Verify a sample
    sample = db.execute(text("""
        SELECT id, asset_tag, categoria, os_name, ram, cpu, storage_1, 
               assigned_to, assigned_position, purchase_date, ownership_type, departamento
        FROM itam.assets 
        WHERE os_name IS NOT NULL 
        LIMIT 5
    """)).fetchall()
    print("\nSample of populated records:")
    for s in sample:
        print(f"  {s}")
