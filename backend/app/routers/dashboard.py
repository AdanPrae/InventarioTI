from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.database import get_db
import pandas as pd
import io

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/kpis")
def get_kpis(db: Session = Depends(get_db)):

    # Activos por estado
    assets = db.execute(text("""
        SELECT status, COUNT(*) as total
        FROM itam.assets
        GROUP BY status
        ORDER BY total DESC
    """)).mappings().all()

    # Health summary
    health = db.execute(text("""
        SELECT health_status, COUNT(*) as total
        FROM itam.asset_health
        GROUP BY health_status
        ORDER BY total DESC
    """)).mappings().all()

    # Alertas activas
    alerts = db.execute(text("""
        SELECT alert_type, severity, COUNT(*) as total
        FROM itam.alerts
        WHERE is_active = TRUE
        GROUP BY alert_type, severity
        ORDER BY total DESC
    """)).mappings().all()

    # Presupuesto vs ejecutado (año 2025 — mes actual)
    budget = db.execute(text("""
        SELECT
            SUM(presupuesto)    AS presupuesto_mes,
            SUM(real_ejecutado) AS ejecutado_mes,
            SUM(remanente)      AS remanente_mes
        FROM itam.vw_budget_vs_actual
        WHERE year = 2025
          AND month = EXTRACT(MONTH FROM CURRENT_DATE)
    """)).mappings().first()

    # Tarjeta empresarial
    card = db.execute(text("""
        SELECT
            cc.card_name,
            cc.credit_limit,
            COALESCE(SUM(e.amount_mxn), 0) AS gastado_mes,
            cc.credit_limit - COALESCE(SUM(e.amount_mxn), 0) AS disponible
        FROM itam.credit_cards cc
        LEFT JOIN itam.expenses e
            ON e.card_id = cc.id
            AND EXTRACT(MONTH FROM e.expense_date) = EXTRACT(MONTH FROM CURRENT_DATE)
            AND EXTRACT(YEAR  FROM e.expense_date) = EXTRACT(YEAR  FROM CURRENT_DATE)
        WHERE cc.is_active = TRUE
        GROUP BY cc.id, cc.card_name, cc.credit_limit
    """)).mappings().all()

    # ✅ NUEVO: Activos por categoría
    categories = db.execute(text("""
        SELECT
            COALESCE(a.categoria, c.name, 'Sin categoría') AS categoria,
            COUNT(*) AS total
        FROM itam.assets a
        LEFT JOIN itam.categories c ON c.id = a.category_id
        GROUP BY COALESCE(a.categoria, c.name, 'Sin categoría')
        ORDER BY total DESC
    """)).mappings().all()

    # ✅ NUEVO: Clasificación Operativo vs Educativo
    clasificacion = db.execute(text("""
        SELECT
            CASE
                WHEN COALESCE(a.ubicacion, l.name, '') ILIKE '%sala%'
                  OR COALESCE(a.ubicacion, l.name, '') ILIKE '%lab%'
                  OR COALESCE(a.ubicacion, l.name, '') ILIKE '%computo%'
                  OR COALESCE(a.ubicacion, l.name, '') ILIKE '%cómputo%'
                  OR COALESCE(a.ubicacion, l.name, '') ILIKE '%aula%'
                  OR COALESCE(a.ubicacion, l.name, '') ILIKE '%educati%'
                THEN 'EDUCATIVO'
                ELSE 'OPERATIVO'
            END AS tipo,
            COUNT(*) AS total
        FROM itam.assets a
        LEFT JOIN itam.locations l ON l.id = a.location_id
        GROUP BY tipo
        ORDER BY tipo
    """)).mappings().all()

    # ✅ NUEVO: Resumen por categoría + health (para tabla ejecutiva)
    category_health = db.execute(text("""
        SELECT
            COALESCE(a.categoria, c.name, 'Sin categoría') AS categoria,
            ah.health_status,
            COUNT(*) AS total
        FROM itam.assets a
        LEFT JOIN itam.categories c    ON c.id  = a.category_id
        LEFT JOIN itam.asset_health ah ON ah.asset_id = a.id
        WHERE a.status <> 'BAJA'
        GROUP BY COALESCE(a.categoria, c.name, 'Sin categoría'), ah.health_status
        ORDER BY COALESCE(a.categoria, c.name, 'Sin categoría'), ah.health_status
    """)).mappings().all()

    return {
        "assets_by_status":   [dict(r) for r in assets],
        "health_summary":     [dict(r) for r in health],
        "alerts_summary":     [dict(r) for r in alerts],
        "budget_mes":         dict(budget) if budget else {},
        "tarjeta":            [dict(r) for r in card],
        "assets_by_category": [dict(r) for r in categories],
        "clasificacion":      [dict(r) for r in clasificacion],
        "category_health":    [dict(r) for r in category_health],
    }

@router.get("/budget-anual")
def get_budget_anual(year: int = 2025, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT month, SUM(presupuesto) AS presupuesto, SUM(real_ejecutado) AS ejecutado
        FROM itam.vw_budget_vs_actual
        WHERE year = :year
        GROUP BY month
        ORDER BY month
    """), {"year": year}).mappings().all()
    return [dict(r) for r in rows]


@router.get("/budget-expenses")
def get_budget_expenses_dashboard(year: int = None, db: Session = Depends(get_db)):
    """Comprehensive Budget vs Expenses dashboard data."""
    from datetime import datetime as _dt
    if not year:
        year = _dt.now().year

    # 1. TOTAL SUMMARY: Budget total vs Gastos total (only leaf accounts to avoid double-counting)
    summary = db.execute(text("""
        WITH leaf_accounts AS (
            SELECT b.id
            FROM itam.budgets b
            JOIN itam.accounts a ON a.id = b.account_id
            WHERE b.year = :year
              AND a.account_number LIKE '620-006-%'
              AND a.account_number NOT LIKE '620-006-___-000-000-000'
              AND a.account_number != '620-006-000-000-000-000'
        )
        SELECT
            COALESCE(SUM(b.annual_budget), 0) AS total_budget,
            COALESCE(SUM(b.spent), 0) AS total_spent,
            COALESCE(SUM(b.non_deductible_tax), 0) AS total_penalty,
            COALESCE(SUM(b.annual_budget) - SUM(b.spent) - SUM(b.non_deductible_tax), 0) AS total_available
        FROM itam.budgets b
        WHERE b.id IN (SELECT id FROM leaf_accounts)
    """), {"year": year}).mappings().first()

    # 2. GASTOS POR PROVEEDOR (Todos)
    by_vendor = db.execute(text("""
        SELECT
            UPPER(COALESCE(e.vendor_name, 'Sin proveedor')) AS vendor,
            COUNT(*) AS num_facturas,
            COALESCE(SUM(e.total_mxn), 0) AS total
        FROM itam.expenses e
        WHERE EXTRACT(YEAR FROM e.expense_date) = :year
        GROUP BY UPPER(COALESCE(e.vendor_name, 'Sin proveedor'))
        ORDER BY total DESC
    """), {"year": year}).mappings().all()

    # 3. GASTOS POR MES vs PRESUPUESTO MENSUAL (only leaf accounts)
    monthly = db.execute(text("""
        WITH leaf_budgets AS (
            SELECT b.*
            FROM itam.budgets b
            JOIN itam.accounts a ON a.id = b.account_id
            WHERE b.year = :year
              AND a.account_number LIKE '620-006-%'
              AND a.account_number NOT LIKE '620-006-___-000-000-000'
              AND a.account_number != '620-006-000-000-000-000'
        ),
        monthly_expenses AS (
            SELECT
                EXTRACT(MONTH FROM e.expense_date)::int AS month,
                COALESCE(SUM(e.total_mxn), 0) AS spent
            FROM itam.expenses e
            WHERE EXTRACT(YEAR FROM e.expense_date) = :year
            GROUP BY EXTRACT(MONTH FROM e.expense_date)::int
        ),
        monthly_budget AS (
            SELECT 
                UNNEST(ARRAY[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) AS month,
                UNNEST(ARRAY[
                    SUM(m1_budget), SUM(m2_budget), SUM(m3_budget),
                    SUM(m4_budget), SUM(m5_budget), SUM(m6_budget),
                    SUM(m7_budget), SUM(m8_budget), SUM(m9_budget),
                    SUM(m10_budget), SUM(m11_budget), SUM(m12_budget)
                ]) AS budget_monthly
            FROM leaf_budgets
        )
        SELECT
            mb.month,
            COALESCE(me.spent, 0) AS spent,
            ROUND(COALESCE(mb.budget_monthly, 0), 2) AS budget_monthly,
            ROUND(COALESCE(mb.budget_monthly, 0) - COALESCE(me.spent, 0), 2) AS difference,
            CASE WHEN mb.budget_monthly > 0
                THEN ROUND((COALESCE(me.spent, 0) / mb.budget_monthly) * 100, 1)
                ELSE 0
            END AS pct_spent
        FROM monthly_budget mb
        LEFT JOIN monthly_expenses me ON me.month = mb.month
        ORDER BY mb.month
    """), {"year": year}).mappings().all()

    # 4. DISTRIBUCIÓN POR DESCRIPCIÓN / CATEGORÍA (para pie chart)
    by_category = db.execute(text("""
        SELECT
            COALESCE(a.description, 'Sin categoría') AS category,
            COALESCE(SUM(e.total_mxn), 0) AS total
        FROM itam.expenses e
        LEFT JOIN itam.accounts a ON a.id = e.account_id
        WHERE EXTRACT(YEAR FROM e.expense_date) = :year
        GROUP BY COALESCE(a.description, 'Sin categoría')
        HAVING SUM(e.total_mxn) > 0
        ORDER BY total DESC
    """), {"year": year}).mappings().all()

    # 5. BUDGET POR CUENTA (para pie chart de distribución del presupuesto - solo cuentas padre)
    budget_by_account = db.execute(text("""
        SELECT
            COALESCE(a.description, 'Sin categoría') AS category,
            COALESCE(b.annual_budget, 0) AS budget,
            COALESCE(b.spent, 0) AS spent
        FROM itam.budgets b
        JOIN itam.accounts a ON a.id = b.account_id
        WHERE b.year = :year 
          AND a.account_number LIKE '620-006-___-000-000-000'
          AND a.account_number != '620-006-000-000-000-000'
          AND b.annual_budget > 0
        ORDER BY b.annual_budget DESC
    """), {"year": year}).mappings().all()

    # 6. ÚLTIMOS GASTOS (recientes)
    recent = db.execute(text("""
        SELECT
            e.id, e.expense_date, e.invoice_number, e.vendor_name,
            e.concept, e.total_mxn,
            COALESCE(a.description, '') AS account_desc,
            e.sat_status
        FROM itam.expenses e
        LEFT JOIN itam.accounts a ON a.id = e.account_id
        WHERE EXTRACT(YEAR FROM e.expense_date) = :year
        ORDER BY e.expense_date DESC
        LIMIT 10
    """), {"year": year}).mappings().all()

    # 7. MATRIZ CUENTAS x MES (ALL accounts with hierarchy for Excel-style table)
    matrix = db.execute(text("""
        WITH expenses_matrix AS (
            SELECT
                e.account_id,
                EXTRACT(MONTH FROM e.expense_date)::int AS month,
                SUM(e.total_mxn) as spent
            FROM itam.expenses e
            WHERE EXTRACT(YEAR FROM e.expense_date) = :year
            GROUP BY e.account_id, EXTRACT(MONTH FROM e.expense_date)::int
        )
        SELECT
            a.account_number,
            a.description,
            b.annual_budget,
            b.non_deductible_tax,
            b.spent as total_budget_spent,
            CASE WHEN a.account_number LIKE '620-006-___-000-000-000' THEN true ELSE false END AS is_parent,
            b.m1_budget, b.m2_budget, b.m3_budget, b.m4_budget, b.m5_budget, b.m6_budget,
            b.m7_budget, b.m8_budget, b.m9_budget, b.m10_budget, b.m11_budget, b.m12_budget,
            COALESCE(e1.spent, 0) as m1_spent, COALESCE(e2.spent, 0) as m2_spent, COALESCE(e3.spent, 0) as m3_spent,
            COALESCE(e4.spent, 0) as m4_spent, COALESCE(e5.spent, 0) as m5_spent, COALESCE(e6.spent, 0) as m6_spent,
            COALESCE(e7.spent, 0) as m7_spent, COALESCE(e8.spent, 0) as m8_spent, COALESCE(e9.spent, 0) as m9_spent,
            COALESCE(e10.spent, 0) as m10_spent, COALESCE(e11.spent, 0) as m11_spent, COALESCE(e12.spent, 0) as m12_spent,
            b.m1_accounting_spent, b.m2_accounting_spent, b.m3_accounting_spent, b.m4_accounting_spent,
            b.m5_accounting_spent, b.m6_accounting_spent, b.m7_accounting_spent, b.m8_accounting_spent,
            b.m9_accounting_spent, b.m10_accounting_spent, b.m11_accounting_spent, b.m12_accounting_spent
        FROM itam.budgets b
        JOIN itam.accounts a ON a.id = b.account_id
        LEFT JOIN expenses_matrix e1 ON e1.account_id = b.account_id AND e1.month = 1
        LEFT JOIN expenses_matrix e2 ON e2.account_id = b.account_id AND e2.month = 2
        LEFT JOIN expenses_matrix e3 ON e3.account_id = b.account_id AND e3.month = 3
        LEFT JOIN expenses_matrix e4 ON e4.account_id = b.account_id AND e4.month = 4
        LEFT JOIN expenses_matrix e5 ON e5.account_id = b.account_id AND e5.month = 5
        LEFT JOIN expenses_matrix e6 ON e6.account_id = b.account_id AND e6.month = 6
        LEFT JOIN expenses_matrix e7 ON e7.account_id = b.account_id AND e7.month = 7
        LEFT JOIN expenses_matrix e8 ON e8.account_id = b.account_id AND e8.month = 8
        LEFT JOIN expenses_matrix e9 ON e9.account_id = b.account_id AND e9.month = 9
        LEFT JOIN expenses_matrix e10 ON e10.account_id = b.account_id AND e10.month = 10
        LEFT JOIN expenses_matrix e11 ON e11.account_id = b.account_id AND e11.month = 11
        LEFT JOIN expenses_matrix e12 ON e12.account_id = b.account_id AND e12.month = 12
        WHERE b.year = :year
          AND a.account_number LIKE '620-006-%'
          AND a.account_number != '620-006-000-000-000-000'
        ORDER BY a.account_number
    """), {"year": year}).mappings().all()

    return {
        "year": year,
        "summary": dict(summary) if summary else {},
        "by_vendor": [dict(r) for r in by_vendor],
        "monthly": [dict(r) for r in monthly],
        "by_category": [dict(r) for r in by_category],
        "budget_by_account": [dict(r) for r in budget_by_account],
        "recent_expenses": [dict(r) for r in recent],
        "matrix": [dict(r) for r in matrix]
    }

@router.post("/upload-accounting")
async def upload_accounting(year: int = 2026, file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="El archivo debe ser Excel (.xlsx o .xls)")
    
    contents = await file.read()
    try:
        df = pd.read_excel(io.BytesIO(contents), sheet_name="INTEGRAL")
        
        updates = []
        for i, row in df.iterrows():
            cuenta = str(row.iloc[0]).strip()
            if not cuenta or not cuenta.startswith("620-"): continue
            
            m_spent = {}
            for m in range(1, 13):
                col_idx = 3 + (m * 2) 
                try:
                    val = row.iloc[col_idx]
                    val_float = float(val) if not pd.isna(val) else 0.0
                except:
                    val_float = 0.0
                m_spent[f'm{m}_accounting_spent'] = val_float
                
            updates.append({"cuenta": cuenta, "year": year, **m_spent})
            
        for u in updates:
            db.execute(text("""
                UPDATE itam.budgets
                SET m1_accounting_spent = :m1_accounting_spent,
                    m2_accounting_spent = :m2_accounting_spent,
                    m3_accounting_spent = :m3_accounting_spent,
                    m4_accounting_spent = :m4_accounting_spent,
                    m5_accounting_spent = :m5_accounting_spent,
                    m6_accounting_spent = :m6_accounting_spent,
                    m7_accounting_spent = :m7_accounting_spent,
                    m8_accounting_spent = :m8_accounting_spent,
                    m9_accounting_spent = :m9_accounting_spent,
                    m10_accounting_spent = :m10_accounting_spent,
                    m11_accounting_spent = :m11_accounting_spent,
                    m12_accounting_spent = :m12_accounting_spent
                WHERE year = :year AND account_id IN (SELECT id FROM itam.accounts WHERE account_number = :cuenta)
            """), u)
        db.commit()
        return {"success": True, "message": "Gasto contable actualizado correctamente."}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/budget-subaccounts")
def get_budget_subaccounts(year: int, metodo_pago: str = "TODOS", db: Session = Depends(get_db)):
    expense_filter = ""
    cpp_filter = ""
    params = {"year": year}
    if metodo_pago != "TODOS":
        expense_filter = " AND e.metodo_pago = :metodo "
        cpp_filter = " AND c.metodo_pago = :metodo "
        params["metodo"] = metodo_pago
        
    query = text(f"""
        WITH leaf_accounts AS (
            SELECT a.id, a.account_number, a.description, COALESCE(b.annual_budget, 0) as monto_anual_asignado
            FROM itam.accounts a
            LEFT JOIN itam.budgets b ON b.account_id = a.id AND b.year = :year
            WHERE a.account_number LIKE '620-006-%'
              AND a.account_number NOT LIKE '620-006-___-000-000-000'
              AND a.account_number != '620-006-000-000-000-000'
        ),
        ejecutado AS (
            SELECT e.account_id, SUM(e.total_mxn) as monto_ejecutado
            FROM itam.expenses e
            WHERE EXTRACT(YEAR FROM e.expense_date) = :year
            {expense_filter}
            GROUP BY e.account_id
        ),
        reservado AS (
            SELECT c.account_id, SUM(c.monto_total * COALESCE(c.tipo_cambio, 1)) as monto_reservado
            FROM itam.cuentas_por_pagar c
            WHERE EXTRACT(YEAR FROM c.fecha_vencimiento) = :year
              AND c.estado_pago != 'PAGADO'
            {cpp_filter}
            GROUP BY c.account_id
        )
        SELECT 
            l.description as nombre,
            l.monto_anual_asignado,
            COALESCE(e.monto_ejecutado, 0) as monto_ejecutado,
            COALESCE(r.monto_reservado, 0) as monto_reservado
        FROM leaf_accounts l
        LEFT JOIN ejecutado e ON e.account_id = l.id
        LEFT JOIN reservado r ON r.account_id = l.id
        ORDER BY l.account_number
    """)
    rows = db.execute(query, params).mappings().all()
    return [dict(r) for r in rows]