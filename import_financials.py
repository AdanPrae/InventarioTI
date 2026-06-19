import pandas as pd
import psycopg2
import math

try:
    conn = psycopg2.connect('dbname=postgres user=postgres password=Pr0y3ct0r0bt1 host=localhost')
    cur = conn.cursor()
    
    # 1. Cargar CUENTAS.xlsx
    print("Cargando CUENTAS.xlsx...")
    df_cuentas = pd.read_excel('d:/SistemasNuevos/InventarioTI/data/CUENTAS.xlsx', header=1)
    # The columns are likely 'Cuenta' and 'Descripción de la cuenta' (or with some accents)
    col_cuenta = df_cuentas.columns[0]
    col_desc = df_cuentas.columns[1]
    
    for index, row in df_cuentas.iterrows():
        cuenta = str(row[col_cuenta]).strip()
        desc = str(row[col_desc]).strip()
        
        if cuenta and cuenta != 'nan' and desc and desc != 'nan':
            # Derive line, program, subaccount heuristically if possible or leave empty for now
            # Typically 1st part is line, 2nd is program, etc.
            parts = cuenta.split('-')
            line = parts[0] if len(parts) > 0 else None
            program = parts[1] if len(parts) > 1 else None
            subaccount = parts[2] if len(parts) > 2 else None
            
            cur.execute("""
                INSERT INTO itam.accounts (account_number, description, line, program, subaccount)
                VALUES (%s, %s, %s, %s, %s)
                ON CONFLICT (account_number) DO UPDATE SET description = EXCLUDED.description;
            """, (cuenta, desc, line, program, subaccount))
            
    conn.commit()
    print("Cuentas cargadas correctamente.")
    
    # 2. Cargar Presupuestos
    print("Cargando Presupuesto TI 2026.xlsx...")
    df_presup = pd.read_excel('d:/SistemasNuevos/InventarioTI/data/Presupuesto TI 2026.xlsx', header=4)
    # Index 0 is 'CUENTAS'
    # Last col is 'TOTAL ANUAL'
    # Let's find the rows that have a valid account number
    
    for index, row in df_presup.iterrows():
        cuenta = str(row.iloc[0]).strip()
        if cuenta and cuenta != 'nan' and '-' in cuenta:
            # It's an account row
            annual_total = row.iloc[-1]
            if pd.isna(annual_total) or annual_total == 'nan':
                annual_total = 0
                
            try:
                annual_total = float(annual_total)
            except:
                annual_total = 0
                
            # Get account id
            cur.execute("SELECT id FROM itam.accounts WHERE account_number = %s", (cuenta,))
            res = cur.fetchone()
            if res:
                acc_id = res[0]
                cur.execute("""
                    INSERT INTO itam.budgets (year, account_id, annual_budget)
                    VALUES (2026, %s, %s)
                    ON CONFLICT (year, account_id) DO UPDATE SET annual_budget = EXCLUDED.annual_budget;
                """, (acc_id, annual_total))
            else:
                print(f"Cuenta no encontrada para presupuesto: {cuenta}")
                
    conn.commit()
    print("Presupuestos 2026 cargados correctamente.")

except Exception as e:
    print("Error:", e)
finally:
    if 'conn' in locals() and conn:
        conn.close()
