import psycopg2

try:
    conn = psycopg2.connect('dbname=postgres user=postgres password=Pr0y3ct0r0bt1 host=localhost')
    cur = conn.cursor()
    
    # 1. itam.accounts
    cur.execute("""
        CREATE TABLE IF NOT EXISTS itam.accounts (
            id SERIAL PRIMARY KEY,
            account_number VARCHAR(100) UNIQUE NOT NULL,
            description VARCHAR(500) NOT NULL,
            line VARCHAR(255),
            program VARCHAR(255),
            subaccount VARCHAR(255)
        );
    """)

    # 2. itam.budgets
    cur.execute("""
        CREATE TABLE IF NOT EXISTS itam.budgets (
            id SERIAL PRIMARY KEY,
            year INT NOT NULL,
            account_id INT NOT NULL REFERENCES itam.accounts(id) ON DELETE CASCADE,
            annual_budget NUMERIC(15,2) DEFAULT 0,
            spent NUMERIC(15,2) DEFAULT 0,
            non_deductible_tax NUMERIC(15,2) DEFAULT 0,
            UNIQUE(year, account_id)
        );
    """)

    # 3. itam.expenses
    cur.execute("""
        CREATE TABLE IF NOT EXISTS itam.expenses (
            id SERIAL PRIMARY KEY,
            expense_date DATE NOT NULL,
            invoice_number VARCHAR(100),
            is_non_deductible BOOLEAN DEFAULT FALSE,
            vendor_name VARCHAR(255) NOT NULL,
            vendor_tax_id VARCHAR(50),
            concept TEXT NOT NULL,
            subtotal_mxn NUMERIC(15,2) DEFAULT 0,
            tax_mxn NUMERIC(15,2) DEFAULT 0,
            total_mxn NUMERIC(15,2) NOT NULL,
            original_currency VARCHAR(10) DEFAULT 'MXN',
            total_foreign NUMERIC(15,2),
            exchange_rate NUMERIC(15,4) DEFAULT 1.0,
            account_id INT NOT NULL REFERENCES itam.accounts(id),
            tax_penalty_amount NUMERIC(15,2) DEFAULT 0,
            asset_id INT REFERENCES itam.assets(id),
            xml_file_path VARCHAR(500),
            pdf_file_path VARCHAR(500),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)
    
    conn.commit()
    print("Tablas financieras creadas correctamente.")

except Exception as e:
    print("Error:", e)
finally:
    if 'conn' in locals() and conn:
        conn.close()
