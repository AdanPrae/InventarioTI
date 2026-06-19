from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.database import get_db
import base64
import os
import shutil

router = APIRouter(prefix="/maintenance", tags=["maintenance"])

# ================= FAMILIAS Y CONFIG =================
@router.get("/familias")
def list_familias(db: Session = Depends(get_db)):
    rows = db.execute(text("SELECT * FROM itam.familias_mantenimiento ORDER BY nombre")).mappings().all()
    familias = [dict(r) for r in rows]
    for f in familias:
        cats = db.execute(text("SELECT categoria_nombre FROM itam.familia_categoria_map WHERE familia_id = :fid"), {"fid": f["id"]}).fetchall()
        f["categorias"] = [c[0] for c in cats]
    return familias

@router.get("/config")
def get_config(db: Session = Depends(get_db)):
    rows = db.execute(text("SELECT clave, valor FROM itam.config_mantenimiento")).fetchall()
    return {r[0]: r[1] for r in rows}

# ================= ORDENES DE MANTENIMIENTO =================
@router.get("/ordenes")
def list_ordenes(limit: int = 50, skip: int = 0, db: Session = Depends(get_db)):
    query = """
    SELECT o.*, a.asset_tag, a.asset_name, a.categoria, a.marca, a.modelo, a.serial_number,
           u1.full_name as analista_asignado, u2.full_name as analista_realizo
    FROM itam.ordenes_mantenimiento o
    JOIN itam.assets a ON o.equipo_id = a.id
    LEFT JOIN itam.users u1 ON o.analista_asignado_id = u1.id
    LEFT JOIN itam.users u2 ON o.analista_realizo_id = u2.id
    ORDER BY o.id DESC LIMIT :limit OFFSET :skip
    """
    rows = db.execute(text(query), {"limit": limit, "skip": skip}).mappings().all()
    return [dict(r) for r in rows]

@router.post("/ordenes")
def create_orden(data: dict, db: Session = Depends(get_db)):
    # Validar REGLA EDUCATIVA
    asset = db.execute(text("SELECT tipo_uso_equipo FROM itam.assets WHERE id = :id"), {"id": data["equipo_id"]}).fetchone()
    if asset and asset[0] == 'Educativo' and data["tipo_servicio"] == 'preventivo':
        raise HTTPException(400, "Los equipos educativos no aplican para mantenimiento preventivo automático.")
        
    # Auto folio
    row = db.execute(text("SELECT MAX(CAST(SPLIT_PART(folio, '-', 3) AS INTEGER)) FROM itam.ordenes_mantenimiento WHERE folio LIKE 'ORD-%'")).fetchone()
    next_num = (row[0] or 0) + 1 if row else 1
    import datetime
    year = datetime.datetime.now().year
    folio = f"ORD-{year}-{next_num:05d}"
    
    try:
        # Insert
        query = """
        INSERT INTO itam.ordenes_mantenimiento (folio, equipo_id, tipo_servicio, estado, prioridad, diagnostico_inicial, analista_asignado_id, fecha_programada, estado_equipo_previo)
        VALUES (:folio, :equipo_id, :tipo_servicio, 'abierta', :prioridad, :diagnostico_inicial, :analista_asignado_id, :fecha_programada, (SELECT status FROM itam.assets WHERE id = :equipo_id))
        RETURNING id
        """
        result = db.execute(text(query), {
            "folio": folio,
            "equipo_id": data["equipo_id"],
            "tipo_servicio": data["tipo_servicio"],
            "prioridad": data.get("prioridad", "media"),
            "diagnostico_inicial": data.get("diagnostico_inicial"),
            "analista_asignado_id": data.get("analista_asignado_id") if data.get("analista_asignado_id") else None,
            "fecha_programada": data.get("fecha_programada") if data.get("fecha_programada") else None
        })
        orden_id = result.fetchone()[0]
        
        # Auto-generate checklist items based on tipo_servicio and plantilla
        checklist_items = []
        
        asset = db.execute(text("SELECT categoria FROM itam.assets WHERE id = :id"), {"id": data["equipo_id"]}).fetchone()
        categoria = asset[0] if asset else ""

        plantilla = db.execute(text("""
            SELECT p.items_json 
            FROM itam.plantillas_checklist p
            JOIN itam.familias_mantenimiento f ON p.familia_id = f.id
            WHERE f.nombre = :cat AND p.tipo_servicio = :tipo AND p.activo = true
            ORDER BY p.id DESC LIMIT 1
        """), {"cat": categoria, "tipo": data["tipo_servicio"]}).fetchone()

        if plantilla and plantilla[0]:
            checklist_items = plantilla[0]
        else:
            if data["tipo_servicio"] == 'preventivo':
                checklist_items = [
                    "Limpieza interna y externa de componentes",
                    "Revisión de ventiladores y disipadores",
                    "Verificación de temperaturas y voltajes",
                    "Actualización de parches de seguridad y SO",
                    "Revisión de cables y conexiones"
                ]
            elif data["tipo_servicio"] == 'correctivo':
                checklist_items = [
                    "Diagnóstico de falla de hardware reportada",
                    "Diagnóstico de falla de software reportada",
                    "Reemplazo o reparación de componente dañado",
                    "Pruebas de funcionamiento post-reparación"
                ]
            
        for item in checklist_items:
            db.execute(text("""
            INSERT INTO itam.checklist_orden (orden_id, item_nombre, estado)
            VALUES (:oid, :desc, 'pendiente')
            """), {"oid": orden_id, "desc": item})
            
        # Cambiar estado del equipo
        nuevo_estado = 'En mantenimiento' if data["tipo_servicio"] == 'preventivo' else 'En reparación'
        if data["tipo_servicio"] == 'garantia': nuevo_estado = 'En garantía'
        db.execute(text("UPDATE itam.assets SET status = :st WHERE id = :id"), {"st": nuevo_estado, "id": data["equipo_id"]})
        
        db.commit()
        return {"id": orden_id, "folio": folio}
    except Exception as e:
        db.rollback()
        import traceback
        traceback.print_exc()
        raise HTTPException(400, str(e))

@router.delete("/ordenes/{id}")
def delete_orden(id: int, db: Session = Depends(get_db)):
    # Check if we need to return refacciones to stock
    refacciones_usadas = db.execute(text("SELECT * FROM itam.refacciones_orden WHERE orden_id = :id AND (estado = 'reservada' OR estado = 'aplicada')"), {"id": id}).mappings().all()
    for ref in refacciones_usadas:
        if ref["refaccion_inventario_id"] and ref["estado"] == 'aplicada':
            db.execute(text("UPDATE itam.refacciones_inventario SET stock_actual = stock_actual + :cant WHERE id = :inv_id"), 
                       {"cant": ref["cantidad"], "inv_id": ref["refaccion_inventario_id"]})
    
    # Update equipment status to Operativo (as fallback, only if order is not programada)
    orden = db.execute(text("SELECT equipo_id, estado FROM itam.ordenes_mantenimiento WHERE id = :id"), {"id": id}).fetchone()
    if orden and orden[1] != 'programada':
        db.execute(text("UPDATE itam.assets SET status = 'Operativo' WHERE id = :eid"), {"eid": orden[0]})
        
    db.execute(text("DELETE FROM itam.ordenes_mantenimiento WHERE id = :id"), {"id": id})
    # Eliminar generadas automáticamente si era la orden origen
    db.execute(text("DELETE FROM itam.ordenes_mantenimiento WHERE orden_origen_id = :id"), {"id": id})
    
    db.commit()
    return {"status": "ok"}

@router.put("/ordenes/{id}")
def update_orden(id: int, data: dict, db: Session = Depends(get_db)):
    orden = db.execute(text("SELECT equipo_id FROM itam.ordenes_mantenimiento WHERE id = :id"), {"id": id}).fetchone()
    if not orden:
        raise HTTPException(404, "Orden no encontrada")
        
    query = """
    UPDATE itam.ordenes_mantenimiento
    SET prioridad = :prioridad,
        diagnostico_inicial = :diagnostico_inicial,
        analista_asignado_id = :analista_asignado_id,
        fecha_programada = :fecha_programada,
        tipo_servicio = :tipo_servicio
    WHERE id = :id
    """
    db.execute(text(query), {
        "id": id,
        "prioridad": data.get("prioridad"),
        "diagnostico_inicial": data.get("diagnostico_inicial"),
        "analista_asignado_id": data.get("analista_asignado_id") if data.get("analista_asignado_id") else None,
        "fecha_programada": data.get("fecha_programada") if data.get("fecha_programada") else None,
        "tipo_servicio": data.get("tipo_servicio")
    })
    
    nuevo_estado = 'En mantenimiento' if data.get("tipo_servicio") == 'preventivo' else 'En reparación'
    if data.get("tipo_servicio") == 'garantia': nuevo_estado = 'En garantía'
    db.execute(text("UPDATE itam.assets SET status = :st WHERE id = :equipo_id"), {"st": nuevo_estado, "equipo_id": orden[0]})
    
    db.commit()
    return {"status": "ok"}

@router.put("/ordenes/{id}/reprogramar")
def reprogramar_orden(id: int, data: dict, db: Session = Depends(get_db)):
    orden = db.execute(text("SELECT notas FROM itam.ordenes_mantenimiento WHERE id = :id"), {"id": id}).fetchone()
    if not orden:
        raise HTTPException(404, "Orden no encontrada")
    
    nueva_fecha = data.get("fecha_programada")
    motivo = data.get("motivo")
    if not nueva_fecha or not motivo:
        raise HTTPException(400, "Fecha y motivo requeridos")
        
    import datetime
    nota_reprogramacion = f"\\n[{datetime.datetime.now().strftime('%Y-%m-%d %H:%M')}] Reprogramada a {nueva_fecha}. Motivo: {motivo}"
    notas_actuales = orden[0] or ""
    notas_nuevas = notas_actuales + nota_reprogramacion

    db.execute(text("UPDATE itam.ordenes_mantenimiento SET fecha_programada = :fp, notas = :notas WHERE id = :id"), 
               {"fp": nueva_fecha, "notas": notas_nuevas, "id": id})
    db.commit()
    return {"status": "ok"}

@router.post("/programar")
def programar_mantenimiento(data: dict, db: Session = Depends(get_db)):
    equipo_id = data.get("equipo_id")
    fecha_inicio_str = data.get("fecha_inicio")
    tipo = data.get("tipo_servicio", "preventivo")
    notas_base = data.get("notas", "")
    
    if not equipo_id or not fecha_inicio_str:
        raise HTTPException(400, "Equipo y fecha de inicio requeridos")
        
    equipo = db.execute(text("SELECT categoria FROM itam.assets WHERE id = :id"), {"id": equipo_id}).fetchone()
    if not equipo:
        raise HTTPException(404, "Equipo no encontrado")
        
    cat = (equipo[0] or "").upper()
    
    # Frecuencias en meses
    freq_map = {
        'LAPTOP': 6, 'DESKTOP': 6, 'AIO': 6, 'TABLET': 6,
        'SERVIDOR': 3, 
        'CAMARA': 3,
        'PTZ': 3, 'DVR': 3, 'NVR': 3,
        'ACCESS POINT': 6, 'SWITCH': 6, 'CONTROLADORA': 6, 'CONMUTADOR': 6,
        'NO-BREAK': 3, 'UPS': 3, 'UPS/RESPALDO': 3,
        'REGULADOR': 12, 'FUENTES DE PODER': 12, 'MONITOR': 12, 'PANTALLA': 12,
        'PROYECTOR': 6, 'IMPRESORA': 3, 'IMPRESORA LASER': 3, 'IMPRESORA DE CREDENCIALES': 3, 'ESCANER': 6
    }
    
    meses_freq = freq_map.get(cat, 6) # Default 6 meses
    
    from datetime import datetime
    from dateutil.relativedelta import relativedelta
    
    fecha_actual = datetime.strptime(fecha_inicio_str, '%Y-%m-%d').date()
    fecha_fin = datetime.now().date() + relativedelta(years=2)
    
    if fecha_actual > fecha_fin:
        fecha_fin = fecha_actual + relativedelta(years=2)
        
    fechas = []
    while fecha_actual <= fecha_fin:
        fechas.append(fecha_actual)
        fecha_actual = fecha_actual + relativedelta(months=meses_freq)
        
    if not fechas:
        return {"status": "ok", "generadas": 0}
        
    generadas = 0
    origen_id = None
    
    for idx, f in enumerate(fechas):
        prefix = "ORD"
        res = db.execute(text("SELECT MAX(CAST(SPLIT_PART(folio, '-', 3) AS INTEGER)) FROM itam.ordenes_mantenimiento WHERE folio LIKE :prefix || '-%'"), {"prefix": prefix}).fetchone()
        next_num = (res[0] or 0) + 1
        year = datetime.now().year
        folio = f"{prefix}-{year}-{next_num:05d}"
        
        res_insert = db.execute(text("""
            INSERT INTO itam.ordenes_mantenimiento 
            (folio, equipo_id, tipo_servicio, estado, prioridad, fecha_programada, notas, orden_origen_id)
            VALUES (:folio, :eq, :tipo, 'programada', 'media', :fp, :notas, :origen)
            RETURNING id
        """), {
            "folio": folio,
            "eq": equipo_id,
            "tipo": tipo,
            "fp": f.strftime('%Y-%m-%d'),
            "notas": notas_base,
            "origen": origen_id
        }).fetchone()
        
        if idx == 0:
            origen_id = res_insert[0]
            # Actualizamos la primera para que su orden_origen_id sea ella misma (o dejamos null)
            # Mejor la dejamos con su propio id para poder eliminar la cadena
            db.execute(text("UPDATE itam.ordenes_mantenimiento SET orden_origen_id = :id WHERE id = :id"), {"id": origen_id})
            
        generadas += 1
        
    db.commit()
    return {"status": "ok", "generadas": generadas, "frecuencia_meses": meses_freq}

@router.put("/ordenes/{id}/estado")
def update_orden_estado(id: int, data: dict, db: Session = Depends(get_db)):
    nuevo_estado = data.get("estado")
    if not nuevo_estado:
        raise HTTPException(400, "Estado requerido")
        
    db.execute(text("UPDATE itam.ordenes_mantenimiento SET estado = :est WHERE id = :id"), {"est": nuevo_estado, "id": id})
    
    # Si el estado es cerrada, o cancelada, regresamos el equipo a Operativo si estaba en reparación
    if nuevo_estado in ['cerrada', 'cancelada']:
        orden = db.execute(text("SELECT equipo_id FROM itam.ordenes_mantenimiento WHERE id = :id"), {"id": id}).fetchone()
        if orden:
            db.execute(text("UPDATE itam.assets SET status = 'Operativo' WHERE id = :eid"), {"eid": orden[0]})
    
    db.commit()
    return {"status": "ok"}

@router.get("/ordenes/{id}")
def get_orden(id: int, db: Session = Depends(get_db)):
    query = """
    SELECT o.*, u1.full_name as analista_asignado, u2.full_name as analista_realizo
    FROM itam.ordenes_mantenimiento o
    LEFT JOIN itam.users u1 ON o.analista_asignado_id = u1.id
    LEFT JOIN itam.users u2 ON o.analista_realizo_id = u2.id
    WHERE o.id = :id
    """
    orden = db.execute(text(query), {"id": id}).mappings().fetchone()
    if not orden: raise HTTPException(404, "Orden no encontrada")
    orden_dict = dict(orden)
    
    # Get asset details
    asset = db.execute(text("SELECT * FROM itam.assets WHERE id = :id"), {"id": orden_dict["equipo_id"]}).mappings().fetchone()
    orden_dict["equipo"] = dict(asset) if asset else None
    
    # Get lists
    orden_dict["checklist"] = [dict(r) for r in db.execute(text("SELECT * FROM itam.checklist_orden WHERE orden_id = :id ORDER BY id ASC"), {"id": id}).mappings().all()]
    
    acciones_query = """
    SELECT a.*, c.nombre as catalogo_nombre, u.full_name as realizado_por
    FROM itam.acciones_correctivas_orden a
    LEFT JOIN itam.acciones_correctivas_catalogo c ON a.accion_catalogo_id = c.id
    LEFT JOIN itam.users u ON a.realizado_por_id = u.id
    WHERE a.orden_id = :id ORDER BY a.id DESC
    """
    orden_dict["acciones"] = [dict(r) for r in db.execute(text(acciones_query), {"id": id}).mappings().all()]
    orden_dict["refacciones"] = [dict(r) for r in db.execute(text("SELECT * FROM itam.refacciones_orden WHERE orden_id = :id"), {"id": id}).mappings().all()]
    orden_dict["evidencias"] = [dict(r) for r in db.execute(text("SELECT * FROM itam.evidencias_orden WHERE orden_id = :id"), {"id": id}).mappings().all()]
    
    return orden_dict

@router.get("/ordenes/{id}/checklist")
def get_checklist(id: int, db: Session = Depends(get_db)):
    rows = db.execute(text("SELECT * FROM itam.checklist_orden WHERE orden_id = :id ORDER BY id ASC"), {"id": id}).mappings().all()
    return [dict(r) for r in rows]

@router.put("/ordenes/{id}/checklist/{item_id}")
def update_checklist_item(id: int, item_id: int, data: dict, db: Session = Depends(get_db)):
    db.execute(text("UPDATE itam.checklist_orden SET estado = :est WHERE id = :item_id AND orden_id = :id"), 
               {"est": data.get("estado", "pendiente"), "item_id": item_id, "id": id})
    db.commit()
    return {"status": "ok"}

@router.get("/ordenes/{id}/acciones")
def get_acciones(id: int, db: Session = Depends(get_db)):
    query = """
    SELECT a.*, c.nombre as catalogo_nombre
    FROM itam.acciones_correctivas_orden a
    LEFT JOIN itam.acciones_correctivas_catalogo c ON a.accion_catalogo_id = c.id
    WHERE a.orden_id = :id
    ORDER BY a.id DESC
    """
    rows = db.execute(text(query), {"id": id}).mappings().all()
    return [dict(r) for r in rows]

@router.post("/ordenes/{id}/acciones")
def add_accion(id: int, data: dict, db: Session = Depends(get_db)):
    db.execute(text("""
    INSERT INTO itam.acciones_correctivas_orden (orden_id, accion_catalogo_id, descripcion, es_mejora_equipo, campo_actualizar, valor_nuevo, realizado_por_id)
    VALUES (:o_id, :cat_id, :desc, :mejora, :campo, :valor, :user_id)
    """), {
        "o_id": id, 
        "cat_id": data.get("accion_catalogo_id") if data.get("accion_catalogo_id") else None, 
        "desc": data.get("descripcion", data.get("descripcion_custom", "")),
        "mejora": data.get("es_mejora_equipo", False), 
        "campo": data.get("campo_actualizar"),
        "valor": data.get("valor_nuevo"), 
        "user_id": data.get("realizado_por_id")
    })
    db.commit()
    return {"status": "ok"}

@router.post("/ordenes/{id}/refacciones")
def add_refaccion(id: int, data: dict, db: Session = Depends(get_db)):
    db.execute(text("""
    INSERT INTO itam.refacciones_orden (orden_id, refaccion_inventario_id, nombre, descripcion, cantidad, costo_unitario, costo_total, estado)
    VALUES (:o_id, :inv_id, :nom, :desc, :cant, :cu, :ct, 'reservada')
    """), {
        "o_id": id, 
        "inv_id": data.get("refaccion_inventario_id"),
        "nom": data.get("nombre"), 
        "desc": data.get("descripcion"), 
        "cant": data.get("cantidad", 1),
        "cu": data.get("costo_unitario", 0), 
        "ct": data.get("costo_unitario", 0) * data.get("cantidad", 1)
    })
    db.commit()
    return {"status": "ok"}

@router.delete("/acciones/{id}")
def delete_accion(id: int, db: Session = Depends(get_db)):
    db.execute(text("DELETE FROM itam.acciones_correctivas_orden WHERE id = :id"), {"id": id})
    db.commit()
    return {"status": "ok"}

@router.get("/ordenes/{id}/refacciones")
def get_refacciones(id: int, db: Session = Depends(get_db)):
    query = """
    SELECT r.*, i.nombre as inventario_nombre 
    FROM itam.refacciones_orden r
    LEFT JOIN itam.refacciones_inventario i ON r.refaccion_inventario_id = i.id
    WHERE r.orden_id = :id 
    ORDER BY r.id DESC
    """
    rows = db.execute(text(query), {"id": id}).mappings().all()
    # Merge names if 'nombre' is empty
    result = []
    for r in rows:
        d = dict(r)
        d["nombre_mostrar"] = d["inventario_nombre"] or d["nombre"]
        result.append(d)
    return result

@router.delete("/refacciones/{id}")
def delete_refaccion(id: int, db: Session = Depends(get_db)):
    db.execute(text("DELETE FROM itam.refacciones_orden WHERE id = :id"), {"id": id})
    db.commit()
    return {"status": "ok"}

@router.get("/ordenes/{id}/evidencias")
def get_evidencias(id: int, db: Session = Depends(get_db)):
    rows = db.execute(text("SELECT * FROM itam.evidencias_orden WHERE orden_id = :id ORDER BY created_at DESC"), {"id": id}).mappings().all()
    return [dict(r) for r in rows]

@router.post("/ordenes/{id}/evidencias")
def upload_evidencia(id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    import os
    import shutil
    import uuid
    
    # Save file
    os.makedirs("uploads/evidencias", exist_ok=True)
    ext = file.filename.split('.')[-1] if '.' in file.filename else ''
    filename = f"{uuid.uuid4().hex}.{ext}"
    filepath = os.path.join("uploads", "evidencias", filename)
    
    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    ruta_archivo = f"/uploads/evidencias/{filename}"
    
    # Insert in DB
    tipo = 'documento'
    if ext.lower() in ['jpg', 'jpeg', 'png', 'gif', 'webp']:
        tipo = 'foto_despues' # Could be determined by frontend, but we default
        
    db.execute(text("""
        INSERT INTO itam.evidencias_orden (orden_id, tipo, nombre_archivo, ruta_archivo)
        VALUES (:id, :tipo, :nombre, :ruta)
    """), {"id": id, "tipo": tipo, "nombre": file.filename, "ruta": ruta_archivo})
    
    db.commit()
    return {"status": "ok", "ruta": ruta_archivo}

@router.post("/ordenes/{id}/reabrir")
def reabrir_orden(id: int, db: Session = Depends(get_db)):
    orden = db.execute(text("SELECT * FROM itam.ordenes_mantenimiento WHERE id = :id"), {"id": id}).mappings().fetchone()
    if not orden or orden["estado"] != 'cerrada':
        raise HTTPException(400, "La orden no se puede reabrir o no está cerrada.")
        
    # Return used parts to inventory
    refacciones_aplicadas = db.execute(text("SELECT * FROM itam.refacciones_orden WHERE orden_id = :id AND estado = 'aplicada'"), {"id": id}).mappings().all()
    for ref in refacciones_aplicadas:
        if ref["refaccion_inventario_id"]:
            db.execute(text("""
                UPDATE itam.refacciones_inventario 
                SET stock_actual = stock_actual + :cant 
                WHERE id = :inv_id
            """), {"cant": ref["cantidad"], "inv_id": ref["refaccion_inventario_id"]})
            
    # Mark parts as reserved again
    db.execute(text("UPDATE itam.refacciones_orden SET estado = 'reservada' WHERE orden_id = :id AND estado = 'aplicada'"), {"id": id})
    
    # Change order status back to abierta
    db.execute(text("""
        UPDATE itam.ordenes_mantenimiento 
        SET estado = 'abierta', fecha_cierre = NULL, analista_cerro_id = NULL
        WHERE id = :id
    """), {"id": id})
    
    # Change asset status back to En mantenimiento / En reparación
    nuevo_estado = 'En mantenimiento' if orden["tipo_servicio"] == 'preventivo' else 'En reparación'
    if orden["tipo_servicio"] == 'garantia': nuevo_estado = 'En garantía'
    db.execute(text("UPDATE itam.assets SET status = :st WHERE id = :equipo_id"), {"st": nuevo_estado, "equipo_id": orden["equipo_id"]})
    
    db.commit()
    return {"status": "ok", "estado_final": "abierta"}

@router.delete("/evidencias/{id}")
def delete_evidencia(id: int, db: Session = Depends(get_db)):
    evidencia = db.execute(text("SELECT ruta_archivo FROM itam.evidencias_orden WHERE id = :id"), {"id": id}).mappings().fetchone()
    if evidencia and evidencia["ruta_archivo"]:
        import os
        filepath = os.path.join(".", evidencia["ruta_archivo"].lstrip("/"))
        if os.path.exists(filepath):
            os.remove(filepath)
            
    db.execute(text("DELETE FROM itam.evidencias_orden WHERE id = :id"), {"id": id})
    db.commit()
    return {"status": "ok"}

@router.get("/evidencias/file/{evidencia_id}")
def serve_evidencia_file(evidencia_id: int, db: Session = Depends(get_db)):
    """Proxy endpoint for evidencia files — serves with proper CORS headers and auth support."""
    from fastapi.responses import FileResponse
    import mimetypes
    evidencia = db.execute(
        text("SELECT nombre_archivo, ruta_archivo FROM itam.evidencias_orden WHERE id = :id"),
        {"id": evidencia_id}
    ).mappings().fetchone()
    if not evidencia:
        raise HTTPException(status_code=404, detail="Evidencia no encontrada")
    ruta = evidencia["ruta_archivo"].lstrip("/")
    filepath = os.path.join(".", ruta)
    if not os.path.exists(filepath):
        raise HTTPException(status_code=404, detail="Archivo no encontrado en disco")
    mime_type, _ = mimetypes.guess_type(filepath)
    return FileResponse(filepath, media_type=mime_type or "application/octet-stream", filename=evidencia["nombre_archivo"])

# --- GARANTÍAS ---
@router.get("/garantias")
def get_garantias(db: Session = Depends(get_db)):
    query = """
    SELECT g.*, a.asset_tag, a.categoria, a.marca 
    FROM itam.garantias_equipo g
    LEFT JOIN itam.assets a ON g.equipo_id = a.id
    WHERE g.activo = true
    ORDER BY g.id DESC
    """
    rows = db.execute(text(query)).mappings().all()
    return [dict(r) for r in rows]

@router.post("/garantias")
def create_garantia(data: dict, db: Session = Depends(get_db)):
    try:
        query = """
        INSERT INTO itam.garantias_equipo (equipo_id, proveedor, tipo_garantia, fecha_inicio, fecha_fin, numero_poliza, cobertura, contacto, notas)
        VALUES (:equipo_id, :proveedor, :tipo_garantia, :fecha_inicio, :fecha_fin, :numero_poliza, :cobertura, :contacto, :notas)
        """
        db.execute(text(query), {
            "equipo_id": data.get("equipo_id"),
            "proveedor": data.get("proveedor"),
            "tipo_garantia": data.get("tipo_garantia"),
            "fecha_inicio": data.get("fecha_inicio") if data.get("fecha_inicio") else None,
            "fecha_fin": data.get("fecha_fin") if data.get("fecha_fin") else None,
            "numero_poliza": data.get("numero_poliza"),
            "cobertura": data.get("cobertura"),
            "contacto": data.get("contacto"),
            "notas": data.get("notas")
        })
        db.commit()
        return {"status": "ok"}
    except Exception as e:
        import traceback
        error_msg = traceback.format_exc()
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/garantias/{id}")
def update_garantia(id: int, data: dict, db: Session = Depends(get_db)):
    query = """
    UPDATE itam.garantias_equipo
    SET proveedor = :proveedor, tipo_garantia = :tipo_garantia, fecha_inicio = :fecha_inicio, fecha_fin = :fecha_fin, 
        numero_poliza = :numero_poliza, cobertura = :cobertura, contacto = :contacto, notas = :notas
    WHERE id = :id
    """
    db.execute(text(query), {
        "id": id,
        "proveedor": data.get("proveedor"),
        "tipo_garantia": data.get("tipo_garantia"),
        "fecha_inicio": data.get("fecha_inicio") if data.get("fecha_inicio") else None,
        "fecha_fin": data.get("fecha_fin") if data.get("fecha_fin") else None,
        "numero_poliza": data.get("numero_poliza"),
        "cobertura": data.get("cobertura"),
        "contacto": data.get("contacto"),
        "notas": data.get("notas")
    })
    db.commit()
    return {"status": "ok"}

@router.delete("/garantias/{id}")
def delete_garantia(id: int, db: Session = Depends(get_db)):
    db.execute(text("UPDATE itam.garantias_equipo SET activo = false WHERE id = :id"), {"id": id})
    db.commit()
    return {"status": "ok"}

@router.post("/ordenes/{id}/cerrar")
def cerrar_orden(id: int, data: dict, db: Session = Depends(get_db)):
    orden = db.execute(text("SELECT * FROM itam.ordenes_mantenimiento WHERE id = :id"), {"id": id}).mappings().fetchone()
    
    # Update refacciones to aplicada
    refacciones_usadas = db.execute(text("SELECT * FROM itam.refacciones_orden WHERE orden_id = :id AND estado = 'reservada'"), {"id": id}).mappings().all()
    
    for ref in refacciones_usadas:
        if ref["refaccion_inventario_id"]:
            # Discount stock
            db.execute(text("""
                UPDATE itam.refacciones_inventario 
                SET stock_actual = stock_actual - :cant 
                WHERE id = :inv_id
            """), {"cant": ref["cantidad"], "inv_id": ref["refaccion_inventario_id"]})
            
    db.execute(text("UPDATE itam.refacciones_orden SET estado = 'aplicada' WHERE orden_id = :id AND estado = 'reservada'"), {"id": id})
    
    # Sum costs
    total_ref = db.execute(text("SELECT COALESCE(SUM(costo_total),0) FROM itam.refacciones_orden WHERE orden_id = :id"), {"id": id}).fetchone()[0]
    total_mo = data.get("costo_mano_obra", orden["costo_mano_obra"])
    total_ext = data.get("costo_externo", orden["costo_externo"])
    total = total_ref + total_mo + total_ext
    
    # Apply improvements
    acciones = db.execute(text("SELECT * FROM itam.acciones_correctivas_orden WHERE orden_id = :id AND es_mejora_equipo = TRUE"), {"id": id}).fetchall()
    for acc in acciones:
        campo = acc.campo_actualizar
        if campo and campo in ['ram', 'storage_1', 'storage_2', 'cpu', 'os_name']:
            db.execute(text(f"UPDATE itam.assets SET {campo} = :val WHERE id = :eq_id"), {"val": acc.valor_nuevo, "eq_id": orden["equipo_id"]})
    
    # Restore asset status
    db.execute(text("UPDATE itam.assets SET status = :st, costo_mantenimiento_acumulado = COALESCE(costo_mantenimiento_acumulado,0) + :cost WHERE id = :eq_id"), 
               {"st": orden["estado_equipo_previo"] or 'ACTIVO', "cost": total, "eq_id": orden["equipo_id"]})
    
    # Close order
    db.execute(text("""
    UPDATE itam.ordenes_mantenimiento SET 
    estado = 'cerrada', diagnostico_final = :diag, analista_cerro_id = :user_id, fecha_cierre = NOW(),
    costo_mano_obra = :mo, costo_refacciones = :ref, costo_externo = :ext, costo_total = :tot
    WHERE id = :id
    """), {"diag": data.get("diagnostico_final"), "user_id": data.get("analista_cerro_id"), "mo": total_mo, "ref": total_ref, "ext": total_ext, "tot": total, "id": id})
    
    db.commit()
    return {"status": "cerrada"}

# ================= CATALOGOS =================
@router.get("/acciones-catalogo")
def get_acciones_catalogo(db: Session = Depends(get_db)):
    rows = db.execute(text("SELECT * FROM itam.acciones_correctivas_catalogo WHERE activo = TRUE ORDER BY nombre")).mappings().all()
    return [dict(r) for r in rows]

# ================= GARANTIAS =================
@router.get("/garantias/equipo/{equipo_id}")
def get_garantias(equipo_id: int, db: Session = Depends(get_db)):
    rows = db.execute(text("SELECT * FROM itam.garantias_equipo WHERE equipo_id = :id AND activo = TRUE ORDER BY id DESC"), {"id": equipo_id}).mappings().all()
    return [dict(r) for r in rows]

# ================= HISTORIAL =================
@router.get("/historial/equipo/{equipo_id}")
def get_historial(equipo_id: int, db: Session = Depends(get_db)):
    rows = db.execute(text("SELECT * FROM itam.historial_equipo WHERE equipo_id = :id ORDER BY id DESC"), {"id": equipo_id}).mappings().all()
    return [dict(r) for r in rows]

# ================= DASHBOARD =================
@router.get("/dashboard/stats")
def dash_stats(db: Session = Depends(get_db)):
    abiertas = db.execute(text("SELECT COUNT(*) FROM itam.ordenes_mantenimiento WHERE estado != 'cerrada' AND estado != 'cancelada'")).fetchone()[0]
    preventivos = db.execute(text("SELECT COUNT(*) FROM itam.ordenes_mantenimiento WHERE tipo_servicio = 'preventivo'")).fetchone()[0]
    correctivos = db.execute(text("SELECT COUNT(*) FROM itam.ordenes_mantenimiento WHERE tipo_servicio = 'correctivo'")).fetchone()[0]
    costo_mes = db.execute(text("SELECT COALESCE(SUM(costo_total),0) FROM itam.ordenes_mantenimiento WHERE estado = 'cerrada' AND fecha_cierre >= date_trunc('month', current_date)")).fetchone()[0]
    return {"abiertas": abiertas, "preventivos": preventivos, "correctivos": correctivos, "costo_mes": costo_mes}

# ================= FAMILIAS & CHECKLISTS =================
@router.get("/familias")
def get_familias(db: Session = Depends(get_db)):
    rows = db.execute(text("SELECT * FROM itam.familias_mantenimiento WHERE activo = true ORDER BY nombre")).mappings().all()
    return [dict(r) for r in rows]

@router.post("/familias")
def create_familia(data: dict, db: Session = Depends(get_db)):
    db.execute(text("INSERT INTO itam.familias_mantenimiento (nombre, descripcion, requiere_mantenimiento, frecuencia_default_dias) VALUES (:n, :d, :r, :f)"), {
        "n": data.get("nombre"), "d": data.get("descripcion"), "r": data.get("requiere_mantenimiento", True), "f": data.get("frecuencia_default_dias", 180)
    })
    db.commit()
    return {"status": "ok"}

@router.put("/familias/{id}")
def update_familia(id: int, data: dict, db: Session = Depends(get_db)):
    db.execute(text("UPDATE itam.familias_mantenimiento SET nombre=:n, descripcion=:d, requiere_mantenimiento=:r, frecuencia_default_dias=:f WHERE id=:id"), {
        "n": data.get("nombre"), "d": data.get("descripcion"), "r": data.get("requiere_mantenimiento", True), "f": data.get("frecuencia_default_dias", 180), "id": id
    })
    db.commit()
    return {"status": "ok"}

@router.delete("/familias/{id}")
def delete_familia(id: int, db: Session = Depends(get_db)):
    db.execute(text("UPDATE itam.familias_mantenimiento SET activo = false WHERE id = :id"), {"id": id})
    db.commit()
    return {"status": "ok"}

@router.get("/plantillas")
def get_plantillas(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT p.*, f.nombre as familia_nombre 
        FROM itam.plantillas_checklist p 
        LEFT JOIN itam.familias_mantenimiento f ON p.familia_id = f.id 
        WHERE p.activo = true ORDER BY p.id DESC
    """)).mappings().all()
    return [dict(r) for r in rows]

@router.post("/plantillas")
def create_plantilla(data: dict, db: Session = Depends(get_db)):
    import json
    db.execute(text("INSERT INTO itam.plantillas_checklist (nombre, familia_id, tipo_servicio, items_json) VALUES (:n, :f, :t, :i)"), {
        "n": data.get("nombre"), "f": data.get("familia_id"), "t": data.get("tipo_servicio"), "i": json.dumps(data.get("items_json", []))
    })
    db.commit()
    return {"status": "ok"}

@router.put("/plantillas/{id}")
def update_plantilla(id: int, data: dict, db: Session = Depends(get_db)):
    import json
    db.execute(text("UPDATE itam.plantillas_checklist SET nombre=:n, familia_id=:f, tipo_servicio=:t, items_json=:i WHERE id=:id"), {
        "n": data.get("nombre"), "f": data.get("familia_id"), "t": data.get("tipo_servicio"), "i": json.dumps(data.get("items_json", [])), "id": id
    })
    db.commit()
    return {"status": "ok"}

@router.delete("/plantillas/{id}")
def delete_plantilla(id: int, db: Session = Depends(get_db)):
    db.execute(text("UPDATE itam.plantillas_checklist SET activo = false WHERE id = :id"), {"id": id})
    db.commit()
    return {"status": "ok"}

# ================= HISTORIAL GLOBAL =================
@router.get("/historial")
def get_historial_global(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT h.*, a.asset_tag, a.categoria, a.marca, a.modelo 
        FROM itam.historial_equipo h
        LEFT JOIN itam.assets a ON h.equipo_id = a.id
        ORDER BY h.created_at DESC LIMIT 500
    """)).mappings().all()
    return [dict(r) for r in rows]
