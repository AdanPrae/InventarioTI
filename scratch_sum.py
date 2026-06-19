from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

engine = create_engine("postgresql+psycopg2://postgres:Pr0y3ct0r0bt1@localhost:5432/postgres")
Session = sessionmaker(bind=engine)
db = Session()

print("=== TOTAL SUM ALL ===")
print(db.execute(text("SELECT SUM(annual_budget) FROM itam.budgets WHERE year=2026")).scalar())

print("=== TOTAL SUM LEAF ===")
r = db.execute(text("""
    WITH leaf_accounts AS (
        SELECT b.id, a.account_number, b.annual_budget
        FROM itam.budgets b
        JOIN itam.accounts a ON a.id = b.account_id
        WHERE b.year = 2026
          AND NOT EXISTS (
            SELECT 1 FROM itam.accounts child
            WHERE child.account_number LIKE SUBSTRING(a.account_number FROM 1 FOR 11) || '%'
              AND child.account_number != a.account_number
          )
    )
    SELECT SUM(annual_budget) FROM leaf_accounts
""")).scalar()
print(r)

print("=== PARENT ACCOUNTS ===")
parents = db.execute(text("""
    SELECT a.account_number, b.annual_budget
    FROM itam.budgets b
    JOIN itam.accounts a ON a.id = b.account_id
    WHERE b.year = 2026
      AND EXISTS (
        SELECT 1 FROM itam.accounts child
        WHERE child.account_number LIKE SUBSTRING(a.account_number FROM 1 FOR 11) || '%'
          AND child.account_number != a.account_number
      )
""")).mappings().all()
for p in parents:
    print(dict(p))

db.close()
