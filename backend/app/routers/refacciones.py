from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.database import get_db

router = APIRouter(prefix="/refacciones", tags=["refacciones"])

@router.get("/")
def get_refacciones(limit: int = 100, skip: int = 0, q: str = None, db: Session = Depends(get_db)):
    query = "SELECT * FROM itam.refacciones_inventario WHERE activo = TRUE"
    params = {"limit": limit, "skip": skip}
    if q:
        query += " AND (nombre ILIKE :q OR codigo_interno ILIKE :q OR categoria ILIKE :q)"
        params["q"] = f"%{q}%"
        
    query += " ORDER BY nombre ASC LIMIT :limit OFFSET :skip"
    
    rows = db.execute(text(query), params).mappings().all()
    return [dict(r) for r in rows]

@router.post("/")
def create_refaccion(data: dict, db: Session = Depends(get_db)):
    query = """
    INSERT INTO itam.refacciones_inventario 
    (codigo_interno, nombre, categoria, stock_actual, stock_minimo, costo_unitario, ubicacion)
    VALUES 
    (:codigo, :nombre, :categoria, :stock_actual, :stock_minimo, :costo_unitario, :ubicacion)
    RETURNING id
    """
    try:
        res = db.execute(text(query), {
            "codigo": data.get("codigo_interno"),
            "nombre": data["nombre"],
            "categoria": data.get("categoria"),
            "stock_actual": data.get("stock_actual", 0),
            "stock_minimo": data.get("stock_minimo", 0),
            "costo_unitario": data.get("costo_unitario", 0),
            "ubicacion": data.get("ubicacion")
        })
        db.commit()
        return {"id": res.scalar(), "status": "ok"}
    except Exception as e:
        db.rollback()
        raise HTTPException(400, str(e))

@router.get("/{id}")
def get_refaccion(id: int, db: Session = Depends(get_db)):
    row = db.execute(text("SELECT * FROM itam.refacciones_inventario WHERE id = :id"), {"id": id}).mappings().fetchone()
    if not row: raise HTTPException(404, "Refacción no encontrada")
    return dict(row)

@router.put("/{id}")
def update_refaccion(id: int, data: dict, db: Session = Depends(get_db)):
    query = """
    UPDATE itam.refacciones_inventario
    SET codigo_interno = :codigo,
        nombre = :nombre,
        categoria = :categoria,
        stock_actual = :stock_actual,
        stock_minimo = :stock_minimo,
        costo_unitario = :costo_unitario,
        ubicacion = :ubicacion
    WHERE id = :id
    """
    try:
        db.execute(text(query), {
            "id": id,
            "codigo": data.get("codigo_interno"),
            "nombre": data["nombre"],
            "categoria": data.get("categoria"),
            "stock_actual": data.get("stock_actual", 0),
            "stock_minimo": data.get("stock_minimo", 0),
            "costo_unitario": data.get("costo_unitario", 0),
            "ubicacion": data.get("ubicacion")
        })
        db.commit()
        return {"status": "ok"}
    except Exception as e:
        db.rollback()
        raise HTTPException(400, str(e))

@router.delete("/{id}")
def delete_refaccion(id: int, db: Session = Depends(get_db)):
    try:
        db.execute(text("UPDATE itam.refacciones_inventario SET activo = FALSE WHERE id = :id"), {"id": id})
        db.commit()
        return {"status": "ok"}
    except Exception as e:
        db.rollback()
        raise HTTPException(400, str(e))
