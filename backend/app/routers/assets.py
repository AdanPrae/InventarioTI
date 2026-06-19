from typing import Optional
import traceback

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import get_db

router = APIRouter(prefix="/assets", tags=["Assets"])


@router.get("/")
def list_assets(
    status: Optional[str] = None,
    category: Optional[str] = None,
    location: Optional[str] = None,
    scope_type: Optional[str] = None,
    assigned_only: Optional[bool] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    filters = ["1=1"]
    params = {"skip": skip, "limit": limit}

    if status:
        vals = [v.strip() for v in status.split(",") if v.strip()]
        if len(vals) == 1:
            filters.append("a.status = :status")
            params["status"] = vals[0]
        elif vals:
            placeholders = ", ".join([f":st_{i}" for i in range(len(vals))])
            filters.append(f"a.status IN ({placeholders})")
            for i, v in enumerate(vals):
                params[f"st_{i}"] = v

    if category:
        vals = [v.strip() for v in category.split(",") if v.strip()]
        cat_clauses = []
        for i, v in enumerate(vals):
            cat_clauses.append(f"(COALESCE(c.name, '') ILIKE :cat_{i} OR COALESCE(a.categoria, '') ILIKE :cat_{i})")
            params[f"cat_{i}"] = f"%{v}%"
        if cat_clauses:
            filters.append(f"({' OR '.join(cat_clauses)})")

    if location:
        vals = [v.strip() for v in location.split(",") if v.strip()]
        loc_clauses = []
        for i, v in enumerate(vals):
            loc_clauses.append(f"(COALESCE(l.name, '') ILIKE :loc_{i} OR COALESCE(a.ubicacion, '') ILIKE :loc_{i} OR COALESCE(a.scope_name, '') ILIKE :loc_{i})")
            params[f"loc_{i}"] = f"%{v}%"
        if loc_clauses:
            filters.append(f"({' OR '.join(loc_clauses)})")

    if scope_type:
        filters.append("a.scope_type = :scope_type")
        params["scope_type"] = scope_type

    if assigned_only is True:
        filters.append("a.assigned_to IS NOT NULL")

    if search:
        filters.append("""
            (
                UNACCENT(COALESCE(a.serial_number, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(a.asset_name, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(a.assigned_to, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(am.brand, a.marca, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(am.model_name, a.modelo, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(c.name, a.categoria, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(l.name, a.ubicacion, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(a.scope_name, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(a.ram, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(a.cpu, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(a.ip_address, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(a.mac_lan, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(a.proveedor, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(a.departamento, '')) ILIKE UNACCENT(:search)
                OR UNACCENT(COALESCE(CAST(a.extra AS TEXT), '')) ILIKE UNACCENT(:search)
            )
        """)
        params["search"] = f"%{search}%"

    where = " AND ".join(filters)

    rows = db.execute(
        text(f"""
            SELECT
                a.id,
                a.asset_tag,
                a.asset_name,
                a.serial_number,
                a.status,
                a.purchase_date,
                a.purchase_cost,
                a.assigned_to,
                a.scope_type,
                a.scope_name,
                a.ownership_type,
                a.is_leased,
                a.hostname,
                a.os_name,
                a.ram,
                a.cpu,
                a.storage_1,
                a.storage_2,
                a.ip_address,
                a.mac_lan,
                a.mac_wifi,
                a.license_os,
                a.license_office,
                a.antivirus,
                a.anydesk_id,
                a.source_sheet,
                a.extra,
                COALESCE(c.name, a.categoria) AS categoria,
                COALESCE(l.name, a.ubicacion) AS ubicacion,
                COALESCE(d.name, a.departamento) AS departamento,
                COALESCE(v.name, a.proveedor) AS proveedor,
                COALESCE(am.brand, a.marca) AS marca,
                COALESCE(am.model_name, a.modelo) AS modelo,
                ah.health_score,
                ah.health_status,
                ah.age_years,
                ah.recommendation
            FROM itam.assets a
            LEFT JOIN itam.categories c ON c.id = a.category_id
            LEFT JOIN itam.locations l ON l.id = a.location_id
            LEFT JOIN itam.departments d ON d.id = a.department_id
            LEFT JOIN itam.vendors v ON v.id = a.vendor_id
            LEFT JOIN itam.asset_models am ON am.id = a.model_id
            LEFT JOIN itam.asset_health ah ON ah.asset_id = a.id
            WHERE {where}
            ORDER BY a.id
            OFFSET :skip LIMIT :limit
        """),
        params,
    ).mappings().all()

    total = db.execute(
        text(f"""
            SELECT COUNT(*)
            FROM itam.assets a
            LEFT JOIN itam.categories c ON c.id = a.category_id
            LEFT JOIN itam.locations l ON l.id = a.location_id
            LEFT JOIN itam.asset_models am ON am.id = a.model_id
            WHERE {where}
        """),
        params,
    ).scalar()

    return {"total": total, "data": [dict(r) for r in rows]}


@router.get("/{asset_id}")
def get_asset(asset_id: int, db: Session = Depends(get_db)):
    row = db.execute(
        text("""
            SELECT
                a.*,
                COALESCE(c.name, a.categoria) AS categoria,
                COALESCE(l.name, a.ubicacion) AS ubicacion,
                COALESCE(d.name, a.departamento) AS departamento,
                COALESCE(v.name, a.proveedor) AS proveedor,
                COALESCE(am.brand, a.marca) AS marca,
                COALESCE(am.model_name, a.modelo) AS modelo,
                ah.health_score,
                ah.health_status,
                ah.age_years,
                ah.recommendation
            FROM itam.assets a
            LEFT JOIN itam.categories c ON c.id = a.category_id
            LEFT JOIN itam.locations l ON l.id = a.location_id
            LEFT JOIN itam.departments d ON d.id = a.department_id
            LEFT JOIN itam.vendors v ON v.id = a.vendor_id
            LEFT JOIN itam.asset_models am ON am.id = a.model_id
            LEFT JOIN itam.asset_health ah ON ah.asset_id = a.id
            WHERE a.id = :id
        """),
        {"id": asset_id},
    ).mappings().first()

    if not row:
        raise HTTPException(status_code=404, detail="Activo no encontrado")

    return dict(row)


def generate_asset_tag(categoria: str, db: Session) -> str:
    """Auto-generate an asset_tag based on the categoria prefix."""
    cat = (categoria or "").strip().upper()
    prefix_map = {
        "LAPTOP": "EQU", "DESKTOP": "EQU", "AIO": "EQU",
        "TABLET": "TAB",
        "SERVIDOR": "SER",
        "IMPRESORA": "IMP", "IMPRESORA LASER": "IMP",
        "IMPRESORA DE CREDENCIALES": "IMP", "ESCANER": "IMP",
        "CAMARA": "CAM", "PTZ": "CAM",
        "DVR": "DVR", "NVR": "NVR",
        "SWITCH": "SWI", "FIREWALL": "FIR",
        "ACCESS POINT": "ACC", "ROUTER": "ROU", "CONTROLADORA": "CON",
        "PANTALLA": "PAN", "MONITOR": "MON", "PROYECTOR": "PRO",
        "NO-BREAK": "NOB", "UPS": "UPS", "UPS_RESPALDO": "UPS",
        "REGULADOR": "REG", "FUENTES DE PODER": "FUE",
    }
    prefix = prefix_map.get(cat, cat[:3] if cat else "GEN")

    row = db.execute(
        text(
            "SELECT MAX(CAST(SPLIT_PART(asset_tag, '-', 2) AS INTEGER)) "
            "FROM itam.assets WHERE asset_tag LIKE :prefix || '-%'"
        ),
        {"prefix": prefix},
    ).scalar()
    next_num = (row or 0) + 1
    return f"{prefix}-{next_num:05d}"


@router.post("/")
def create_asset(data: dict, db: Session = Depends(get_db)):
    import json

    try:
        extra_data = data.get("extra")
        if extra_data and isinstance(extra_data, dict):
            extra_data = json.dumps(extra_data)
        elif not extra_data:
            extra_data = "{}"

        # Auto-generate asset_tag from categoria
        categoria = data.get("categoria") or None
        asset_tag = generate_asset_tag(categoria or "", db)

        purchase_cost = (
            float(data.get("purchase_cost"))
            if data.get("purchase_cost") not in (None, "", "null")
            else None
        )

        result = db.execute(
            text("""
                INSERT INTO itam.assets (
                    asset_tag,
                    asset_name,
                    serial_number,
                    purchase_date,
                    purchase_cost,
                    status,
                    assigned_to,
                    assigned_position,
                    scope_type,
                    hostname,
                    os_name,
                    ram,
                    cpu,
                    cpu_generation,
                    storage_1,
                    storage_2,
                    ip_address,
                    mac_lan,
                    mac_wifi,
                    antivirus,
                    anydesk_id,
                    anydesk_password,
                    license_os,
                    license_office,
                    ownership_type,
                    cost_link,
                    notes,
                    categoria,
                    ubicacion,
                    marca,
                    modelo,
                    proveedor,
                    departamento,
                    program,
                    source_file,
                    extra
                )
                VALUES (
                    :asset_tag,
                    :asset_name,
                    :serial_number,
                    :purchase_date,
                    :purchase_cost,
                    :status,
                    :assigned_to,
                    :assigned_position,
                    :scope_type,
                    :hostname,
                    :os_name,
                    :ram,
                    :cpu,
                    :cpu_generation,
                    :storage_1,
                    :storage_2,
                    :ip_address,
                    :mac_lan,
                    :mac_wifi,
                    :antivirus,
                    :anydesk_id,
                    :anydesk_password,
                    :license_os,
                    :license_office,
                    :ownership_type,
                    :cost_link,
                    :notes,
                    :categoria,
                    :ubicacion,
                    :marca,
                    :modelo,
                    :proveedor,
                    :departamento,
                    :program,
                    :source_file,
                    :extra
                )
                RETURNING id
            """),
            {
                "asset_tag": asset_tag,
                "asset_name": data.get("asset_name") or None,
                "serial_number": data.get("serial_number") or None,
                "purchase_date": data.get("purchase_date") or None,
                "purchase_cost": purchase_cost,
                "status": data.get("status") or "ACTIVO",
                "assigned_to": data.get("assigned_to") or None,
                "assigned_position": data.get("assigned_position") or None,
                "scope_type": data.get("scope_type") or None,
                "hostname": data.get("hostname") or None,
                "os_name": data.get("os_name") or None,
                "ram": data.get("ram") or None,
                "cpu": data.get("cpu") or None,
                "cpu_generation": data.get("cpu_generation") or None,
                "storage_1": data.get("storage_1") or None,
                "storage_2": data.get("storage_2") or None,
                "ip_address": data.get("ip_address") or None,
                "mac_lan": data.get("mac_lan") or None,
                "mac_wifi": data.get("mac_wifi") or None,
                "antivirus": data.get("antivirus") or None,
                "anydesk_id": data.get("anydesk_id") or None,
                "anydesk_password": data.get("anydesk_password") or None,
                "license_os": data.get("license_os") or None,
                "license_office": data.get("license_office") or None,
                "ownership_type": data.get("ownership_type") or "COMPRADO",
                "cost_link": data.get("cost_link") or None,
                "notes": data.get("notes") or None,
                "categoria": categoria,
                "ubicacion": data.get("ubicacion") or None,
                "marca": data.get("marca") or None,
                "modelo": data.get("modelo") or None,
                "proveedor": data.get("proveedor") or None,
                "departamento": data.get("departamento") or None,
                "program": data.get("program") or None,
                "source_file": "MANUAL_UI",
                "extra": extra_data,
            },
        )
        db.commit()
        
        new_asset_id = result.scalar()

        manual_health = data.get("manual_health_status")
        if manual_health:
            db.execute(
                text("""
                    INSERT INTO itam.asset_health (asset_id, health_status, recommendation, health_score, age_years)
                    VALUES (:id, :hs, 'Estado asignado manualmente por el usuario.', 100, 0)
                    ON CONFLICT (asset_id) DO UPDATE 
                    SET health_status = :hs, recommendation = 'Estado asignado manualmente por el usuario.'
                """),
                {"id": new_asset_id, "hs": manual_health}
            )
        else:
            purchase_date = data.get("purchase_date")
            if purchase_date:
                c = (categoria or "").upper()
                if "SERVIDOR" in c:
                    useful_life = 8
                elif any(k in c for k in ["SWITCH", "PANTALLA", "PROYECTOR"]):
                    useful_life = 7
                elif any(k in c for k in ["DESKTOP", "CCTV", "FIREWALL"]):
                    useful_life = 6
                elif "TABLET" in c:
                    useful_life = 4
                else:
                    useful_life = 5
                
                from datetime import datetime
                try:
                    if isinstance(purchase_date, str):
                        pd = datetime.strptime(purchase_date, "%Y-%m-%d").date()
                    else:
                        pd = purchase_date
                    
                    age_days = (datetime.now().date() - pd).days
                    age_years = max(0, age_days / 365.25)
                    used_ratio = age_years / useful_life
                    remaining_ratio = max(0, 1 - used_ratio)
                    health_score = round(max(0, min(100, remaining_ratio * 100)))
                    
                    status = "SALUDABLE"
                    rec = "El equipo está dentro de su vida útil esperada."
                    if used_ratio >= 1:
                        status = "CRITICO"
                        rec = "El equipo ya superó su vida útil. Reemplazo urgente."
                    elif used_ratio >= 0.8:
                        status = "PLAN_REEMPLAZO"
                        rec = "El equipo está cerca del fin de vida. Planear reemplazo."
                    elif used_ratio >= 0.6:
                        status = "OBSERVACION"
                        rec = "El equipo aún opera, pero debe monitorearse."
                    
                    db.execute(
                        text("""
                            INSERT INTO itam.asset_health (asset_id, health_status, recommendation, health_score, age_years)
                            VALUES (:id, :status, :rec, :score, :age)
                            ON CONFLICT (asset_id) DO UPDATE 
                            SET health_status = :status, recommendation = :rec, health_score = :score, age_years = :age
                        """),
                        {"id": new_asset_id, "status": status, "rec": rec, "score": health_score, "age": int(age_years)}
                    )
                except Exception as e:
                    pass
        db.commit()

        return {
            "id": result.scalar(),
            "asset_tag": asset_tag,
            "message": "Activo creado correctamente",
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error al crear activo: {e}\n{traceback.format_exc()}")


@router.put("/{asset_id}")
def update_asset(asset_id: int, data: dict, db: Session = Depends(get_db)):
    import json

    try:
        extra_data = data.get("extra")
        if extra_data and isinstance(extra_data, dict):
            extra_data = json.dumps(extra_data)
        elif not extra_data:
            extra_data = "{}"

        purchase_cost = (
            float(data.get("purchase_cost"))
            if data.get("purchase_cost") not in (None, "", "null")
            else None
        )

        db.execute(
            text("""
                UPDATE itam.assets
                SET
                    asset_tag = :asset_tag,
                    asset_name = :asset_name,
                    serial_number = :serial_number,
                    purchase_date = :purchase_date,
                    purchase_cost = :purchase_cost,
                    status = :status,
                    assigned_to = :assigned_to,
                    assigned_position = :assigned_position,
                    scope_type = :scope_type,
                    hostname = :hostname,
                    os_name = :os_name,
                    ram = :ram,
                    cpu = :cpu,
                    cpu_generation = :cpu_generation,
                    storage_1 = :storage_1,
                    storage_2 = :storage_2,
                    ip_address = :ip_address,
                    mac_lan = :mac_lan,
                    mac_wifi = :mac_wifi,
                    antivirus = :antivirus,
                    anydesk_id = :anydesk_id,
                    anydesk_password = :anydesk_password,
                    license_os = :license_os,
                    license_office = :license_office,
                    ownership_type = :ownership_type,
                    cost_link = :cost_link,
                    notes = :notes,
                    categoria = :categoria,
                    ubicacion = :ubicacion,
                    marca = :marca,
                    modelo = :modelo,
                    proveedor = :proveedor,
                    departamento = :departamento,
                    program = :program,
                    extra = :extra,
                    updated_at = NOW()
                WHERE id = :id
            """),
            {
                "id": asset_id,
                "asset_tag": data.get("asset_tag") or None,
                "asset_name": data.get("asset_name") or None,
                "serial_number": data.get("serial_number") or None,
                "purchase_date": data.get("purchase_date") or None,
                "purchase_cost": purchase_cost,
                "status": data.get("status") or "ACTIVO",
                "assigned_to": data.get("assigned_to") or None,
                "assigned_position": data.get("assigned_position") or None,
                "scope_type": data.get("scope_type") or None,
                "hostname": data.get("hostname") or None,
                "os_name": data.get("os_name") or None,
                "ram": data.get("ram") or None,
                "cpu": data.get("cpu") or None,
                "cpu_generation": data.get("cpu_generation") or None,
                "storage_1": data.get("storage_1") or None,
                "storage_2": data.get("storage_2") or None,
                "ip_address": data.get("ip_address") or None,
                "mac_lan": data.get("mac_lan") or None,
                "mac_wifi": data.get("mac_wifi") or None,
                "antivirus": data.get("antivirus") or None,
                "anydesk_id": data.get("anydesk_id") or None,
                "anydesk_password": data.get("anydesk_password") or None,
                "license_os": data.get("license_os") or None,
                "license_office": data.get("license_office") or None,
                "ownership_type": data.get("ownership_type") or "COMPRADO",
                "cost_link": data.get("cost_link") or None,
                "notes": data.get("notes") or None,
                "categoria": data.get("categoria") or None,
                "ubicacion": data.get("ubicacion") or None,
                "marca": data.get("marca") or None,
                "modelo": data.get("modelo") or None,
                "proveedor": data.get("proveedor") or None,
                "departamento": data.get("departamento") or None,
                "program": data.get("program") or None,
                "extra": extra_data,
            },
        )
        db.commit()

        manual_health = data.get("manual_health_status")
        if manual_health:
            db.execute(
                text("""
                    INSERT INTO itam.asset_health (asset_id, health_status, recommendation, health_score, age_years)
                    VALUES (:id, :hs, 'Estado asignado manualmente por el usuario.', 100, 0)
                    ON CONFLICT (asset_id) DO UPDATE 
                    SET health_status = :hs, recommendation = 'Estado asignado manualmente por el usuario.'
                """),
                {"id": asset_id, "hs": manual_health}
            )
        else:
            # Automatic calculation
            purchase_date = data.get("purchase_date")
            categoria = data.get("categoria")
            if purchase_date:
                c = (categoria or "").upper()
                if "SERVIDOR" in c:
                    useful_life = 8
                elif any(k in c for k in ["SWITCH", "PANTALLA", "PROYECTOR"]):
                    useful_life = 7
                elif any(k in c for k in ["DESKTOP", "CCTV", "FIREWALL"]):
                    useful_life = 6
                elif "TABLET" in c:
                    useful_life = 4
                else:
                    useful_life = 5
                
                from datetime import datetime
                try:
                    if isinstance(purchase_date, str):
                        pd = datetime.strptime(purchase_date, "%Y-%m-%d").date()
                    else:
                        pd = purchase_date
                    
                    age_days = (datetime.now().date() - pd).days
                    age_years = max(0, age_days / 365.25)
                    used_ratio = age_years / useful_life
                    remaining_ratio = max(0, 1 - used_ratio)
                    health_score = round(max(0, min(100, remaining_ratio * 100)))
                    
                    status = "SALUDABLE"
                    rec = "El equipo está dentro de su vida útil esperada."
                    if used_ratio >= 1:
                        status = "CRITICO"
                        rec = "El equipo ya superó su vida útil. Reemplazo urgente."
                    elif used_ratio >= 0.8:
                        status = "PLAN_REEMPLAZO"
                        rec = "El equipo está cerca del fin de vida. Planear reemplazo."
                    elif used_ratio >= 0.6:
                        status = "OBSERVACION"
                        rec = "El equipo aún opera, pero debe monitorearse."
                    
                    db.execute(
                        text("""
                            INSERT INTO itam.asset_health (asset_id, health_status, recommendation, health_score, age_years)
                            VALUES (:id, :status, :rec, :score, :age)
                            ON CONFLICT (asset_id) DO UPDATE 
                            SET health_status = :status, recommendation = :rec, health_score = :score, age_years = :age
                        """),
                        {"id": asset_id, "status": status, "rec": rec, "score": health_score, "age": int(age_years)}
                    )
                except Exception as e:
                    pass
        db.commit()

        return {"message": "Activo actualizado"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error al actualizar activo: {e}\n{traceback.format_exc()}")


@router.delete("/{asset_id}")
def delete_asset(asset_id: int, db: Session = Depends(get_db)):
    db.execute(text("DELETE FROM itam.assets WHERE id = :id"), {"id": asset_id})
    db.commit()
    return {"message": "Activo eliminado"}