from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

engine = create_engine("postgresql+psycopg2://postgres:Pr0y3ct0r0bt1@localhost:5432/postgres")
Session = sessionmaker(bind=engine)
db = Session()

r = db.execute(text("""
    SELECT SUM(annual_budget) 
    FROM itam.budgets b
    JOIN itam.accounts a ON a.id = b.account_id
    WHERE a.account_number NOT LIKE '620-006-___-000-000-000'
      AND a.account_number != '620-006-000-000-000-000'
""")).scalar()
print(f"Child level sum: {r}")

db.close()
