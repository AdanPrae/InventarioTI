import pandas as pd
import math
from datetime import datetime
from sqlalchemy import create_engine, text
import json
import numpy as np

def clean_val(v):
    if pd.isna(v): return None
    if isinstance(v, str) and v.strip().upper() == 'REQUIERE_VERIFICACION': return None
    if isinstance(v, float) and math.isnan(v): return None
    return v

engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
excel_path = 'D:/SistemasNuevos/InventarioTI/data/INV_TIM_HOMOLOGADO.xlsx'

xl = pd.ExcelFile(excel_path)

inserted = 0

with engine.connect() as db:
    # We clear the existing assets table to recreate the inventory
    # CASCADE will wipe alerts, warranties, expenses linked to these assets.
    print("Truncating assets...")
    db.execute(text("TRUNCATE TABLE itam.assets CASCADE"))
    db.commit()
    
    for sheet_name in xl.sheet_names:
        print(f"Processing sheet: {sheet_name}")
        df = pd.read_excel(excel_path, sheet_name=sheet_name)
        
        # Strip column names
        df.columns = [c.strip() if isinstance(c, str) else c for c in df.columns]
        
        for _, row in df.iterrows():
            row_dict = {k: clean_val(v) for k, v in row.to_dict().items()}
            if not row_dict.get('id_equipo'):
                continue
            
            asset_tag = str(row_dict.get('id_equipo'))
            asset_name = str(row_dict.get('nombre_equipo') or '')
            serial_number = str(row_dict.get('numero_serie') or '')
            categoria = str(row_dict.get('categoria_equipo') or sheet_name)
            ubicacion = str(row_dict.get('oficina_cdc') or '')
            marca = str(row_dict.get('marca') or '')
            modelo = str(row_dict.get('modelo') or '')
            proveedor = str(row_dict.get('proveedor') or '')
            
            # Status
            status = str(row_dict.get('estatus') or 'ACTIVO').upper()
            
            # Assigned
            assigned_to = str(row_dict.get('usuario_asignado') or '')
            if row_dict.get('Puesto_Posicion'):
                assigned_to += f" ({row_dict.get('Puesto_Posicion')})"
                
            # Date
            purchase_date = None
            if 'fecha_adquisicion' in row_dict and isinstance(row_dict['fecha_adquisicion'], datetime):
                purchase_date = row_dict['fecha_adquisicion'].strftime('%Y-%m-%d')
            elif 'anio_adquisicion' in row_dict and isinstance(row_dict['anio_adquisicion'], (int, float)):
                try:
                    purchase_date = f"{int(row_dict['anio_adquisicion'])}-01-01"
                except: pass
                
            # Cost
            purchase_cost = row_dict.get('costo')
            try: purchase_cost = float(purchase_cost) if purchase_cost else None
            except: purchase_cost = None
            
            ip_address = str(row_dict.get('direccion_ip') or '')
            mac_lan = str(row_dict.get('mac_lan') or row_dict.get('mac_address') or '')
            mac_wifi = str(row_dict.get('mac_wifi') or '')
            
            # All other fields to extra
            extra = {}
            for k, v in row_dict.items():
                # JSON conversion friendly
                if isinstance(v, (datetime, pd.Timestamp)):
                    extra[k] = v.isoformat()
                elif isinstance(v, (int, float, str, bool)):
                    extra[k] = v
                elif v is not None:
                    extra[k] = str(v)
            
            # Additional table required fields missing in raw
            is_in_storage = True if status == 'EN BODEGA' else False
            is_leased = True if str(row_dict.get('tipo_activo')) == 'RENTADO' else False
            
            sql = text("""
                INSERT INTO itam.assets (
                    asset_tag, asset_name, serial_number, status,
                    purchase_date, purchase_cost, assigned_to, ip_address,
                    mac_lan, mac_wifi, extra, is_in_storage, is_leased,
                    created_at, updated_at,
                    ubicacion, categoria, proveedor, marca, modelo
                ) VALUES (
                    :asset_tag, :asset_name, :serial_number, :status,
                    :purchase_date, :purchase_cost, :assigned_to, :ip_address,
                    :mac_lan, :mac_wifi, :extra, :is_in_storage, :is_leased,
                    NOW(), NOW(),
                    :ubicacion, :categoria, :proveedor, :marca, :modelo
                )
            """)
            
            # Fix empty strings for numbers if they slip
            db.execute(sql, {
                'asset_tag': asset_tag[:255] if asset_tag else None,
                'asset_name': asset_name[:255] if asset_name else None,
                'serial_number': serial_number[:255] if serial_number else None,
                'status': status[:50],
                'purchase_date': purchase_date,
                'purchase_cost': purchase_cost,
                'assigned_to': assigned_to[:255] if assigned_to else None,
                'ip_address': ip_address[:255] if ip_address else None,
                'mac_lan': mac_lan[:255] if mac_lan else None,
                'mac_wifi': mac_wifi[:255] if mac_wifi else None,
                'extra': json.dumps(extra),
                'is_in_storage': is_in_storage,
                'is_leased': is_leased,
                'ubicacion': ubicacion,
                'categoria': categoria,
                'proveedor': proveedor,
                'marca': marca,
                'modelo': modelo
            })
            inserted += 1
            
    db.commit()
    print(f"Successfully inserted {inserted} assets.")
