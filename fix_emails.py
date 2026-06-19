from sqlalchemy import create_engine, text
engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
conn = engine.connect()
conn.execute(text("UPDATE itam.users SET email = REPLACE(email, '@fundacion.local', '@proyectoroberto.org.mx')"))
conn.commit()
print('Hecho')
