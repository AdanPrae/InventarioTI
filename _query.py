from sqlalchemy import create_engine, text
engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
with engine.begin() as db:
    db.execute(text("UPDATE itam.users SET mod_vault = TRUE"))
    rows = db.execute(text("SELECT username, role, mod_vault FROM itam.users")).fetchall()
    for r in rows:
        print(r)
print("Done - vault enabled for all users")
