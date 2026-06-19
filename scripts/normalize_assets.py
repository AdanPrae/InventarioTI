"""
Script de limpieza y normalización para el inventario INV_TIM_HOMOLOGADO.
Corrige: categorías, estatus, recalcula health scores.
"""
import json
import math
from datetime import datetime
from sqlalchemy import create_engine, text

engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')

# Mapa de hoja → categoria canónica (para registros sin tipo_equipo)
SHEET_TO_CATEGORIA = {
    'equipos_computo_operativos': None,   # usar tipo_equipo del extra
    'equipos_computo_educativos': None,
    'equipos_computo_cctv': 'COMPUTADORA CCTV',
    'equipo_computo_remoto': None,
    'equipos_computo_videoconf': None,
    'bodega_equipos_computo': None,
    'tablets_educativas': 'TABLET',
    'tablets_operativas': 'TABLET',
    'camaras': 'CÁMARA',
    'dvr': 'DVR',
    'nvr': 'NVR',
    'servidores': 'SERVIDOR',
    'fuentes_poder': 'FUENTE DE PODER',
    'controladoras_red': 'CONTROLADORA',
    'access_points': 'ACCESS POINT',
    'switches': 'SWITCH',
    'firewalls': 'FIREWALL',
    'pantallas': 'PANTALLA',
    'monitores': 'MONITOR',
    'proyectores': 'PROYECTOR',
    'impresoras': 'IMPRESORA',
    'no_break': 'NO-BREAK',
    'reguladores': 'REGULADOR',
    'ups': 'UPS',
    'bajas': 'BAJA',
}

# Estatus válidos
VALID_STATUS = {'ACTIVO', 'INACTIVA', 'INACTIVO', 'DAÑADO', 'PERDIDO', 'BAJA', 'VENDIDO',
                'EN BODEGA', 'EN TRANSITO', 'SIN ASIGNAR'}

# Normalización de status
STATUS_MAP = {
    'ACTIVA': 'ACTIVO',
    'FUNCIONANDOX': 'ACTIVO',
    'DAÑADO': 'DAÑADO',
}

def clean_status(val):
    if not val:
        return 'ACTIVO'
    v = str(val).strip().upper()
    if v in VALID_STATUS:
        return v
    if v in STATUS_MAP:
        return STATUS_MAP[v]
    # Si el status parece un puesto o departamento (no es un estado válido), usar ACTIVO
    return 'ACTIVO'


def calcular_health(row_extra: dict, purchase_date_str, purchase_cost, status, categoria: str) -> dict:
    """Calcula health_score y health_status para un activo."""
    score = 100.0
    warnings = []

    # 1. Penalización por estado
    if status == 'DAÑADO':
        score -= 60
        warnings.append('Equipo reportado como dañado')
    elif status in ('INACTIVO', 'INACTIVA'):
        score -= 30
        warnings.append('Equipo inactivo')
    elif status in ('BAJA', 'VENDIDO', 'PERDIDO'):
        score = 0
        return {'health_score': 0, 'health_status': 'DADO_DE_BAJA',
                'age_years': None, 'recommendation': 'Equipo dado de baja o fuera de servicio.'}

    # 2. Penalización por antigüedad
    age_years = None
    if purchase_date_str:
        try:
            d = datetime.fromisoformat(str(purchase_date_str)[:10])
            age_years = (datetime.now() - d).days / 365.25
        except:
            pass
    
    # Vida útil esperada por categoría
    cat = (categoria or '').upper()
    if any(c in cat for c in ['LAPTOP', 'MACBOOK', 'IMAC', 'DESKTOP', 'COMPUTADORA', 'COMPUTO', 'AIO']):
        vida_util = 5
    elif any(c in cat for c in ['SERVIDOR']):
        vida_util = 7
    elif any(c in cat for c in ['TABLET']):
        vida_util = 4
    elif any(c in cat for c in ['SWITCH', 'FIREWALL', 'ROUTER', 'ACCESS POINT', 'CONTROLADORA']):
        vida_util = 7
    elif any(c in cat for c in ['CÁMARA', 'CAMARA', 'DVR', 'NVR']):
        vida_util = 7
    elif any(c in cat for c in ['IMPRESORA']):
        vida_util = 6
    elif any(c in cat for c in ['UPS', 'NO-BREAK', 'REGULADOR']):
        vida_util = 5
    else:
        vida_util = 6

    if age_years is not None:
        pct = age_years / vida_util
        if pct >= 1.0:
            score -= 40
            warnings.append(f'Superó vida útil ({age_years:.1f} años > {vida_util} años)')
        elif pct >= 0.8:
            score -= 20
            warnings.append(f'Cercano al fin de vida útil ({age_years:.1f} años)')
        elif pct >= 0.5:
            score -= 10

    # 3. Penalización por campos críticos faltantes
    if not row_extra.get('numero_serie') and not row_extra.get('id_equipo'):
        score -= 10
        warnings.append('Sin número de serie')
    
    # 4. Mantenimiento requerido
    maint = str(row_extra.get('requiere_mantenimiento') or '').upper()
    if 'CRITICO' in maint or 'URGENTE' in maint:
        score -= 20
        warnings.append('Requiere mantenimiento crítico')
    elif 'PREVENTIVO' in maint or 'CORRECTIVO' in maint:
        score -= 10

    score = max(0.0, min(100.0, score))
    
    if score >= 80:
        health_status = 'SALUDABLE'
        rec = 'El equipo está dentro de su vida útil esperada.'
    elif score >= 60:
        health_status = 'ATENCIÓN_PRONTO'
        rec = 'El equipo requiere revisión en los próximos meses.'
    elif score >= 40:
        health_status = 'CRÍTICO'
        rec = 'El equipo está próximo al fin de su vida útil. Planificar reemplazo.'
    else:
        health_status = 'PLAN_REEMPLAZO'
        rec = 'El equipo debe ser reemplazado a la brevedad posible.'
    
    return {
        'health_score': round(score, 1),
        'health_status': health_status,
        'age_years': round(age_years, 2) if age_years is not None else None,
        'recommendation': rec
    }


print("=== LIMPIEZA Y NORMALIZACIÓN DEL INVENTARIO ===\n")

with engine.connect() as db:
    # 1. Normalizar categoría usando tipo_equipo del JSONB extra
    rows = db.execute(text(
        "SELECT id, categoria, extra, status, purchase_date, purchase_cost FROM itam.assets"
    )).fetchall()
    
    updated_cat = 0
    updated_status = 0
    inserted_health = 0
    
    # Primero limpiar la tabla health
    db.execute(text("DELETE FROM itam.asset_health"))
    db.commit()
    
    for row in rows:
        asset_id = row[0]
        sheet_cat = row[1] or ''
        extra_raw = row[2] or {}
        status_raw = row[3] or 'ACTIVO'
        purchase_date = row[4]
        purchase_cost = row[5]
        
        if isinstance(extra_raw, str):
            try:
                extra_raw = json.loads(extra_raw)
            except:
                extra_raw = {}
        
        # --- Categoría canónica ---
        tipo_equipo = str(extra_raw.get('tipo_equipo') or '').strip().upper()
        fallback_cat = SHEET_TO_CATEGORIA.get(sheet_cat)
        
        if tipo_equipo and tipo_equipo not in ('', 'NONE', 'NAN', 'REQUIERE_VERIFICACION'):
            new_cat = tipo_equipo
        elif fallback_cat:
            new_cat = fallback_cat
        else:
            new_cat = sheet_cat.upper().replace('_', ' ')
        
        # --- Status ---
        new_status = clean_status(status_raw)
        
        # --- Update asset ---
        db.execute(text("""
            UPDATE itam.assets 
            SET categoria = :cat, status = :status 
            WHERE id = :id
        """), {'cat': new_cat, 'status': new_status, 'id': asset_id})
        updated_cat += 1
        
        # --- Calcular y guardar health ---
        health = calcular_health(
            extra_raw,
            str(purchase_date) if purchase_date else None,
            purchase_cost,
            new_status,
            new_cat
        )
        
        db.execute(text("""
            INSERT INTO itam.asset_health (asset_id, health_score, health_status, age_years, recommendation, review_date, updated_at)
            VALUES (:asset_id, :health_score, :health_status, :age_years, :recommendation, NOW(), NOW())
        """), {
            'asset_id': asset_id,
            'health_score': health['health_score'],
            'health_status': health['health_status'],
            'age_years': health['age_years'],
            'recommendation': health['recommendation']
        })
        inserted_health += 1
    
    db.commit()
    
    print(f"Activos normalizados: {updated_cat}")
    print(f"Health records insertados: {inserted_health}")
    
    # Mostrar resumen final
    cats_final = db.execute(text("SELECT categoria, COUNT(*) FROM itam.assets GROUP BY categoria ORDER BY COUNT(*) DESC LIMIT 20")).fetchall()
    print("\n--- Categorías finales ---")
    for r in cats_final: print(f"  {r[0]}: {r[1]}")
    
    status_final = db.execute(text("SELECT status, COUNT(*) FROM itam.assets GROUP BY status ORDER BY COUNT(*) DESC")).fetchall()
    print("\n--- Status finales ---")
    for r in status_final: print(f"  {r[0]}: {r[1]}")
    
    health_final = db.execute(text("SELECT health_status, COUNT(*) FROM itam.asset_health GROUP BY health_status ORDER BY COUNT(*) DESC")).fetchall()
    print("\n--- Health status finales ---")
    for r in health_final: print(f"  {r[0]}: {r[1]}")

print("\n=== LIMPIEZA COMPLETA ===")
