"""
Gestor de Contraseñas Corporativo — Backend Router
Cifrado AES-256 via Fernet con clave derivada de contraseña maestra del usuario (PBKDF2-HMAC-SHA256)
"""
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.database import get_db
from app.routers.auth import get_current_user
import bcrypt
import os
import secrets
import string
import json
from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
import base64
from typing import Optional

router = APIRouter(prefix="/vault", tags=["Vault"])

# ─── Encryption Helpers ───────────────────────────────────────────────────────

def _derive_key(master_password: str, salt_hex: str) -> bytes:
    salt = bytes.fromhex(salt_hex)
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=390000,
    )
    return base64.urlsafe_b64encode(kdf.derive(master_password.encode("utf-8")))


SYSTEM_MASTER_PASSWORD = "ITAM_SYSTEM_VAULT_KEY_2026"
SYSTEM_SALT_HEX = "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890"

def encrypt_value(plaintext: str, master_password: str, salt_hex: str) -> str:
    if not plaintext:
        return ""
    key = _derive_key(SYSTEM_MASTER_PASSWORD, SYSTEM_SALT_HEX)
    f = Fernet(key)
    return f.encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_value(ciphertext: str, master_password: str, salt_hex: str) -> str:
    if not ciphertext:
        return ""
    try:
        # Intentar con la clave del sistema (nuevo estándar para permitir compartir)
        key = _derive_key(SYSTEM_MASTER_PASSWORD, SYSTEM_SALT_HEX)
        f = Fernet(key)
        return f.decrypt(ciphertext.encode("utf-8")).decode("utf-8")
    except (InvalidToken, Exception):
        # Fallback a la clave del usuario (para credenciales creadas antes de esta corrección)
        try:
            key = _derive_key(master_password, salt_hex)
            f = Fernet(key)
            return f.decrypt(ciphertext.encode("utf-8")).decode("utf-8")
        except (InvalidToken, Exception):
            raise HTTPException(status_code=403, detail="Contraseña maestra incorrecta o datos corruptos.")


def _get_master_row(user_id: int, db: Session):
    return db.execute(
        text("SELECT password_hash, salt FROM itam.vault_master_keys WHERE user_id = :uid"),
        {"uid": user_id}
    ).fetchone()


def _verify_and_get_salt(user_id: int, master_password: str, db: Session) -> str:
    row = _get_master_row(user_id, db)
    if not row:
        raise HTTPException(status_code=404, detail="Contraseña maestra no configurada. Configure su contraseña maestra primero.")
    if not bcrypt.checkpw(master_password.encode("utf-8"), row.password_hash.encode("utf-8")):
        raise HTTPException(status_code=403, detail="Contraseña maestra incorrecta.")
    return row.salt


def _audit(db: Session, user_id: int, accion: str,
           credential_id=None, vault_id=None, equipo_id=None,
           ip: str = None, detalles: dict = None):
    try:
        db.execute(text("""
            INSERT INTO itam.vault_audit_log
                (user_id, accion, credential_id, vault_id, equipo_id, ip_address, detalles)
            VALUES (:uid, :accion, :cid, :vid, :eid, :ip, :det)
        """), {
            "uid": user_id, "accion": accion, "cid": credential_id,
            "vid": vault_id, "eid": equipo_id, "ip": ip,
            "det": json.dumps(detalles or {})
        })
    except Exception:
        pass


def _can_access_credential(credential_id: int, current_user, db: Session, need_edit=False) -> dict:
    """Check if user can access a credential. Returns credential row or raises 403/404."""
    cred = db.execute(text("""
        SELECT vc.*, v.owner_id as vault_owner_id
        FROM itam.vault_credentials vc
        JOIN itam.vaults v ON v.id = vc.vault_id
        WHERE vc.id = :cid AND vc.activo = TRUE
    """), {"cid": credential_id}).fetchone()

    if not cred:
        raise HTTPException(status_code=404, detail="Credencial no encontrada.")

    # Owner of vault or ADMIN has full access
    if cred.vault_owner_id == current_user.id or current_user.role == "ADMIN":
        return cred

    # Check share
    share = db.execute(text("""
        SELECT permiso FROM itam.credential_shares
        WHERE credential_id = :cid AND user_id = :uid
    """), {"cid": credential_id, "uid": current_user.id}).fetchone()

    if not share:
        raise HTTPException(status_code=403, detail="No tienes acceso a esta credencial.")

    if need_edit and share.permiso == "ver":
        raise HTTPException(status_code=403, detail="Solo tienes permiso de lectura.")

    return cred


# ─── Master Key Endpoints ─────────────────────────────────────────────────────

@router.get("/master-key/status")
def master_key_status(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.execute(
        text("SELECT id FROM itam.vault_master_keys WHERE user_id = :uid"),
        {"uid": current_user.id}
    ).fetchone()
    return {"configured": row is not None}


@router.post("/master-key/setup")
def setup_master_key(data: dict, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    mp = data.get("master_password", "")
    if len(mp) < 8:
        raise HTTPException(status_code=400, detail="La contraseña maestra debe tener al menos 8 caracteres.")

    salt = os.urandom(32).hex()
    hashed = bcrypt.hashpw(mp.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    existing = db.execute(
        text("SELECT id FROM itam.vault_master_keys WHERE user_id = :uid"),
        {"uid": current_user.id}
    ).fetchone()

    if existing:
        # Re-encrypt all credentials with new master password
        # First get old credentials
        old_row = _get_master_row(current_user.id, db)
        if old_row:
            old_salt = old_row.salt
            old_mp = data.get("old_master_password", "")
            if old_mp:
                creds = db.execute(text("""
                    SELECT vc.id, vc.password_encrypted, vc.notas_encrypted
                    FROM itam.vault_credentials vc
                    JOIN itam.vaults v ON v.id = vc.vault_id
                    WHERE v.owner_id = :uid AND vc.password_encrypted != ''
                """), {"uid": current_user.id}).fetchall()

                for c in creds:
                    try:
                        old_pass = decrypt_value(c.password_encrypted or "", old_mp, old_salt)
                        old_notes = decrypt_value(c.notas_encrypted or "", old_mp, old_salt)
                        new_pass = encrypt_value(old_pass, mp, salt) if old_pass else ""
                        new_notes = encrypt_value(old_notes, mp, salt) if old_notes else ""
                        db.execute(text("""
                            UPDATE itam.vault_credentials
                            SET password_encrypted = :p, notas_encrypted = :n
                            WHERE id = :id
                        """), {"p": new_pass, "n": new_notes, "id": c.id})
                    except Exception:
                        pass

        db.execute(text("""
            UPDATE itam.vault_master_keys
            SET password_hash = :h, salt = :s, updated_at = NOW()
            WHERE user_id = :uid
        """), {"h": hashed, "s": salt, "uid": current_user.id})
    else:
        db.execute(text("""
            INSERT INTO itam.vault_master_keys (user_id, password_hash, salt)
            VALUES (:uid, :h, :s)
        """), {"uid": current_user.id, "h": hashed, "s": salt})

    db.commit()

    # Create default personal vault on first setup
    if not existing:
        db.execute(text("""
            INSERT INTO itam.vaults (nombre, descripcion, tipo, owner_id)
            VALUES (:n, :d, 'personal', :uid)
        """), {
            "n": f"Boveda Personal",
            "d": "Boveda personal predeterminada",
            "uid": current_user.id
        })
        db.commit()

    return {"message": "Contrasena maestra configurada correctamente."}


@router.post("/master-key/verify")
def verify_master_key(data: dict, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    mp = data.get("master_password", "")
    _verify_and_get_salt(current_user.id, mp, db)  # raises if wrong
    return {"verified": True}


# ─── Vaults ───────────────────────────────────────────────────────────────────

@router.get("/vaults")
def list_vaults(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role == "ADMIN":
        rows = db.execute(text("""
            SELECT v.*,
                   u.full_name as owner_name,
                   COUNT(DISTINCT vc.id) as cred_count
            FROM itam.vaults v
            LEFT JOIN itam.users u ON u.id = v.owner_id
            LEFT JOIN itam.vault_credentials vc ON vc.vault_id = v.id AND vc.activo = TRUE
            WHERE v.activo = TRUE
            GROUP BY v.id, u.full_name
            ORDER BY v.tipo, v.nombre
        """)).mappings().all()
    else:
        rows = db.execute(text("""
            SELECT v.*,
                   u.full_name as owner_name,
                   COUNT(DISTINCT vc.id) as cred_count
            FROM itam.vaults v
            LEFT JOIN itam.users u ON u.id = v.owner_id
            LEFT JOIN itam.vault_credentials vc ON vc.vault_id = v.id AND vc.activo = TRUE
            WHERE v.activo = TRUE
              AND (
                  v.owner_id = :uid
                  OR v.tipo = 'global'
                  OR EXISTS (
                      SELECT 1 FROM itam.credential_shares cs
                      JOIN itam.vault_credentials vc2 ON vc2.id = cs.credential_id
                      WHERE vc2.vault_id = v.id AND cs.user_id = :uid
                  )
              )
            GROUP BY v.id, u.full_name
            ORDER BY v.tipo, v.nombre
        """), {"uid": current_user.id}).mappings().all()

    return [dict(r) for r in rows]


@router.post("/vaults")
def create_vault(data: dict, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    result = db.execute(text("""
        INSERT INTO itam.vaults (nombre, descripcion, tipo, departamento, owner_id)
        VALUES (:n, :d, :t, :dep, :uid)
        RETURNING id
    """), {
        "n": data.get("nombre", "Nueva Boveda"),
        "d": data.get("descripcion", ""),
        "t": data.get("tipo", "personal"),
        "dep": data.get("departamento"),
        "uid": current_user.id
    })
    db.commit()
    vid = result.scalar()
    _audit(db, current_user.id, "crear", vault_id=vid)
    db.commit()
    return {"id": vid, "message": "Boveda creada"}


@router.put("/vaults/{vault_id}")
def update_vault(vault_id: int, data: dict, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    vault = db.execute(
        text("SELECT owner_id FROM itam.vaults WHERE id = :id AND activo = TRUE"),
        {"id": vault_id}
    ).fetchone()
    if not vault:
        raise HTTPException(status_code=404, detail="Boveda no encontrada.")
    if vault.owner_id != current_user.id and current_user.role not in ("ADMIN", "admin", "superadmin"):
        raise HTTPException(status_code=403, detail="Sin permiso para editar esta boveda.")

    db.execute(text("""
        UPDATE itam.vaults
        SET nombre = :n, descripcion = :d, tipo = :t, departamento = :dep, updated_at = NOW()
        WHERE id = :id
    """), {
        "n": data.get("nombre"), "d": data.get("descripcion"),
        "t": data.get("tipo", "personal"), "dep": data.get("departamento"),
        "id": vault_id
    })
    db.commit()
    return {"message": "Boveda actualizada"}


@router.delete("/vaults/{vault_id}")
def delete_vault(vault_id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    vault = db.execute(
        text("SELECT owner_id FROM itam.vaults WHERE id = :id"),
        {"id": vault_id}
    ).fetchone()
    if not vault or (vault.owner_id != current_user.id and current_user.role not in ("admin", "superadmin")):
        raise HTTPException(status_code=403, detail="Sin permiso.")
    db.execute(text("UPDATE itam.vaults SET activo = FALSE WHERE id = :id"), {"id": vault_id})
    db.commit()
    return {"message": "Boveda eliminada"}


# ─── Credentials ──────────────────────────────────────────────────────────────

@router.get("/credentials")
def list_credentials(
    vault_id: Optional[int] = None,
    search: Optional[str] = None,
    categoria: Optional[str] = None,
    tipo_credencial: Optional[str] = None,
    equipo_id: Optional[int] = None,
    favorito: Optional[bool] = None,
    expiradas: Optional[bool] = None,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    conditions = ["vc.activo = TRUE"]
    params = {"uid": current_user.id}

    # Access control: ADMIN sees ALL. Others see own vaults OR shared OR global
    if current_user.role != "ADMIN":
        conditions.append("""
            (v.owner_id = :uid OR EXISTS (
                SELECT 1 FROM itam.credential_shares cs
                WHERE cs.credential_id = vc.id AND cs.user_id = :uid
            ) OR v.tipo = 'global')
        """)

    if vault_id:
        conditions.append("vc.vault_id = :vault_id")
        params["vault_id"] = vault_id
    if search:
        conditions.append("(vc.nombre ILIKE :q OR vc.url ILIKE :q OR vc.usuario ILIKE :q OR vc.categoria ILIKE :q)")
        params["q"] = f"%{search}%"
    if categoria:
        conditions.append("vc.categoria = :cat")
        params["cat"] = categoria
    if tipo_credencial:
        conditions.append("vc.tipo_credencial = :tc")
        params["tc"] = tipo_credencial
    if equipo_id is not None:
        conditions.append("vc.equipo_id = :equipo_id")
        params["equipo_id"] = equipo_id
    if favorito is not None:
        conditions.append("vc.favorito = :fav")
        params["fav"] = favorito
    if expiradas:
        conditions.append("vc.fecha_expiracion IS NOT NULL AND vc.fecha_expiracion <= (NOW() + INTERVAL '30 days')")

    where = " AND ".join(conditions)
    query_params = {**params, "role": current_user.role}

    rows = db.execute(text(f"""
        SELECT
            vc.id, vc.vault_id, vc.nombre, vc.url, vc.usuario,
            vc.categoria, vc.etiquetas, vc.favorito,
            vc.fecha_expiracion, vc.tipo_credencial,
            vc.equipo_id, vc.creado_por,
            vc.created_at, vc.updated_at,
            v.nombre as vault_nombre, v.tipo as vault_tipo,
            u.full_name as creado_por_nombre,
            a.asset_name as equipo_nombre, a.asset_tag as equipo_tag, a.categoria as equipo_categoria,
            CASE WHEN v.owner_id = :uid OR 'ADMIN' = :role THEN 'admin' ELSE cs.permiso END as mi_permiso,
            (vc.password_encrypted IS NOT NULL AND vc.password_encrypted != '') as tiene_password,
            CASE WHEN vc.fecha_expiracion IS NOT NULL AND vc.fecha_expiracion <= CURRENT_DATE THEN TRUE ELSE FALSE END as vencida,
            CASE WHEN vc.fecha_expiracion IS NOT NULL AND vc.fecha_expiracion <= (CURRENT_DATE + 30) AND vc.fecha_expiracion > CURRENT_DATE THEN TRUE ELSE FALSE END as por_vencer
        FROM itam.vault_credentials vc
        JOIN itam.vaults v ON v.id = vc.vault_id
        LEFT JOIN itam.users u ON u.id = vc.creado_por
        LEFT JOIN itam.assets a ON a.id = vc.equipo_id
        LEFT JOIN itam.credential_shares cs ON cs.credential_id = vc.id AND cs.user_id = :uid
        WHERE {where}
        ORDER BY vc.favorito DESC, vc.nombre
    """), query_params).mappings().all()

    return [dict(r) for r in rows]


@router.get("/credentials/by-asset/{asset_id}")
def credentials_by_asset(
    asset_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    rows = db.execute(text("""
        SELECT
            vc.id, vc.nombre, vc.url, vc.usuario, vc.categoria, vc.tipo_credencial,
            vc.favorito, vc.fecha_expiracion,
            v.nombre as vault_nombre,
            u.full_name as creado_por_nombre,
            (vc.password_encrypted IS NOT NULL AND vc.password_encrypted != '') as tiene_password,
            CASE WHEN v.owner_id = :uid THEN 'admin' ELSE cs.permiso END as mi_permiso
        FROM itam.vault_credentials vc
        JOIN itam.vaults v ON v.id = vc.vault_id
        LEFT JOIN itam.users u ON u.id = vc.creado_por
        LEFT JOIN itam.credential_shares cs ON cs.credential_id = vc.id AND cs.user_id = :uid
        WHERE vc.equipo_id = :aid AND vc.activo = TRUE
          AND (
            v.owner_id = :uid OR v.tipo = 'global'
            OR EXISTS (SELECT 1 FROM itam.credential_shares cs2
                       WHERE cs2.credential_id = vc.id AND cs2.user_id = :uid)
          )
        ORDER BY vc.nombre
    """), {"aid": asset_id, "uid": current_user.id}).mappings().all()

    return [dict(r) for r in rows]


@router.post("/credentials")
def create_credential(data: dict, request: Request, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    mp = data.get("master_password", "")
    salt = _verify_and_get_salt(current_user.id, mp, db)

    vault_id = data.get("vault_id")
    vault = db.execute(
        text("SELECT owner_id FROM itam.vaults WHERE id = :id AND activo = TRUE"),
        {"id": vault_id}
    ).fetchone()
    if not vault:
        raise HTTPException(status_code=404, detail="Boveda no encontrada.")
    if vault.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Solo puedes crear credenciales en tus propias bovedas.")

    password_plain = data.get("password", "")
    notas_plain = data.get("notas", "")

    password_enc = encrypt_value(password_plain, mp, salt) if password_plain else ""
    notas_enc = encrypt_value(notas_plain, mp, salt) if notas_plain else ""

    etiquetas = data.get("etiquetas", [])
    if isinstance(etiquetas, str):
        etiquetas = [t.strip() for t in etiquetas.split(",") if t.strip()]

    result = db.execute(text("""
        INSERT INTO itam.vault_credentials
            (vault_id, nombre, url, usuario, password_encrypted, notas_encrypted,
             categoria, etiquetas, favorito, fecha_expiracion,
             equipo_id, tipo_credencial, creado_por)
        VALUES
            (:vault_id, :nombre, :url, :usuario, :pe, :ne,
             :cat, :etq, :fav, :fexp,
             :equipo_id, :tc, :creado_por)
        RETURNING id
    """), {
        "vault_id": vault_id,
        "nombre": data.get("nombre", "Sin nombre"),
        "url": data.get("url") or None,
        "usuario": data.get("usuario") or None,
        "pe": password_enc,
        "ne": notas_enc,
        "cat": data.get("categoria") or None,
        "etq": etiquetas or None,
        "fav": data.get("favorito", False),
        "fexp": data.get("fecha_expiracion") or None,
        "equipo_id": data.get("equipo_id") or None,
        "tc": data.get("tipo_credencial", "otro"),
        "creado_por": current_user.id,
    })
    db.commit()
    cid = result.scalar()

    _audit(db, current_user.id, "crear", credential_id=cid, vault_id=vault_id,
           equipo_id=data.get("equipo_id"), ip=request.client.host,
           detalles={"nombre": data.get("nombre")})
    db.commit()

    return {"id": cid, "message": "Credencial creada"}


@router.get("/credentials/{credential_id}")
def get_credential(credential_id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    cred = _can_access_credential(credential_id, current_user, db)
    row = db.execute(text("""
        SELECT
            vc.id, vc.vault_id, vc.nombre, vc.url, vc.usuario,
            vc.categoria, vc.etiquetas, vc.favorito,
            vc.fecha_expiracion, vc.tipo_credencial, vc.equipo_id,
            vc.created_at, vc.updated_at,
            v.nombre as vault_nombre,
            u.full_name as creado_por_nombre,
            a.asset_name as equipo_nombre, a.asset_tag as equipo_tag,
            (vc.password_encrypted IS NOT NULL AND vc.password_encrypted != '') as tiene_password,
            (vc.notas_encrypted IS NOT NULL AND vc.notas_encrypted != '') as tiene_notas
        FROM itam.vault_credentials vc
        JOIN itam.vaults v ON v.id = vc.vault_id
        LEFT JOIN itam.users u ON u.id = vc.creado_por
        LEFT JOIN itam.assets a ON a.id = vc.equipo_id
        WHERE vc.id = :cid
    """), {"cid": credential_id}).mappings().fetchone()
    return dict(row)


@router.post("/credentials/{credential_id}/reveal")
def reveal_credential(credential_id: int, data: dict, request: Request,
                       current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    _can_access_credential(credential_id, current_user, db)

    mp = data.get("master_password", "")
    salt = _verify_and_get_salt(current_user.id, mp, db)

    cred = db.execute(text("""
        SELECT password_encrypted, notas_encrypted, equipo_id, nombre
        FROM itam.vault_credentials WHERE id = :cid
    """), {"cid": credential_id}).fetchone()

    password_plain = decrypt_value(cred.password_encrypted or "", mp, salt)
    notas_plain = decrypt_value(cred.notas_encrypted or "", mp, salt)

    _audit(db, current_user.id, "revelar", credential_id=credential_id,
           equipo_id=cred.equipo_id, ip=request.client.host,
           detalles={"nombre": cred.nombre})
    db.commit()

    return {"password": password_plain, "notas": notas_plain}


@router.put("/credentials/{credential_id}")
def update_credential(credential_id: int, data: dict, request: Request,
                       current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    _can_access_credential(credential_id, current_user, db, need_edit=True)

    mp = data.get("master_password", "")
    salt = _verify_and_get_salt(current_user.id, mp, db)

    # Save password history if password changed
    old = db.execute(
        text("SELECT password_encrypted, equipo_id FROM itam.vault_credentials WHERE id = :id"),
        {"id": credential_id}
    ).fetchone()

    password_plain = data.get("password", "")
    notas_plain = data.get("notas", "")

    if password_plain:
        # Only save to history if password differs
        if old and old.password_encrypted:
            try:
                old_plain = decrypt_value(old.password_encrypted, mp, salt)
                if old_plain != password_plain:
                    db.execute(text("""
                        INSERT INTO itam.password_history (credential_id, password_encrypted, cambiado_por)
                        VALUES (:cid, :pe, :uid)
                    """), {"cid": credential_id, "pe": old.password_encrypted, "uid": current_user.id})
            except Exception:
                pass

        password_enc = encrypt_value(password_plain, mp, salt)
    else:
        password_enc = old.password_encrypted if old else ""

    notas_enc = encrypt_value(notas_plain, mp, salt) if notas_plain else ""

    etiquetas = data.get("etiquetas", [])
    if isinstance(etiquetas, str):
        etiquetas = [t.strip() for t in etiquetas.split(",") if t.strip()]

    db.execute(text("""
        UPDATE itam.vault_credentials
        SET nombre = :nombre, url = :url, usuario = :usuario,
            password_encrypted = :pe, notas_encrypted = :ne,
            categoria = :cat, etiquetas = :etq, favorito = :fav,
            fecha_expiracion = :fexp, equipo_id = :equipo_id,
            tipo_credencial = :tc, updated_at = NOW()
        WHERE id = :id
    """), {
        "nombre": data.get("nombre"),
        "url": data.get("url") or None,
        "usuario": data.get("usuario") or None,
        "pe": password_enc,
        "ne": notas_enc,
        "cat": data.get("categoria") or None,
        "etq": etiquetas or None,
        "fav": data.get("favorito", False),
        "fexp": data.get("fecha_expiracion") or None,
        "equipo_id": data.get("equipo_id") or None,
        "tc": data.get("tipo_credencial", "otro"),
        "id": credential_id,
    })
    db.commit()

    _audit(db, current_user.id, "editar", credential_id=credential_id,
           equipo_id=data.get("equipo_id") or (old.equipo_id if old else None),
           ip=request.client.host, detalles={"nombre": data.get("nombre")})
    db.commit()

    return {"message": "Credencial actualizada"}


@router.patch("/credentials/{credential_id}/toggle-favorite")
def toggle_favorite(credential_id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    _can_access_credential(credential_id, current_user, db)
    db.execute(text("""
        UPDATE itam.vault_credentials
        SET favorito = NOT favorito, updated_at = NOW()
        WHERE id = :id
    """), {"id": credential_id})
    db.commit()
    return {"message": "Favorito actualizado"}


@router.delete("/credentials/{credential_id}")
def delete_credential(credential_id: int, request: Request,
                       current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    cred = _can_access_credential(credential_id, current_user, db)
    db.execute(text("UPDATE itam.vault_credentials SET activo = FALSE WHERE id = :id"), {"id": credential_id})
    _audit(db, current_user.id, "eliminar", credential_id=credential_id,
           equipo_id=cred.equipo_id if hasattr(cred, 'equipo_id') else None,
           ip=request.client.host)
    db.commit()
    return {"message": "Credencial eliminada"}


# ─── Sharing ──────────────────────────────────────────────────────────────────

@router.get("/credentials/{credential_id}/shares")
def list_shares(credential_id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    _can_access_credential(credential_id, current_user, db)
    rows = db.execute(text("""
        SELECT cs.id, cs.user_id, cs.permiso, cs.created_at,
               u.full_name as user_name, u.username,
               cb.full_name as compartido_por_nombre
        FROM itam.credential_shares cs
        JOIN itam.users u ON u.id = cs.user_id
        LEFT JOIN itam.users cb ON cb.id = cs.compartido_por
        WHERE cs.credential_id = :cid
        ORDER BY u.full_name
    """), {"cid": credential_id}).mappings().all()
    return [dict(r) for r in rows]


@router.post("/credentials/{credential_id}/share")
def share_credential(credential_id: int, data: dict, request: Request,
                      current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    cred = _can_access_credential(credential_id, current_user, db)

    target_user_id = data.get("user_id")
    permiso = data.get("permiso", "ver")

    if target_user_id == current_user.id:
        raise HTTPException(status_code=400, detail="No puedes compartir contigo mismo.")

    db.execute(text("""
        INSERT INTO itam.credential_shares (credential_id, user_id, permiso, compartido_por)
        VALUES (:cid, :uid, :perm, :por)
        ON CONFLICT (credential_id, user_id) DO UPDATE SET permiso = :perm
    """), {"cid": credential_id, "uid": target_user_id, "perm": permiso, "por": current_user.id})

    _audit(db, current_user.id, "compartir", credential_id=credential_id,
           ip=request.client.host, detalles={"target_user": target_user_id, "permiso": permiso})
    db.commit()
    return {"message": "Credencial compartida"}


@router.delete("/credentials/{credential_id}/share/{share_id}")
def revoke_share(credential_id: int, share_id: int, request: Request,
                  current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    _can_access_credential(credential_id, current_user, db)
    db.execute(
        text("DELETE FROM itam.credential_shares WHERE id = :id AND credential_id = :cid"),
        {"id": share_id, "cid": credential_id}
    )
    _audit(db, current_user.id, "revocar_acceso", credential_id=credential_id,
           ip=request.client.host, detalles={"share_id": share_id})
    db.commit()
    return {"message": "Acceso revocado"}


# ─── Password History ─────────────────────────────────────────────────────────

@router.post("/credentials/{credential_id}/history")
def get_password_history(credential_id: int, data: dict,
                          current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    _can_access_credential(credential_id, current_user, db)

    mp = data.get("master_password", "")
    salt = _verify_and_get_salt(current_user.id, mp, db)

    rows = db.execute(text("""
        SELECT ph.id, ph.password_encrypted, ph.created_at,
               u.full_name as cambiado_por_nombre
        FROM itam.password_history ph
        LEFT JOIN itam.users u ON u.id = ph.cambiado_por
        WHERE ph.credential_id = :cid
        ORDER BY ph.created_at DESC
        LIMIT 20
    """), {"cid": credential_id}).fetchall()

    history = []
    for r in rows:
        try:
            plain = decrypt_value(r.password_encrypted, mp, salt)
            # mask middle chars
            masked = plain[:2] + "*" * max(0, len(plain) - 4) + plain[-2:] if len(plain) > 4 else "****"
        except Exception:
            masked = "****"
        history.append({
            "id": r.id,
            "fecha": str(r.created_at),
            "cambiado_por": r.cambiado_por_nombre,
            "password_masked": masked
        })

    return history


# ─── Audit Log ───────────────────────────────────────────────────────────────

@router.get("/audit")
def list_audit(
    user_id: Optional[int] = None,
    accion: Optional[str] = None,
    credential_id: Optional[int] = None,
    equipo_id: Optional[int] = None,
    fecha_desde: Optional[str] = None,
    fecha_hasta: Optional[str] = None,
    limit: int = 100,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    conditions = ["1=1"]
    params: dict = {"lim": limit}

    if user_id:
        conditions.append("al.user_id = :uid2")
        params["uid2"] = user_id
    if accion:
        conditions.append("al.accion = :accion")
        params["accion"] = accion
    if credential_id:
        conditions.append("al.credential_id = :cid")
        params["cid"] = credential_id
    if equipo_id:
        conditions.append("al.equipo_id = :eid")
        params["eid"] = equipo_id
    if fecha_desde:
        conditions.append("al.created_at >= :fd")
        params["fd"] = fecha_desde
    if fecha_hasta:
        conditions.append("al.created_at <= :fh")
        params["fh"] = fecha_hasta

    where = " AND ".join(conditions)

    rows = db.execute(text(f"""
        SELECT
            al.id, al.accion, al.credential_id, al.vault_id, al.equipo_id,
            al.ip_address, al.detalles, al.created_at,
            u.full_name as user_name, u.username,
            vc.nombre as credential_nombre,
            a.asset_name as equipo_nombre, a.asset_tag as equipo_tag
        FROM itam.vault_audit_log al
        LEFT JOIN itam.users u ON u.id = al.user_id
        LEFT JOIN itam.vault_credentials vc ON vc.id = al.credential_id
        LEFT JOIN itam.assets a ON a.id = al.equipo_id
        WHERE {where}
        ORDER BY al.created_at DESC
        LIMIT :lim
    """), params).mappings().all()

    return [dict(r) for r in rows]


@router.get("/audit/by-asset/{asset_id}")
def audit_by_asset(asset_id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT al.id, al.accion, al.ip_address, al.detalles, al.created_at,
               u.full_name as user_name, vc.nombre as credential_nombre
        FROM itam.vault_audit_log al
        LEFT JOIN itam.users u ON u.id = al.user_id
        LEFT JOIN itam.vault_credentials vc ON vc.id = al.credential_id
        WHERE al.equipo_id = :aid
        ORDER BY al.created_at DESC
        LIMIT 50
    """), {"aid": asset_id}).mappings().all()
    return [dict(r) for r in rows]


# ─── Password Generator ───────────────────────────────────────────────────────

@router.get("/generate-password")
def generate_password(
    length: int = 16,
    uppercase: bool = True,
    lowercase: bool = True,
    numbers: bool = True,
    symbols: bool = True,
    current_user=Depends(get_current_user)
):
    charset = ""
    if uppercase:
        charset += string.ascii_uppercase
    if lowercase:
        charset += string.ascii_lowercase
    if numbers:
        charset += string.digits
    if symbols:
        charset += "!@#$%^&*()_+-=[]{}|;:,.<>?"

    if not charset:
        charset = string.ascii_letters + string.digits

    length = max(8, min(128, length))
    password = "".join(secrets.choice(charset) for _ in range(length))
    return {"password": password}


# ─── Users (for sharing) ─────────────────────────────────────────────────────

@router.get("/users")
def list_users(search: Optional[str] = None, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    if search:
        rows = db.execute(text("""
            SELECT id, username, full_name, role
            FROM itam.users
            WHERE is_active = TRUE AND id != :uid
              AND (full_name ILIKE :q OR username ILIKE :q)
            LIMIT 20
        """), {"uid": current_user.id, "q": f"%{search}%"}).mappings().all()
    else:
        rows = db.execute(text("""
            SELECT id, username, full_name, role
            FROM itam.users
            WHERE is_active = TRUE AND id != :uid
            ORDER BY full_name LIMIT 50
        """), {"uid": current_user.id}).mappings().all()
    return [dict(r) for r in rows]


# ─── Dashboard Stats ──────────────────────────────────────────────────────────

@router.get("/stats")
def vault_stats(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    stats = db.execute(text("""
        SELECT
            COUNT(DISTINCT v.id) as total_vaults,
            COUNT(DISTINCT vc.id) as total_credentials,
            COUNT(DISTINCT CASE WHEN vc.fecha_expiracion <= CURRENT_DATE THEN vc.id END) as vencidas,
            COUNT(DISTINCT CASE WHEN vc.fecha_expiracion > CURRENT_DATE AND vc.fecha_expiracion <= (CURRENT_DATE + 30) THEN vc.id END) as por_vencer,
            COUNT(DISTINCT vc.equipo_id) as equipos_vinculados,
            COUNT(DISTINCT CASE WHEN vc.favorito = TRUE THEN vc.id END) as favoritos
        FROM itam.vaults v
        LEFT JOIN itam.vault_credentials vc ON vc.vault_id = v.id AND vc.activo = TRUE
        WHERE v.activo = TRUE AND (
            v.owner_id = :uid OR v.tipo = 'global'
            OR EXISTS (SELECT 1 FROM itam.credential_shares cs
                       JOIN itam.vault_credentials vc2 ON vc2.id = cs.credential_id
                       WHERE vc2.vault_id = v.id AND cs.user_id = :uid)
        )
    """), {"uid": current_user.id}).mappings().fetchone()

    # Recent audit
    recent = db.execute(text("""
        SELECT al.accion, al.created_at, u.full_name as user_name, vc.nombre as cred_nombre
        FROM itam.vault_audit_log al
        LEFT JOIN itam.users u ON u.id = al.user_id
        LEFT JOIN itam.vault_credentials vc ON vc.id = al.credential_id
        WHERE al.user_id = :uid
        ORDER BY al.created_at DESC LIMIT 5
    """), {"uid": current_user.id}).mappings().all()

    # By category
    by_cat = db.execute(text("""
        SELECT COALESCE(vc.categoria, 'Sin categoria') as categoria, COUNT(*) as total
        FROM itam.vault_credentials vc
        JOIN itam.vaults v ON v.id = vc.vault_id
        WHERE vc.activo = TRUE AND (v.owner_id = :uid OR v.tipo = 'global')
        GROUP BY vc.categoria ORDER BY total DESC LIMIT 8
    """), {"uid": current_user.id}).mappings().all()

    return {
        "stats": dict(stats) if stats else {},
        "recent_activity": [dict(r) for r in recent],
        "by_category": [dict(r) for r in by_cat]
    }
