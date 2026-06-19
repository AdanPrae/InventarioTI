from sqlalchemy import create_engine, text
engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
with engine.connect() as db:
    cols = db.execute(text("SELECT column_name FROM information_schema.columns WHERE table_schema='itam' AND table_name='asset_health' ORDER BY ordinal_position")).fetchall()
    print('asset_health columns:', [c[0] for c in cols])
