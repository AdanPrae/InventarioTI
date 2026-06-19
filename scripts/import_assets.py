import os
import re
from decimal import Decimal, InvalidOperation
from datetime import datetime
from typing import Optional, Dict, Tuple

import pandas as pd
# Importante: usamos text para las consultas SQL
from sqlalchemy import create_engine, text


# =========================================================
# CONFIGURACION
# =========================================================

DB_HOST = "localhost"
DB_PORT = "5432"
DB_NAME = "postgres"
DB_USER = "postgres"
DB_PASSWORD = "Pr0y3ct0r0bt1"

EXCEL_FILE = r"D:\SistemasNuevos\InventarioTI\data\INV TIM .xlsx"

SHEET_CATEGORY_MAP = {
    "EQUIPOS": "Desktop",
    "TABLETS": "Tablet",
    "CCTV": "CCTV",
    "RED": "Switch",
    "PANTALLAS Y CAÑONES": "Pantalla",
    "IMPRESORAS": "Impresora",
    "UPS Y REGULADORES": "UPS",
    "BAJAS": "Desktop",
}

COLUMN_ALIASES = {
    "serial_number": [
        "serie", "serial", "no serie", "número de serie", "numero de serie",
        "serial number", "n/serie", "s/n"
    ],
    "asset_name": [
        "nombre", "equipo", "nombre equipo", "descripcion", "descripción",
        "articulo", "activo"
    ],
    "brand": [
        "marca", "fabricante", "vendor"
    ],
    "model_name": [
        "modelo", "model", "modelo equipo"
    ],
    "location": [
        "ubicacion", "ubicación", "site", "sede", "sucursal", "localidad", "area", "área"
    ],
    "purchase_date": [
        "fecha compra", "fecha de compra", "adquisicion", "adquisición",
        "fecha adquisicion", "fecha adquisición", "año", "anio"
    ],
    "purchase_cost": [
        "costo", "coste", "precio", "importe", "monto", "valor"
    ],
    "status": [
        "estatus", "estado", "status"
    ],
    "provider": [
        "proveedor", "supplier"
    ],
    "invoice_link": [
        "factura", "link factura", "liga factura", "archivo factura", "documento"
    ],
    "asset_tag": [
        "tag", "asset tag", "inventario", "codigo", "código", "id activo"
    ],
    "category_hint": [
        "tipo", "categoria", "categoría", "tipo de equipo"
    ],
}


# =========================================================
# CONEXION
# =========================================================

def get_engine():
    conn_str = (
        f"postgresql+psycopg2://{DB_USER}:{DB_PASSWORD}"
        f"@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    )
    return create_engine(conn_str, future=True)


# =========================================================
# UTILIDADES
# =========================================================

def normalize_col_name(value: str) -> str:
    if value is None:
        return ""
    value = str(value).strip().lower()
    value = value.replace("\n", " ").replace("\r", " ")
    value = re.sub(r"\s+", " ", value)
    return value


def normalize_text(value) -> Optional[str]:
    if pd.isna(value) or value is None:
        return None
    value = str(value).strip()
    if not value or value.lower() in {"nan", "none", "null", "n/a", "na", "-"}:
        return None
    return value


def normalize_cost(value) -> Optional[Decimal]:
    if pd.isna(value):
        return None

    if isinstance(value, (int, float)):
        try:
            return Decimal(str(round(float(value), 2)))
        except Exception:
            return None

    text_value = str(value).strip()
    if not text_value:
        return None

    text_value = text_value.replace("$", "")
    text_value = text_value.replace(",", "")
    text_value = text_value.replace("MXN", "")
    text_value = text_value.replace("mxn", "")
    text_value = text_value.strip()

    try:
        return Decimal(text_value)
    except InvalidOperation:
        return None


def normalize_date(value) -> Optional[datetime.date]:
    if pd.isna(value):
        return None

    if isinstance(value, pd.Timestamp):
        return value.date()

    if isinstance(value, datetime):
        return value.date()

    text_value = str(value).strip()
    if not text_value:
        return None

    if re.fullmatch(r"\d{4}", text_value):
        return datetime(int(text_value), 1, 1).date()

    parsed = pd.to_datetime(text_value, errors="coerce", dayfirst=True)
    if pd.isna(parsed):
        return None
    return parsed.date()

# CAMBIO 1: Función clean_null
def clean_null(value):
    if pd.isna(value):
        return None
    return value


def detect_column(df: pd.DataFrame, logical_name: str) -> Optional[str]:
    aliases = COLUMN_ALIASES.get(logical_name, [])
    normalized_cols = {normalize_col_name(col): col for col in df.columns}

    for alias in aliases:
        alias_norm = normalize_col_name(alias)
        if alias_norm in normalized_cols:
            return normalized_cols[alias_norm]

    for norm_col, original_col in normalized_cols.items():
        for alias in aliases:
            alias_norm = normalize_col_name(alias)
            if alias_norm in norm_col:
                return original_col

    return None


def guess_category(sheet_name: str, row: dict) -> str:
    status_hint = normalize_text(row.get("category_hint"))
    asset_name = normalize_text(row.get("asset_name"))
    model_name = normalize_text(row.get("model_name"))

    combined = " ".join(
        [x for x in [status_hint, asset_name, model_name, sheet_name] if x]
    ).lower()

    if "tablet" in combined: return "Tablet"
    if "laptop" in combined or "notebook" in combined: return "Laptop"
    if "desktop" in combined or "cpu" in combined or "all in one" in combined: return "Desktop"
    if "servidor" in combined or "server" in combined: return "Servidor"
    if "switch" in combined: return "Switch"
    if "router" in combined: return "Router"
    if "access point" in combined or "ap " in combined or "wifi" in combined: return "Access Point"
    if "firewall" in combined: return "Firewall"
    if "cctv" in combined or "camara" in combined or "cámara" in combined: return "CCTV"
    if "impresora" in combined or "printer" in combined: return "Impresora"
    if "ups" in combined: return "UPS"
    if "regulador" in combined: return "Regulador"
    if "proyector" in combined or "cañon" in combined or "cañón" in combined: return "Proyector"
    if "pantalla" in combined or "monitor" in combined: return "Pantalla"

    return SHEET_CATEGORY_MAP.get(sheet_name.upper(), "Desktop")


# =========================================================
# UPSERTS CATALOGO
# =========================================================

def get_or_create_category(conn, category_name: str) -> int:
    sql = text("""
        INSERT INTO itam.categories (name)
        VALUES (:name)
        ON CONFLICT (name) DO NOTHING
    """)
    conn.execute(sql, {"name": category_name})

    query = text("SELECT id FROM itam.categories WHERE name = :name")
    return conn.execute(query, {"name": category_name}).scalar_one()


def get_or_create_location(conn, location_name: Optional[str]) -> Optional[int]:
    if not location_name:
        return None

    sql = text("""
        INSERT INTO itam.locations (name)
        VALUES (:name)
        ON CONFLICT (name) DO NOTHING
    """)
    conn.execute(sql, {"name": location_name})

    query = text("SELECT id FROM itam.locations WHERE name = :name")
    return conn.execute(query, {"name": location_name}).scalar_one()


def get_or_create_model(conn, brand: Optional[str], model_name: Optional[str], description: Optional[str] = None) -> int:
    model_name = model_name or "MODELO_NO_ESPECIFICADO"

    sql = text("""
        INSERT INTO itam.asset_models (brand, model_name, description)
        VALUES (:brand, :model_name, :description)
        ON CONFLICT (brand, model_name) DO NOTHING
    """)
    conn.execute(sql, {
        "brand": brand,
        "model_name": model_name,
        "description": description
    })

    query = text("""
        SELECT id
        FROM itam.asset_models
        WHERE COALESCE(brand, '') = COALESCE(:brand, '')
          AND model_name = :model_name
    """)
    return conn.execute(query, {
        "brand": brand,
        "model_name": model_name
    }).scalar_one()


# =========================================================
# ACTIVOS
# =========================================================

def asset_exists(conn, serial_number: Optional[str], asset_tag: Optional[str]) -> bool:
    if serial_number:
        q = text("SELECT 1 FROM itam.assets WHERE serial_number = :serial_number LIMIT 1")
        if conn.execute(q, {"serial_number": serial_number}).first():
            return True

    if asset_tag:
        q = text("SELECT 1 FROM itam.assets WHERE asset_tag = :asset_tag LIMIT 1")
        if conn.execute(q, {"asset_tag": asset_tag}).first():
            return True

    return False


def insert_asset(conn, payload: dict) -> int:
    sql = text("""
        INSERT INTO itam.assets (
            asset_tag,
            serial_number,
            model_id,
            category_id,
            location_id,
            purchase_date,
            purchase_cost,
            status,
            notes
        )
        VALUES (
            :asset_tag,
            :serial_number,
            :model_id,
            :category_id,
            :location_id,
            :purchase_date,
            :purchase_cost,
            :status,
            :notes
        )
        RETURNING id
    """)
    return conn.execute(sql, payload).scalar_one()


def insert_warranty_if_needed(conn, asset_id: int, purchase_date, invoice_link, provider):
    if not invoice_link:
        return

    end_date = None
    if purchase_date:
        try:
            end_date = datetime(purchase_date.year + 1, purchase_date.month, purchase_date.day).date()
        except ValueError:
            end_date = datetime(purchase_date.year + 1, 3, 1).date()
    else:
        return

    sql = text("""
        INSERT INTO itam.warranties (
            asset_id,
            start_date,
            end_date,
            invoice_link,
            provider,
            warranty_type,
            notes
        )
        VALUES (
            :asset_id,
            :start_date,
            :end_date,
            :invoice_link,
            :provider,
            :warranty_type,
            :notes
        )
    """)
    conn.execute(sql, {
        "asset_id": asset_id,
        "start_date": purchase_date,
        "end_date": end_date,
        "invoice_link": invoice_link,
        "provider": provider,
        "warranty_type": "ESTANDAR_IMPORTADA",
        "notes": "Garantía generada automáticamente durante importación inicial"
    })


# =========================================================
# LECTURA DE HOJA
# =========================================================

def standardize_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df.columns = [str(col).strip() for col in df.columns]

    mapping = {}
    for logical_name in COLUMN_ALIASES.keys():
        detected = detect_column(df, logical_name)
        if detected:
            mapping[logical_name] = detected

    result_rows = []
    for _, row in df.iterrows():
        result_rows.append({
            "serial_number": row.get(mapping.get("serial_number")) if mapping.get("serial_number") else None,
            "asset_name": row.get(mapping.get("asset_name")) if mapping.get("asset_name") else None,
            "brand": row.get(mapping.get("brand")) if mapping.get("brand") else None,
            "model_name": row.get(mapping.get("model_name")) if mapping.get("model_name") else None,
            "location": row.get(mapping.get("location")) if mapping.get("location") else None,
            "purchase_date": normalize_date(row.get(mapping.get("purchase_date"))) if mapping.get("purchase_date") else None,
            "purchase_cost": normalize_cost(row.get(mapping.get("purchase_cost"))) if mapping.get("purchase_cost") else None,
            "status": row.get(mapping.get("status")) if mapping.get("status") else None,
            "provider": row.get(mapping.get("provider")) if mapping.get("provider") else None,
            "invoice_link": row.get(mapping.get("invoice_link")) if mapping.get("invoice_link") else None,
            "asset_tag": row.get(mapping.get("asset_tag")) if mapping.get("asset_tag") else None,
            "category_hint": row.get(mapping.get("category_hint")) if mapping.get("category_hint") else None,
        })

    clean_df = pd.DataFrame(result_rows)

    clean_df = clean_df[
        clean_df[["serial_number", "asset_name", "brand", "model_name", "asset_tag"]]
        .notna()
        .any(axis=1)
    ].copy()

    return clean_df


# =========================================================
# IMPORTACION PRINCIPAL (CAMBIO 4: VERSIÓN ROBUSTA)
# =========================================================

def import_excel(engine):
    xls = pd.ExcelFile(EXCEL_FILE, engine="openpyxl")
    print(f"Hojas detectadas: {xls.sheet_names}")

    summary = {
        "processed": 0,
        "inserted": 0,
        "duplicates": 0,
        "errors": 0,
    }

    # Usamos .connect() para manejar transacciones manuales por fila
    with engine.connect() as conn:
        for sheet_name in xls.sheet_names:
            print(f"\nProcesando hoja: {sheet_name}")
            try:
                df_raw = pd.read_excel(xls, sheet_name=sheet_name)
                df = standardize_dataframe(df_raw)
            except Exception as e:
                print(f"  ERROR Crítico leyendo hoja {sheet_name}: {e}")
                continue

            if df.empty:
                print(f"  - Hoja vacía o sin columnas útiles: {sheet_name}")
                continue

            for _, row in df.iterrows():
                summary["processed"] += 1
                
                # Iniciamos transacción para esta fila específica
                trans = conn.begin()

                try:
                    row_dict = row.to_dict()

                    # CAMBIO 2: Limpieza de nulos en lectura de valores
                    serial_number = normalize_text(clean_null(row_dict.get("serial_number")))
                    asset_tag = normalize_text(clean_null(row_dict.get("asset_tag")))
                    brand = normalize_text(clean_null(row_dict.get("brand")))
                    model_name = normalize_text(clean_null(row_dict.get("model_name")))
                    location_name = normalize_text(clean_null(row_dict.get("location")))
                    purchase_date = clean_null(row_dict.get("purchase_date"))
                    purchase_cost = clean_null(row_dict.get("purchase_cost"))
                    provider = normalize_text(clean_null(row_dict.get("provider")))
                    invoice_link = normalize_text(clean_null(row_dict.get("invoice_link")))
                    asset_name = normalize_text(clean_null(row_dict.get("asset_name")))

                    category_name = guess_category(sheet_name, row_dict)

                    # CAMBIO 3: Protección de status
                    status_value = normalize_text(clean_null(row_dict.get("status"))) or "ACTIVO"
                    if sheet_name.upper() == "BAJAS":
                        status_value = "BAJA"

                    # Verificar duplicados antes de insertar
                    if asset_exists(conn, serial_number, asset_tag):
                        summary["duplicates"] += 1
                        trans.commit() # Cerramos transacción limpia
                        continue

                    # Obtención de IDs de catálogos
                    category_id = get_or_create_category(conn, category_name)
                    location_id = get_or_create_location(conn, location_name)
                    model_id = get_or_create_model(conn, brand, model_name, asset_name)

                    notes_parts = []
                    if asset_name:
                        notes_parts.append(f"Nombre origen: {asset_name}")
                    if provider:
                        notes_parts.append(f"Proveedor: {provider}")
                    if sheet_name:
                        notes_parts.append(f"Hoja origen: {sheet_name}")

                    # Inserción del activo
                    asset_id = insert_asset(conn, {
                        "asset_tag": asset_tag,
                        "serial_number": serial_number,
                        "model_id": model_id,
                        "category_id": category_id,
                        "location_id": location_id,
                        "purchase_date": purchase_date,
                        "purchase_cost": purchase_cost,
                        "status": status_value,
                        "notes": " | ".join(notes_parts) if notes_parts else None
                    })

                    # Inserción de garantía
                    insert_warranty_if_needed(
                        conn=conn,
                        asset_id=asset_id,
                        purchase_date=purchase_date,
                        invoice_link=invoice_link,
                        provider=provider
                    )

                    trans.commit() # Todo bien, guardamos cambios de esta fila
                    summary["inserted"] += 1

                except Exception as e:
                    trans.rollback() # Error, deshacemos solo esta fila
                    summary["errors"] += 1
                    print(f"  ERROR en hoja {sheet_name} (Fila {summary['processed']}): {e}")

    return summary


def main():
    if not os.path.exists(EXCEL_FILE):
        raise FileNotFoundError(f"No se encontró el archivo: {EXCEL_FILE}")

    engine = get_engine()
    summary = import_excel(engine)

    print("\n========== RESUMEN ==========")
    print(f"Registros procesados : {summary['processed']}")
    print(f"Insertados           : {summary['inserted']}")
    print(f"Duplicados omitidos  : {summary['duplicates']}")
    print(f"Errores              : {summary['errors']}")
    print("=============================")


if __name__ == "__main__":
    main()