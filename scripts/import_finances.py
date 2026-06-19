import pandas as pd
from sqlalchemy import create_engine, text

# Configuración de conexión
DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD = "localhost", "5432", "postgres", "postgres", "Pr0y3ct0r0bt1"

def get_engine():
    return create_engine(f"postgresql+psycopg2://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}")

def import_budget_2025(engine):
    print("--- Cargando Presupuesto 2025 desde Libro1.xlsx ---")
    # Leer el Excel (ajustamos el rango basado en el análisis previo)
    df = pd.read_excel('Libro1.xlsx', sheet_name='TI', skiprows=4)
    
    # Limpiar nombres de columnas para que sean los meses
    # El Excel tiene: [CUENTAS, EGRESOS 2025, ENERO, FEBRERO...]
    mesesMap = {
        'ENERO': 1, 'FEBRERO': 2, 'MARZO': 3, 'ABRIL': 4, 'MAYO': 5, 'JUNIO': 6,
        'JULIO': 7, 'AGOSTO': 8, 'SEPTIEMBRE': 9, 'OCTUBRE': 10, 'NOVIEMBRE': 11, 'DICIEMBRE': 12
    }

    with engine.begin() as conn:
        for _, row in df.iterrows():
            code = str(row.iloc[0]).strip()
            name = str(row.iloc[1]).strip()
            
            # Solo procesamos si parece un código de cuenta (ej: 620-...)
            if not code.startswith('620') or code == 'nan':
                continue
            
            # 1. Crear o actualizar cuenta contable
            conn.execute(text("""
                INSERT INTO itam.budget_accounts (code, name) 
                VALUES (:code, :name) 
                ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
            """), {"code": code, "name": name})
            
            # Obtener ID de la cuenta
            acc_id = conn.execute(text("SELECT id FROM itam.budget_accounts WHERE code = :code"), {"code": code}).scalar()
            
            # 2. Insertar presupuesto mes a mes
            # Empezamos desde la columna 2 (ENERO) hasta la 13 (DICIEMBRE)
            for idx, (mes_nombre, mes_num) in enumerate(mesesMap.items()):
                val = row.iloc[idx + 2]
                amount = float(val) if pd.notnull(val) and str(val).replace('.','').isdigit() else 0.0
                
                conn.execute(text("""
                    INSERT INTO itam.budget_items (account_id, year, month, amount_planned)
                    VALUES (:acc_id, 2025, :month, :amount)
                    ON CONFLICT (account_id, year, month) DO UPDATE SET amount_planned = EXCLUDED.amount_planned
                """), {"acc_id": acc_id, "month": mes_num, "amount": amount})
                
    print("✅ Presupuesto 2025 cargado con éxito.")

def setup_credit_card(engine):
    print("\n--- Configurando Tarjeta Empresarial ---")
    with engine.begin() as conn:
        conn.execute(text("""
            INSERT INTO itam.credit_cards (card_name, card_holder, credit_limit, currency)
            VALUES ('Tarjeta Empresarial TI', 'ADMIN TI', 10000.00, 'MXN')
            ON CONFLICT DO NOTHING
        """))
    print("✅ Tarjeta configurada (Tope $10,000 MXN).")

if __name__ == "__main__":
    engine = get_engine()
    import_budget_2025(engine)
    setup_credit_card(engine)