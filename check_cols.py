from sqlalchemy import create_engine, text
e = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
with e.connect() as c:
    rows = c.execute(text("SELECT column_name FROM information_schema.columns WHERE table_schema='itam' AND table_name='checklist_orden'")).fetchall()
    print([r[0] for r in rows])
