from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy import text
from sqlalchemy.orm import Session
import base64

from app.database import get_db

router = APIRouter(prefix="/catalogs", tags=["Catalogs"])


CATALOG_CONFIG = {
    "categories": {
        "table": "itam.categories",
        "fields": ["name", "description"],
        "label": "Categoría",
    },
    "locations": {
        "table": "itam.locations",
        "fields": ["name", "description"],
        "label": "Ubicación",
    },
    "departments": {
        "table": "itam.departments",
        "fields": ["name", "description"],
        "label": "Departamento",
    },
    "vendors": {
        "table": "itam.vendors",
        "fields": ["name"],
        "label": "Proveedor",
    },
    "models": {
        "table": "itam.asset_models",
        "fields": ["brand", "model_name", "description"],
        "label": "Modelo",
    },
    "employees": {
        "table": "itam.employees",
        "fields": ["name", "position", "email", "location", "department_id", "physical_location_id"],
        "label": "Empleado / Asignatario",
    },
    "users": {
        "table": "itam.users",
        "fields": [
            "username", "full_name", "email", "role", "position", "location", "is_active",
            "can_create", "can_edit", "can_delete", "can_view",
            "mod_dashboard", "mod_assets", "mod_catalogs", "mod_budget", "mod_expenses", "mod_alerts", "mod_vault", "mod_maintenance", "password_hash"
        ],
        "label": "Usuarios del Sistema",
    },
}


def get_catalog_config(catalog_name: str):
    cfg = CATALOG_CONFIG.get(catalog_name)
    if not cfg:
        raise HTTPException(status_code=404, detail="Catálogo no soportado")
    return cfg


import os
import shutil
from fastapi.responses import FileResponse

@router.post("/logo")
def upload_logo(logo: UploadFile = File(...)):
    os.makedirs("data", exist_ok=True)
    file_location = "data/logo.png"
    with open(file_location, "wb+") as file_object:
        shutil.copyfileobj(logo.file, file_object)
    return {"info": f"file '{logo.filename}' saved at '{file_location}'"}

@router.get("/logo/current")
def get_current_logo():
    file_location = "data/logo.png"
    if os.path.exists(file_location):
        return FileResponse(file_location)
    raise HTTPException(status_code=404, detail="Logo not found")


@router.get("/categories")
def list_categories(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT id, name, description
        FROM itam.categories
        ORDER BY name
    """)).mappings().all()
    return [dict(r) for r in rows]


@router.get("/locations")
def list_locations(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT id, name, description
        FROM itam.locations
        ORDER BY name
    """)).mappings().all()
    return [dict(r) for r in rows]


@router.get("/departments")
def list_departments(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT id, name, description
        FROM itam.departments
        ORDER BY name
    """)).mappings().all()
    return [dict(r) for r in rows]


@router.get("/vendors")
def list_vendors(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT id, name
        FROM itam.vendors
        ORDER BY name
    """)).mappings().all()
    return [dict(r) for r in rows]


@router.get("/models")
def list_models(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT id, brand, model_name, description
        FROM itam.asset_models
        ORDER BY brand, model_name
        LIMIT 2000
    """)).mappings().all()
    return [dict(r) for r in rows]


@router.get("/asset-types")
def list_asset_types():
    return [
        {"value": "Laptop", "label": "Laptop"},
        {"value": "Desktop", "label": "Desktop"},
        {"value": "Tablet", "label": "Tablet"},
        {"value": "Switch", "label": "Switch"},
        {"value": "Router", "label": "Router"},
        {"value": "Access Point", "label": "Access Point"},
        {"value": "Firewall", "label": "Firewall"},
        {"value": "Servidor", "label": "Servidor"},
        {"value": "Impresora", "label": "Impresora"},
        {"value": "Pantalla", "label": "Pantalla"},
        {"value": "Proyector", "label": "Proyector"},
        {"value": "CCTV", "label": "CCTV"},
        {"value": "UPS", "label": "UPS"},
        {"value": "Regulador", "label": "Regulador"},
    ]


@router.get("/asset-categorias")
def list_asset_categorias(db: Session = Depends(get_db)):
    """Retorna todas las categorias unicas del inventario real (columna flat)"""
    rows = db.execute(text("""
        SELECT DISTINCT categoria, COUNT(*) as total
        FROM itam.assets
        WHERE categoria IS NOT NULL AND categoria != ''
        GROUP BY categoria
        ORDER BY total DESC
    """)).mappings().all()
    return [dict(r) for r in rows]


@router.get("/asset-ubicaciones")
def list_asset_ubicaciones(db: Session = Depends(get_db)):
    """Retorna todas las ubicaciones unicas del inventario real (columna flat)"""
    rows = db.execute(text("""
        SELECT DISTINCT ubicacion, COUNT(*) as total
        FROM itam.assets
        WHERE ubicacion IS NOT NULL AND ubicacion != ''
        GROUP BY ubicacion
        ORDER BY ubicacion
    """)).mappings().all()
    return [dict(r) for r in rows]


@router.get("/asset-stats")
def get_asset_stats(db: Session = Depends(get_db)):
    """Resumen estadistico completo del inventario para el Dashboard"""

    total = db.execute(text("SELECT COUNT(*) FROM itam.assets")).scalar()

    by_scope = db.execute(text("""
        SELECT scope_type, COUNT(*) as total
        FROM itam.assets
        WHERE scope_type IS NOT NULL
        GROUP BY scope_type
        ORDER BY scope_type
    """)).mappings().all()

    by_ubi = db.execute(text("""
        SELECT ubicacion, COUNT(*) as total
        FROM itam.assets
        GROUP BY ubicacion
        ORDER BY total DESC
    """)).mappings().all()

    by_status = db.execute(text("""
        SELECT status, COUNT(*) as total
        FROM itam.assets
        GROUP BY status
        ORDER BY total DESC
    """)).mappings().all()

    by_cat = db.execute(text("""
        SELECT categoria, COUNT(*) as total
        FROM itam.assets
        WHERE categoria IS NOT NULL AND categoria != ''
        GROUP BY categoria
        ORDER BY total DESC
        LIMIT 25
    """)).mappings().all()

    by_health = db.execute(text("""
        SELECT ah.health_status, COUNT(*) as total
        FROM itam.asset_health ah
        GROUP BY ah.health_status
        ORDER BY total DESC
    """)).mappings().all()

    bar_data = db.execute(text("""
        SELECT a.categoria, a.ubicacion, a.scope_type, COUNT(*) as total
        FROM itam.assets a
        WHERE a.categoria IS NOT NULL AND a.ubicacion IS NOT NULL
        GROUP BY a.categoria, a.ubicacion, a.scope_type
        ORDER BY a.categoria, a.ubicacion
    """)).mappings().all()

    by_scope_ubi = db.execute(text("""
        SELECT a.scope_type, a.ubicacion, COUNT(*) as total
        FROM itam.assets a
        WHERE a.scope_type IS NOT NULL AND a.ubicacion IS NOT NULL
        GROUP BY a.scope_type, a.ubicacion
        ORDER BY a.scope_type, a.ubicacion
    """)).mappings().all()

    by_scope_cat = db.execute(text("""
        SELECT a.scope_type, a.categoria, COUNT(*) as total
        FROM itam.assets a
        WHERE a.scope_type IS NOT NULL AND a.categoria IS NOT NULL AND a.categoria != ''
        GROUP BY a.scope_type, a.categoria
        ORDER BY a.scope_type, total DESC
    """)).mappings().all()

    detail = db.execute(text("""
        SELECT a.id, a.asset_tag, a.asset_name, a.serial_number,
               a.categoria, a.ubicacion, a.status, a.assigned_to,
               a.marca, a.modelo, a.purchase_date, a.scope_type,
               ah.health_score, ah.health_status, ah.age_years, ah.recommendation
        FROM itam.assets a
        LEFT JOIN itam.asset_health ah ON ah.asset_id = a.id
        ORDER BY a.scope_type, a.ubicacion, a.categoria, a.asset_name
        LIMIT 900
    """)).mappings().all()

    return {
        "total": total,
        "by_scope": [dict(r) for r in by_scope],
        "by_ubicacion": [dict(r) for r in by_ubi],
        "by_status": [dict(r) for r in by_status],
        "by_categoria": [dict(r) for r in by_cat],
        "by_health": [dict(r) for r in by_health],
        "bar_data": [dict(r) for r in bar_data],
        "by_scope_ubicacion": [dict(r) for r in by_scope_ubi],
        "by_scope_categoria": [dict(r) for r in by_scope_cat],
        "detail_sample": [dict(r) for r in detail],
    }


# ═══════════════════════════════════════════════════════════════
#   CATALOG OPTIONS — Generic key-value catalogs
# ═══════════════════════════════════════════════════════════════

@router.get("/options/types")
def list_catalog_types(db: Session = Depends(get_db)):
    """List all available catalog types with their counts"""
    rows = db.execute(text("""
        SELECT catalog_type, COUNT(*) as total,
               COUNT(*) FILTER (WHERE is_active) as active
        FROM itam.catalog_options
        GROUP BY catalog_type
        ORDER BY catalog_type
    """)).mappings().all()
    return [dict(r) for r in rows]


@router.get("/options/{catalog_type}")
def list_catalog_options(catalog_type: str, db: Session = Depends(get_db)):
    """List all options for a specific catalog type"""
    rows = db.execute(text("""
        SELECT id, catalog_type, value, parent_value, sort_order, is_active
        FROM itam.catalog_options
        WHERE catalog_type = :type
        ORDER BY sort_order, value
    """), {"type": catalog_type}).mappings().all()
    return [dict(r) for r in rows]


@router.post("/options/{catalog_type}")
def create_catalog_option(catalog_type: str, data: dict, db: Session = Depends(get_db)):
    """Create a new option in a catalog"""
    value = (data.get("value") or "").strip()
    if not value:
        raise HTTPException(status_code=400, detail="El valor es obligatorio")
    try:
        result = db.execute(text("""
            INSERT INTO itam.catalog_options (catalog_type, value, parent_value, sort_order, is_active)
            VALUES (:type, :value, :parent, :order, TRUE)
            RETURNING id
        """), {
            "type": catalog_type,
            "value": value,
            "parent": data.get("parent_value"),
            "order": data.get("sort_order", 0),
        })
        db.commit()
        return {"id": result.scalar(), "message": f"Opción '{value}' creada en {catalog_type}"}
    except Exception as e:
        db.rollback()
        if "unique" in str(e).lower() or "duplicate" in str(e).lower():
            raise HTTPException(status_code=400, detail=f"'{value}' ya existe en {catalog_type}")
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/options/{catalog_type}/{option_id}")
def update_catalog_option(catalog_type: str, option_id: int, data: dict, db: Session = Depends(get_db)):
    """Update a catalog option"""
    value = (data.get("value") or "").strip()
    if not value:
        raise HTTPException(status_code=400, detail="El valor es obligatorio")
    try:
        db.execute(text("""
            UPDATE itam.catalog_options
            SET value = :value, parent_value = :parent, sort_order = :order, is_active = :active
            WHERE id = :id AND catalog_type = :type
        """), {
            "id": option_id, "type": catalog_type,
            "value": value,
            "parent": data.get("parent_value"),
            "order": data.get("sort_order", 0),
            "active": data.get("is_active", True),
        })
        db.commit()
        return {"message": f"Opción actualizada"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/options/{catalog_type}/{option_id}")
def delete_catalog_option(catalog_type: str, option_id: int, db: Session = Depends(get_db)):
    """Delete a catalog option"""
    try:
        db.execute(text("DELETE FROM itam.catalog_options WHERE id = :id AND catalog_type = :type"),
                   {"id": option_id, "type": catalog_type})
        db.commit()
        return {"message": "Opción eliminada"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


# ═══════════════════════════════════════════════════════════════
#   LEGACY GENERIC CATALOGS (categories, locations, etc.)
# ═══════════════════════════════════════════════════════════════

@router.get("/{catalog_name}")
def list_catalog_generic(catalog_name: str, db: Session = Depends(get_db)):
    cfg = get_catalog_config(catalog_name)
    rows = db.execute(text(f"SELECT * FROM {cfg['table']} ORDER BY id DESC")).mappings().all()
    return [dict(r) for r in rows]


@router.post("/{catalog_name}")
def create_catalog_item(catalog_name: str, data: dict, db: Session = Depends(get_db)):
    cfg = get_catalog_config(catalog_name)
    fields = cfg["fields"]

    payload = {field: data.get(field) for field in fields}

    for key, val in payload.items():
        if val == "":
            payload[key] = None

    if "name" in fields and not payload.get("name"):
        raise HTTPException(status_code=400, detail="El campo 'name' es obligatorio")

    if "model_name" in fields and not payload.get("model_name"):
        raise HTTPException(status_code=400, detail="El campo 'model_name' es obligatorio")

    insert_fields = list(fields)
    if catalog_name == "users":
        import bcrypt
        pwd = data.get("password") or "Cambiar123"
        payload["password_hash"] = bcrypt.hashpw(pwd.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        insert_fields.append("password_hash")

    cols = ", ".join(insert_fields)
    vals = ", ".join([f":{f}" for f in insert_fields])

    try:
        result = db.execute(
            text(f"""
                INSERT INTO {cfg['table']} ({cols})
                VALUES ({vals})
                RETURNING id
            """),
            payload,
        )
        db.commit()
        return {"id": result.scalar(), "message": f"{cfg['label']} creado correctamente"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/{catalog_name}/{item_id}")
def update_catalog_item(catalog_name: str, item_id: int, data: dict, db: Session = Depends(get_db)):
    cfg = get_catalog_config(catalog_name)
    fields = cfg["fields"]

    payload = {field: data.get(field) for field in fields}
    
    for key, val in payload.items():
        if val == "":
            payload[key] = None
            
    payload["id"] = item_id

    update_fields = list(fields)
    if catalog_name == "users" and data.get("password"):
        import bcrypt
        payload["password_hash"] = bcrypt.hashpw(data.get("password").encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        update_fields.append("password_hash")

    set_clause = ", ".join([f"{field} = :{field}" for field in update_fields])

    try:
        db.execute(
            text(f"""
                UPDATE {cfg['table']}
                SET {set_clause}
                WHERE id = :id
            """),
            payload,
        )
        db.commit()
        return {"message": f"{cfg['label']} actualizado correctamente"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/{catalog_name}/{item_id}")
def delete_catalog_item(catalog_name: str, item_id: int, db: Session = Depends(get_db)):
    cfg = get_catalog_config(catalog_name)

    try:
        db.execute(
            text(f"DELETE FROM {cfg['table']} WHERE id = :id"),
            {"id": item_id},
        )
        db.commit()
        return {"message": f"{cfg['label']} eliminado correctamente"}
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=f"No se pudo eliminar. Puede estar en uso por otros registros. Error: {e}"
        )

# Asegurarnos de que exista la tabla itam.employees
try:
    from app.database import engine
    with engine.begin() as conn:
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS itam.employees (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                position VARCHAR(255),
                email VARCHAR(255),
                location VARCHAR(255),
                department_id INT,
                physical_location_id INT
            );
        """))
except Exception as e:
    print("No se pudo crear la tabla itam.employees automáticamente:", e)