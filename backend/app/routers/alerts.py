from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.database import get_db

router = APIRouter(prefix="/alerts", tags=["Alertas"])

@router.get("/")
def list_alerts(active_only: bool = True, db: Session = Depends(get_db)):
    where = "WHERE al.is_active = TRUE" if active_only else ""
    rows = db.execute(text(f"""
        SELECT al.*, a.serial_number, c.name AS categoria
        FROM itam.alerts al
        LEFT JOIN itam.assets a     ON a.id  = al.asset_id
        LEFT JOIN itam.categories c ON c.id  = a.category_id
        {where}
        ORDER BY al.created_at DESC
        LIMIT 500
    """)).mappings().all()
    return [dict(r) for r in rows]

@router.put("/{alert_id}/resolve")
def resolve_alert(alert_id: int, db: Session = Depends(get_db)):
    db.execute(text("""
        UPDATE itam.alerts
        SET is_active = FALSE, resolved_at = CURRENT_TIMESTAMP
        WHERE id = :id
    """), {"id": alert_id})
    db.commit()
    return {"message": "Alerta resuelta"}