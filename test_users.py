from sqlalchemy import create_engine, text
engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
conn = engine.connect()
result = conn.execute(text('SELECT * FROM itam.users LIMIT 1')).mappings().all()
print(result)

