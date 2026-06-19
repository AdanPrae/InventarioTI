from sqlalchemy import create_engine, text

engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')

def sync_budgets():
    with engine.begin() as db:
        # 1. Reset all budgets to 0 for spent and penalty
        db.execute(text("""
            UPDATE itam.budgets 
            SET spent = 0, non_deductible_tax = 0
        """))
        
        # 2. Get all expenses
        expenses = db.execute(text("""
            SELECT account_id, EXTRACT(YEAR FROM expense_date) as year, 
                   total_mxn, tax_penalty_amount
            FROM itam.expenses
        """)).fetchall()
        
        # 3. Re-aggregate
        penalty_account_id = db.execute(text("SELECT id FROM itam.accounts WHERE account_number = '620-006-012-002-000-000'")).scalar()
        
        for exp in expenses:
            account_id = exp[0]
            year = int(exp[1])
            total_mxn = float(exp[2])
            penalty = float(exp[3] or 0)
            
            if total_mxn > 0:
                db.execute(text("""
                    UPDATE itam.budgets 
                    SET spent = spent + :total
                    WHERE account_id = :acc AND year = :year
                """), {"total": total_mxn, "acc": account_id, "year": year})
                
            if penalty > 0 and penalty_account_id:
                db.execute(text("""
                    UPDATE itam.budgets 
                    SET non_deductible_tax = non_deductible_tax + :penalty
                    WHERE account_id = :acc AND year = :year
                """), {"penalty": penalty, "acc": penalty_account_id, "year": year})
                
        print(f"Resynced {len(expenses)} expenses to the budget successfully.")

if __name__ == '__main__':
    sync_budgets()
