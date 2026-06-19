from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session
from datetime import datetime
import pandas as pd
import io
import json
import os
import google.generativeai as genai

genai.configure(api_key="AIzaSyDLxwTaN8TcbOBX6N2fxf9si8X9Z-KwBOs")

from app.database import get_db

router = APIRouter(prefix="/budget", tags=["Budget"])

@router.get("/")
def get_budgets(year: int = None, db: Session = Depends(get_db)):
    if not year:
        year = datetime.now().year
        
    query = text("""
        SELECT b.id, b.year, b.annual_budget, b.spent, b.non_deductible_tax,
               (b.annual_budget - b.spent - b.non_deductible_tax) as available,
               a.account_number, a.description, a.line, a.program, a.subaccount
        FROM itam.budgets b
        JOIN itam.accounts a ON b.account_id = a.id
        WHERE b.year = :year
        ORDER BY a.account_number
    """)
    rows = db.execute(query, {"year": year}).mappings().all()
    return [dict(r) for r in rows]

@router.get("/summary")
def get_budget_summary(year: int = None, db: Session = Depends(get_db)):
    if not year:
        year = datetime.now().year
        
    query = text("""
        SELECT 
            COALESCE(SUM(b.annual_budget), 0) as total_budget,
            COALESCE(SUM(b.spent), 0) as total_spent,
            COALESCE(SUM(b.non_deductible_tax), 0) as total_penalty,
            COALESCE(SUM(b.annual_budget) - SUM(b.spent) - SUM(b.non_deductible_tax), 0) as total_available
        FROM itam.budgets b
        JOIN itam.accounts a ON a.id = b.account_id
        WHERE b.year = :year
          AND a.account_number NOT LIKE '620-006-___-000-000-000'
          AND a.account_number != '620-006-000-000-000-000'
    """)
    row = db.execute(query, {"year": year}).mappings().fetchone()
    return dict(row)

@router.post("/upload")
async def upload_budget(year: int = Form(...), file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.endswith('.xlsx'):
        raise HTTPException(status_code=400, detail="Debe ser un archivo Excel (.xlsx)")
        
    try:
        content = await file.read()
        df = pd.read_excel(io.BytesIO(content), header=4)
        
        updated_count = 0
        for index, row in df.iterrows():
            cuenta = str(row.iloc[0]).strip()
            if cuenta and cuenta != 'nan' and '-' in cuenta:
                annual_total = row.iloc[-1]
                if pd.isna(annual_total) or annual_total == 'nan':
                    annual_total = 0
                try:
                    annual_total = float(annual_total)
                except:
                    annual_total = 0
                
                # Extract monthly budgets
                m = []
                for i in range(2, 14):
                    val = row.iloc[i]
                    if pd.isna(val) or val == 'nan':
                        val = 0
                    try:
                        val = float(val)
                    except:
                        val = 0
                    m.append(val)
                
                # Only zero out the root TI account
                if cuenta == '620-006-000-000-000-000':
                    annual_total = 0
                    m = [0]*12
                
                acc_id = db.execute(text("SELECT id FROM itam.accounts WHERE account_number = :cuenta"), {"cuenta": cuenta}).scalar()
                
                if acc_id:
                    db.execute(text("""
                        INSERT INTO itam.budgets (year, account_id, annual_budget,
                            m1_budget, m2_budget, m3_budget, m4_budget, m5_budget, m6_budget,
                            m7_budget, m8_budget, m9_budget, m10_budget, m11_budget, m12_budget)
                        VALUES (:year, :acc_id, :budget,
                            :m1, :m2, :m3, :m4, :m5, :m6, :m7, :m8, :m9, :m10, :m11, :m12)
                        ON CONFLICT (year, account_id) DO UPDATE SET 
                            annual_budget = EXCLUDED.annual_budget,
                            m1_budget = EXCLUDED.m1_budget, m2_budget = EXCLUDED.m2_budget, m3_budget = EXCLUDED.m3_budget,
                            m4_budget = EXCLUDED.m4_budget, m5_budget = EXCLUDED.m5_budget, m6_budget = EXCLUDED.m6_budget,
                            m7_budget = EXCLUDED.m7_budget, m8_budget = EXCLUDED.m8_budget, m9_budget = EXCLUDED.m9_budget,
                            m10_budget = EXCLUDED.m10_budget, m11_budget = EXCLUDED.m11_budget, m12_budget = EXCLUDED.m12_budget;
                    """), {
                        "year": year, "acc_id": acc_id, "budget": annual_total,
                        "m1": m[0], "m2": m[1], "m3": m[2], "m4": m[3], "m5": m[4], "m6": m[5],
                        "m7": m[6], "m8": m[7], "m9": m[8], "m10": m[9], "m11": m[10], "m12": m[11]
                    })
                    updated_count += 1
        
        db.commit()
        return {"success": True, "message": f"Se actualizaron {updated_count} partidas para el año {year}."}
        
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/validar-disponibilidad/")
def validar_disponibilidad(data: dict, db: Session = Depends(get_db)):
    subcuenta_id = data.get("subcuenta_id")
    monto_a_gastar = data.get("monto_a_gastar")
    
    if not subcuenta_id or monto_a_gastar is None:
        raise HTTPException(status_code=400, detail="subcuenta_id y monto_a_gastar son requeridos")
        
    try:
        monto_a_gastar = float(monto_a_gastar)
    except ValueError:
        raise HTTPException(status_code=400, detail="monto_a_gastar debe ser un número válido")

    sub = db.execute(text("""
        SELECT id, nombre, monto_anual_asignado, monto_reservado, monto_ejecutado 
        FROM itam.presupuesto_subcuentas WHERE id = :sid
    """), {"sid": subcuenta_id}).mappings().fetchone()
    
    if not sub:
        raise HTTPException(status_code=404, detail="Subcuenta no encontrada")
        
    monto_anual_asignado = float(sub["monto_anual_asignado"] or 0)
    monto_reservado = float(sub["monto_reservado"] or 0)
    monto_ejecutado = float(sub["monto_ejecutado"] or 0)
    
    disponible = monto_anual_asignado - (monto_reservado + monto_ejecutado)
    
    if monto_a_gastar > disponible:
        raise HTTPException(
            status_code=400, 
            detail=f"Alerta de Sobregiro: El monto a gastar ({monto_a_gastar:,.2f}) supera el disponible actual ({disponible:,.2f}) para la subcuenta '{sub['nombre']}'."
        )
        
    return {
        "success": True,
        "subcuenta": sub["nombre"],
        "monto_anual_asignado": monto_anual_asignado,
        "monto_reservado": monto_reservado,
        "monto_ejecutado": monto_ejecutado,
        "disponible": disponible,
        "monto_a_gastar": monto_a_gastar,
        "disponible_restante": disponible - monto_a_gastar
    }

@router.get("/subcuentas")
def get_subcuentas(db: Session = Depends(get_db)):
    query = text("""
        SELECT s.*, c.codigo_cuenta, c.nombre as cuenta_nombre
        FROM itam.presupuesto_subcuentas s
        JOIN itam.presupuesto_cuentas c ON s.cuenta_id = c.id
        ORDER BY c.codigo_cuenta, s.codigo_subcuenta
    """)
    rows = db.execute(query).mappings().all()
    return [dict(r) for r in rows]

@router.post("/subcuentas")
def create_subcuenta(data: dict, db: Session = Depends(get_db)):
    cuenta_id = data.get("cuenta_id")
    codigo_subcuenta = data.get("codigo_subcuenta")
    nombre = data.get("nombre")
    monto_anual_asignado = data.get("monto_anual_asignado", 0)
    
    if not cuenta_id or not codigo_subcuenta or not nombre:
        raise HTTPException(status_code=400, detail="cuenta_id, codigo_subcuenta y nombre son requeridos")
        
    try:
        db.execute(text("""
            INSERT INTO itam.presupuesto_subcuentas (cuenta_id, codigo_subcuenta, nombre, monto_anual_asignado)
            VALUES (:cuenta_id, :codigo_subcuenta, :nombre, :monto)
        """), {
            "cuenta_id": cuenta_id,
            "codigo_subcuenta": codigo_subcuenta,
            "nombre": nombre,
            "monto": monto_anual_asignado
        })
        db.commit()
        return {"success": True, "message": "Subcuenta creada exitosamente"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/upload-statement/")
async def upload_bank_statement(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="El archivo debe ser un PDF.")
        
    try:
        content = await file.read()
        
        # We must use gemini.genai instead, but for now we follow the previous implementation style from expenses.py
        model = genai.GenerativeModel('gemini-2.5-flash')
        prompt = """
        Extrae el saldo actual o final de este estado de cuenta bancario.
        Tu respuesta debe ser ÚNICAMENTE un objeto JSON válido con la llave 'saldo_actual' y el valor numérico (float), sin texto adicional ni bloques de código markdown.
        Ejemplo: {"saldo_actual": 150500.50}
        """
        response = model.generate_content([{"mime_type": "application/pdf", "data": content}, prompt])
        resp_text = response.text.strip()
        if resp_text.startswith("```json"):
            resp_text = resp_text[7:-3]
        elif resp_text.startswith("```"):
            resp_text = resp_text[3:-3]
            
        ia_data = json.loads(resp_text)
        saldo_actual = float(ia_data.get("saldo_actual", 0.0))
        
        db.execute(text("""
            INSERT INTO itam.configuracion_tesoreria (saldo_bancos_actual, ultima_actualizacion)
            VALUES (:saldo, NOW())
        """), {"saldo": saldo_actual})
        db.commit()
        
        return {"success": True, "saldo_actual": saldo_actual, "message": "Saldo actualizado exitosamente desde el estado de cuenta."}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error procesando estado de cuenta: {str(e)}")