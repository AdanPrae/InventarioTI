import psycopg2

try:
    conn = psycopg2.connect('dbname=postgres user=postgres password=Pr0y3ct0r0bt1 host=localhost')
    cur = conn.cursor()
    
    for i in range(1, 13):
        col_name = f'm{i}_accounting_spent'
        cur.execute(f'''
            ALTER TABLE itam.budgets 
            ADD COLUMN IF NOT EXISTS {col_name} NUMERIC(15,2) DEFAULT 0.0;
        ''')
    
    conn.commit()
    print("Accounting columns added successfully.")
except Exception as e:
    print(f"Error: {e}")
finally:
    if 'conn' in locals() and conn:
        conn.close()
