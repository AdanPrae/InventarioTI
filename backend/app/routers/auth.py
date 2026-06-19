from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy import text
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
import jwt
import bcrypt

from app.database import get_db

SECRET_KEY = "tu_super_clave_secreta_aqui"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

router = APIRouter(prefix="/auth", tags=["Auth"])

def verify_password(plain_password, hashed_password):
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

def get_password_hash(password):
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

@router.post("/login")
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.execute(
        text("""
            SELECT id, username, password_hash, role, full_name, is_active,
                   can_create, can_edit, can_delete, can_view,
                   mod_dashboard, mod_assets, mod_catalogs, mod_budget, mod_expenses, mod_alerts, mod_vault
            FROM itam.users 
            WHERE username = :username
        """),
        {"username": form_data.username}
    ).fetchone()

    if not user:
        raise HTTPException(status_code=400, detail="Usuario o contraseña incorrectos")
    
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Usuario inactivo")

    if not verify_password(form_data.password, user.password_hash):
        raise HTTPException(status_code=400, detail="Usuario o contraseña incorrectos")

    access_token = create_access_token(
        data={"sub": user.username, "role": user.role, "name": user.full_name}
    )
    return {
        "access_token": access_token, 
        "token_type": "bearer", 
        "user": {
            "username": user.username, 
            "role": user.role, 
            "name": user.full_name,
            "can_create": user.can_create,
            "can_edit": user.can_edit,
            "can_delete": user.can_delete,
            "can_view": user.can_view,
            "mod_dashboard": user.mod_dashboard,
            "mod_assets": user.mod_assets,
            "mod_catalogs": user.mod_catalogs,
            "mod_budget": user.mod_budget,
            "mod_expenses": user.mod_expenses,
            "mod_alerts": user.mod_alerts,
            "mod_vault": user.mod_vault if hasattr(user, 'mod_vault') else False
        }
    }

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Credenciales inválidas",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise credentials_exception

    user = db.execute(
        text("SELECT id, username, role, full_name, is_active FROM itam.users WHERE username = :username"),
        {"username": username}
    ).fetchone()
    
    if user is None or not user.is_active:
        raise credentials_exception
    return user
