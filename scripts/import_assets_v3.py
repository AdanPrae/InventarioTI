import json
import os
import re
from decimal import Decimal, InvalidOperation
from datetime import datetime
from typing import Optional

import pandas as pd
from sqlalchemy import create_engine, text

# =========================================================
# CONFIGURACION
# =========================================================

DB_HOST = "localhost"
DB_PORT = "5432"
DB_NAME = "postgres"
DB_USER = "postgres"
DB_PASSWORD = "Pr0y3ct0r0bt1"

EXCEL_FILE = r"D:\SistemasNuevos\InventarioTI\data\INV TIM (1).xlsx"
SOURCE_FILE_NAME = "INV TIM (1).xlsx"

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

# Alias de columnas comunes
COLUMN_ALIASES = {
    "serial_number": [
        "serie", "serial", "no serie", "numero de serie", "número de serie", "serial number", "s/n"
    ],
    "asset_name": [
        "nombre", "nombre equipo", "equipo", "descripcion", "descripción", "activo", "articulo"
    ],
    "brand": [
        "marca", "fabricante", "vendor"
    ],
    "model_name": [
        "modelo", "model", "modelo equipo"
    ],
    "location": [
        "ubicacion", "ubicación", "site", "sede", "localidad", "oficina", "cdc", "área", "area"
    ],
    "purchase_date": [
        "fecha compra", "fecha de compra", "fecha adquisicion", "fecha adquisición", "adquisicion", "adquisición", "año", "anio"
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
    "asset_tag": [
        "tag", "asset tag", "inventario", "codigo", "código", "id activo"
    ],
    "assigned_user": [
        "usuario", "usuario asignado", "asignado a", "responsable", "colaborador", "nombre usuario"
    ],
    "assigned_position": [
        "puesto", "cargo", "posición", "posicion"
    ],
    "department": [
        "departamento", "area", "área", "gerencia"
    ],
    "hostname": [
        "hostname", "nombre pc", "nombre equipo red", "teamviewer name"
    ],
    "os_name": [
        "sistema operativo", "os", "windows", "operating system"
    ],
    "ram_text": [
        "ram", "memoria ram", "memoria"
    ],
    "cpu_text": [
        "procesador", "cpu"
    ],
    "storage_1_text": [
        "disco 1", "almacenamiento 1", "storage 1", "ssd", "hdd"
    ],
    "storage_2_text": [
        "disco 2", "almacenamiento 2", "storage 2"
    ],
    "ip_assigned_raw": [
        "ip", "ip asignada", "direccion ip"
    ],
    "mac_lan_raw": [
        "mac lan", "mac ethernet", "mac"
    ],
    "mac_wifi_raw": [
        "mac wifi", "mac wlan"
    ],
    "license_os": [
        "licencia windows", "licencia os", "windows key"
    ],
    "license_office": [
        "licencia office", "office key"
    ],
    "antivirus": [
        "antivirus"
    ],
    "anydesk_id": [
        "anydesk", "anydesk id"
    ],
    "anydesk_password": [
        "anydesk password", "password anydesk", "clave anydesk"
    ],
    "user_type": [
        "tipo usuario"
    ],
    "device_form_factor": [
        "tipo equipo", "form factor", "factor de forma"
    ],
    "acquisition_type": [
        "tipo adquisicion", "tipo adquisición", "compra/renta", "propiedad"
    ],
    "lease_details": [
        "renta", "arrendamiento", "lease", "lease details"
    ],
    "office_cdc_raw": [
        "oficina/cdc", "oficina cdc", "oficina", "cdc", "localidad"
    ],
    "channel_or_port": [
        "canal", "puerto", "channel", "port"
    ],
    "connected_equipment": [
        "equipo conectado", "connected equipment"
    ],
    "program": [
        "programa", "software", "suite"
    ],
    "comments_raw": [
        "comentarios", "observaciones", "notas", "comments"
    ],
    "cost_link": [
        "link factura", "liga factura", "factura", "costo link", "evidencia"
    ],
}


# =========================================================
# CONEXION
# =========================================================

def get_engine():
    conn_str = f"postgresql+psycopg2://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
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
    if pd.isna(value):
        return None
    value = str(value).strip()
    if not value:
        return None
    if value.lower() in {"nan", "none", "null", "n/a", "na", "-", "--"}:
        return None
    return value


def normalize_cost(value):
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

    text_value = (
        text_value.replace("$", "")
        .replace(",", "")
        .replace("MXN", "")
        .replace("mxn", "")
        .strip()
    )

    try:
        return Decimal(text_value)
    except InvalidOperation:
        return None


def normalize_date(value):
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


def clean_null(value):
    if pd.isna(value):
        return None
    return value


def normalize_status(status_value: Optional[str], sheet_name: str) -> str:
    if sheet_name.upper() == "BAJAS":
        return "BAJA"

    value = normalize_text(status_value)
    if not value:
        return "ACTIVO"

    value_up = value.upper()
    mapping = {
        "ACTIVA": "ACTIVO",
        "FUNCIONANDO": "ACTIVO",
        "FUNCIONANDOX": "ACTIVO",
        "DAÑADA": "DANADO",
        "DAÑADO": "DANADO",
        "DAÐADA": "DANADO",
        "DAÐADO": "DANADO",
        "PERDIDA": "PERDIDO",
        "VENDIDA": "VENDIDO",
    }
    return mapping.get(value_up, value_up)


def detect_column(df: pd.DataFrame, logical_name: str):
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
    values = [
        normalize_text(row.get("device_form_factor")),
        normalize_text(row.get("asset_name")),
        normalize_text(row.get("model_name")),
        normalize_text(row.get("program")),
        sheet_name,
    ]
    combined = " ".join([v for v in values if v]).lower()

    if "tablet" in combined:
        return "Tablet"
    if "laptop" in combined or "notebook" in combined:
        return "Laptop"
    if "desktop" in combined or "cpu" in combined or "all in one" in combined:
        return "Desktop"
    if "servidor" in combined or "server" in combined:
        return "Servidor"
    if "switch" in combined:
        return "Switch"
    if "router" in combined:
        return "Router"
    if "access point" in combined or "ap " in combined or "wifi" in combined:
        return "Access Point"
    if "firewall" in combined:
        return "Firewall"
    if "cctv" in combined or "camara" in combined or "cámara" in combined:
        return "CCTV"
    if "impresora" in combined or "printer" in combined:
        return "Impresora"
    if "ups" in combined:
        return "UPS"
    if "regulador" in combined:
        return "Regulador"
    if "proyector" in combined or "cañon" in combined or "cañón" in combined:
        return "Proyector"
    if "pantalla" in combined or "monitor" in combined:
        return "Pantalla"

    return SHEET_CATEGORY_MAP.get(sheet_name.upper(), "Desktop")


def classify_scope(raw_value: Optional[str]):
    value = normalize_text(raw_value)
    if not value:
        return None, None

    v = value.upper()
    if "CDC" in v:
        return "CDC", value
    if "OFICINA" in v:
        return "OFICINA", value
    return "LOCALIDAD", value


def normalize_ownership(acquisition_type: Optional[str], lease_details: Optional[str]):
    acq = (normalize_text(acquisition_type) or "").upper()
    lease = normalize_text(lease_details)

    if "RENTA" in acq or "ARREND" in acq:
        return "RENTADO", True
    if lease:
        return "RENTADO", True
    return "COMPRADO", False


# =========================================================
# CATALOGOS
# =========================================================

def get_or_create_category(conn, category_name: str) -> int:
    conn.execute(text("""
        INSERT INTO itam.categories (name)
        VALUES (:name)
        ON CONFLICT (name) DO NOTHING
    """), {"name": category_name})

    return conn.execute(
        text("SELECT id FROM itam.categories WHERE name = :name"),
        {"name": category_name}
    ).scalar_one()


def get_or_create_location(conn, location_name: Optional[str]):
    if not location_name:
        return None

    conn.execute(text("""
        INSERT INTO itam.locations (name)
        VALUES (:name)
        ON CONFLICT (name) DO NOTHING
    """), {"name": location_name})

    return conn.execute(
        text("SELECT id FROM itam.locations WHERE name = :name"),
        {"name": location_name}
    ).scalar_one()


def get_or_create_department(conn, department_name: Optional[str]):
    if not department_name:
        return None

    conn.execute(text("""
        INSERT INTO itam.departments (name)
        VALUES (:name)
        ON CONFLICT (name) DO NOTHING
    """), {"name": department_name})

    return conn.execute(
        text("SELECT id FROM itam.departments WHERE name = :name"),
        {"name": department_name}
    ).scalar_one()


def get_or_create_vendor(conn, vendor_name: Optional[str]):
    if not vendor_name:
        return None

    conn.execute(text("""
        INSERT INTO itam.vendors (name)
        VALUES (:name)
        ON CONFLICT (name) DO NOTHING
    """), {"name": vendor_name})

    return conn.execute(
        text("SELECT id FROM itam.vendors WHERE name = :name"),
        {"name": vendor_name}
    ).scalar_one()


def get_or_create_model(conn, brand, model_name, description=None):
    model_name = model_name or "MODELO_NO_ESPECIFICADO"

    conn.execute(text("""
        INSERT INTO itam.asset_models (brand, model_name, description)
        VALUES (:brand, :model_name, :description)
        ON CONFLICT (brand, model_name) DO NOTHING
    """), {
        "brand": brand,
        "model_name": model_name,
        "description": description
    })

    return conn.execute(text("""
        SELECT id
        FROM itam.asset_models
        WHERE COALESCE(brand, '') = COALESCE(:brand, '')
          AND model_name = :model_name
    """), {
        "brand": brand,
        "model_name": model_name
    }).scalar_one()


# =========================================================
# ACTIVOS
# =========================================================

def find_existing_asset_id(conn, serial_number, asset_tag):
    if serial_number:
        result = conn.execute(
            text("SELECT id FROM itam.assets WHERE serial_number = :serial_number LIMIT 1"),
            {"serial_number": serial_number}
        ).scalar()
        if result:
            return result

    if asset_tag:
        result = conn.execute(
            text("SELECT id FROM itam.assets WHERE asset_tag = :asset_tag LIMIT 1"),
            {"asset_tag": asset_tag}
        ).scalar()
        if result:
            return result

    return None


def upsert_asset(conn, payload: dict, existing_asset_id: Optional[int]):
    if existing_asset_id:
        payload["id"] = existing_asset_id
        conn.execute(text("""
            UPDATE itam.assets
            SET
                asset_tag = :asset_tag,
                serial_number = :serial_number,
                model_id = :model_id,
                category_id = :category_id,
                location_id = :location_id,
                purchase_date = :purchase_date,
                purchase_cost = :purchase_cost,
                status = :status,
                notes = :notes,
                asset_name = :asset_name,
                source_sheet = :source_sheet,
                vendor_id = :vendor_id,
                department_id = :department_id,
                os_name = :os_name,
                ram_text = :ram_text,
                cpu_text = :cpu_text,
                storage_1_text = :storage_1_text,
                storage_2_text = :storage_2_text,
                user_type = :user_type,
                acquisition_type = :acquisition_type,
                lease_details = :lease_details,
                has_insurance = :has_insurance,
                ip_assigned_raw = :ip_assigned_raw,
                mac_lan_raw = :mac_lan_raw,
                mac_wifi_raw = :mac_wifi_raw,
                license_os = :license_os,
                license_office = :license_office,
                antivirus = :antivirus,
                anydesk_id = :anydesk_id,
                anydesk_password = :anydesk_password,
                cost_link = :cost_link,
                channel_or_port = :channel_or_port,
                connected_equipment = :connected_equipment,
                program = :program,
                assigned_user = :assigned_user,
                assigned_position = :assigned_position,
                office_cdc_raw = :office_cdc_raw,
                extra = CAST(:extra AS jsonb),
                assigned_to = :assigned_to,
                is_in_storage = :is_in_storage,
                scope_type = :scope_type,
                scope_name = :scope_name,
                hostname = :hostname,
                ram = :ram,
                cpu = :cpu,
                storage_1 = :storage_1,
                storage_2 = :storage_2,
                ip_address = :ip_address,
                mac_lan = :mac_lan,
                mac_wifi = :mac_wifi,
                ownership_type = :ownership_type,
                is_leased = :is_leased,
                lease_reference = :lease_reference,
                insurance_info = :insurance_info,
                source_file = :source_file
            WHERE id = :id
        """), payload)
        return existing_asset_id

    return conn.execute(text("""
        INSERT INTO itam.assets (
            asset_tag,
            serial_number,
            model_id,
            category_id,
            location_id,
            purchase_date,
            purchase_cost,
            status,
            notes,
            asset_name,
            source_sheet,
            vendor_id,
            department_id,
            os_name,
            ram_text,
            cpu_text,
            storage_1_text,
            storage_2_text,
            user_type,
            acquisition_type,
            lease_details,
            has_insurance,
            ip_assigned_raw,
            mac_lan_raw,
            mac_wifi_raw,
            license_os,
            license_office,
            antivirus,
            anydesk_id,
            anydesk_password,
            cost_link,
            channel_or_port,
            connected_equipment,
            program,
            assigned_user,
            assigned_position,
            office_cdc_raw,
            extra,
            assigned_to,
            is_in_storage,
            scope_type,
            scope_name,
            hostname,
            ram,
            cpu,
            storage_1,
            storage_2,
            ip_address,
            mac_lan,
            mac_wifi,
            ownership_type,
            is_leased,
            lease_reference,
            insurance_info,
            source_file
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
            :notes,
            :asset_name,
            :source_sheet,
            :vendor_id,
            :department_id,
            :os_name,
            :ram_text,
            :cpu_text,
            :storage_1_text,
            :storage_2_text,
            :user_type,
            :acquisition_type,
            :lease_details,
            :has_insurance,
            :ip_assigned_raw,
            :mac_lan_raw,
            :mac_wifi_raw,
            :license_os,
            :license_office,
            :antivirus,
            :anydesk_id,
            :anydesk_password,
            :cost_link,
            :channel_or_port,
            :connected_equipment,
            :program,
            :assigned_user,
            :assigned_position,
            :office_cdc_raw,
            CAST(:extra AS jsonb),
            :assigned_to,
            :is_in_storage,
            :scope_type,
            :scope_name,
            :hostname,
            :ram,
            :cpu,
            :storage_1,
            :storage_2,
            :ip_address,
            :mac_lan,
            :mac_wifi,
            :ownership_type,
            :is_leased,
            :lease_reference,
            :insurance_info,
            :source_file
        )
        RETURNING id
    """), payload).scalar_one()


# =========================================================
# DATAFRAME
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
    for idx, row in df.iterrows():
        result_rows.append({
            "source_row": idx + 2,
            "serial_number": normalize_text(row.get(mapping.get("serial_number"))) if mapping.get("serial_number") else None,
            "asset_name": normalize_text(row.get(mapping.get("asset_name"))) if mapping.get("asset_name") else None,
            "brand": normalize_text(row.get(mapping.get("brand"))) if mapping.get("brand") else None,
            "model_name": normalize_text(row.get(mapping.get("model_name"))) if mapping.get("model_name") else None,
            "location": normalize_text(row.get(mapping.get("location"))) if mapping.get("location") else None,
            "purchase_date": normalize_date(row.get(mapping.get("purchase_date"))) if mapping.get("purchase_date") else None,
            "purchase_cost": normalize_cost(row.get(mapping.get("purchase_cost"))) if mapping.get("purchase_cost") else None,
            "status": normalize_text(row.get(mapping.get("status"))) if mapping.get("status") else None,
            "provider": normalize_text(row.get(mapping.get("provider"))) if mapping.get("provider") else None,
            "asset_tag": normalize_text(row.get(mapping.get("asset_tag"))) if mapping.get("asset_tag") else None,
            "assigned_user": normalize_text(row.get(mapping.get("assigned_user"))) if mapping.get("assigned_user") else None,
            "assigned_position": normalize_text(row.get(mapping.get("assigned_position"))) if mapping.get("assigned_position") else None,
            "department": normalize_text(row.get(mapping.get("department"))) if mapping.get("department") else None,
            "hostname": normalize_text(row.get(mapping.get("hostname"))) if mapping.get("hostname") else None,
            "os_name": normalize_text(row.get(mapping.get("os_name"))) if mapping.get("os_name") else None,
            "ram_text": normalize_text(row.get(mapping.get("ram_text"))) if mapping.get("ram_text") else None,
            "cpu_text": normalize_text(row.get(mapping.get("cpu_text"))) if mapping.get("cpu_text") else None,
            "storage_1_text": normalize_text(row.get(mapping.get("storage_1_text"))) if mapping.get("storage_1_text") else None,
            "storage_2_text": normalize_text(row.get(mapping.get("storage_2_text"))) if mapping.get("storage_2_text") else None,
            "ip_assigned_raw": normalize_text(row.get(mapping.get("ip_assigned_raw"))) if mapping.get("ip_assigned_raw") else None,
            "mac_lan_raw": normalize_text(row.get(mapping.get("mac_lan_raw"))) if mapping.get("mac_lan_raw") else None,
            "mac_wifi_raw": normalize_text(row.get(mapping.get("mac_wifi_raw"))) if mapping.get("mac_wifi_raw") else None,
            "license_os": normalize_text(row.get(mapping.get("license_os"))) if mapping.get("license_os") else None,
            "license_office": normalize_text(row.get(mapping.get("license_office"))) if mapping.get("license_office") else None,
            "antivirus": normalize_text(row.get(mapping.get("antivirus"))) if mapping.get("antivirus") else None,
            "anydesk_id": normalize_text(row.get(mapping.get("anydesk_id"))) if mapping.get("anydesk_id") else None,
            "anydesk_password": normalize_text(row.get(mapping.get("anydesk_password"))) if mapping.get("anydesk_password") else None,
            "user_type": normalize_text(row.get(mapping.get("user_type"))) if mapping.get("user_type") else None,
            "device_form_factor": normalize_text(row.get(mapping.get("device_form_factor"))) if mapping.get("device_form_factor") else None,
            "acquisition_type": normalize_text(row.get(mapping.get("acquisition_type"))) if mapping.get("acquisition_type") else None,
            "lease_details": normalize_text(row.get(mapping.get("lease_details"))) if mapping.get("lease_details") else None,
            "office_cdc_raw": normalize_text(row.get(mapping.get("office_cdc_raw"))) if mapping.get("office_cdc_raw") else None,
            "channel_or_port": normalize_text(row.get(mapping.get("channel_or_port"))) if mapping.get("channel_or_port") else None,
            "connected_equipment": normalize_text(row.get(mapping.get("connected_equipment"))) if mapping.get("connected_equipment") else None,
            "program": normalize_text(row.get(mapping.get("program"))) if mapping.get("program") else None,
            "comments_raw": normalize_text(row.get(mapping.get("comments_raw"))) if mapping.get("comments_raw") else None,
            "cost_link": normalize_text(row.get(mapping.get("cost_link"))) if mapping.get("cost_link") else None,
        })

    clean_df = pd.DataFrame(result_rows)

    clean_df = clean_df[
        clean_df[["serial_number", "asset_name", "brand", "model_name", "asset_tag"]]
        .notna()
        .any(axis=1)
    ].copy()

    return clean_df


# =========================================================
# IMPORTACION
# =========================================================

def import_excel(engine):
    xls = pd.ExcelFile(EXCEL_FILE, engine="openpyxl")
    print(f"Hojas detectadas: {xls.sheet_names}")

    summary = {
        "processed": 0,
        "inserted": 0,
        "updated": 0,
        "errors": 0,
    }

    with engine.connect() as conn:
        for sheet_name in xls.sheet_names:
            print(f"\nProcesando hoja: {sheet_name}")
            df_raw = pd.read_excel(xls, sheet_name=sheet_name)
            df = standardize_dataframe(df_raw)

            if df.empty:
                print(f"  - Hoja vacía o sin columnas útiles: {sheet_name}")
                continue

            for _, row in df.iterrows():
                summary["processed"] += 1
                trans = conn.begin()

                try:
                    row_dict = row.to_dict()

                    serial_number = normalize_text(clean_null(row_dict.get("serial_number")))
                    asset_tag = normalize_text(clean_null(row_dict.get("asset_tag")))
                    brand = normalize_text(clean_null(row_dict.get("brand")))
                    model_name = normalize_text(clean_null(row_dict.get("model_name")))
                    location_name = normalize_text(clean_null(row_dict.get("location")))
                    purchase_date = clean_null(row_dict.get("purchase_date"))
                    purchase_cost = clean_null(row_dict.get("purchase_cost"))
                    provider = normalize_text(clean_null(row_dict.get("provider")))
                    asset_name = normalize_text(clean_null(row_dict.get("asset_name")))
                    assigned_user = normalize_text(clean_null(row_dict.get("assigned_user")))
                    assigned_position = normalize_text(clean_null(row_dict.get("assigned_position")))
                    department_name = normalize_text(clean_null(row_dict.get("department")))
                    hostname = normalize_text(clean_null(row_dict.get("hostname")))
                    os_name = normalize_text(clean_null(row_dict.get("os_name")))
                    ram_text = normalize_text(clean_null(row_dict.get("ram_text")))
                    cpu_text = normalize_text(clean_null(row_dict.get("cpu_text")))
                    storage_1_text = normalize_text(clean_null(row_dict.get("storage_1_text")))
                    storage_2_text = normalize_text(clean_null(row_dict.get("storage_2_text")))
                    ip_assigned_raw = normalize_text(clean_null(row_dict.get("ip_assigned_raw")))
                    mac_lan_raw = normalize_text(clean_null(row_dict.get("mac_lan_raw")))
                    mac_wifi_raw = normalize_text(clean_null(row_dict.get("mac_wifi_raw")))
                    license_os = normalize_text(clean_null(row_dict.get("license_os")))
                    license_office = normalize_text(clean_null(row_dict.get("license_office")))
                    antivirus = normalize_text(clean_null(row_dict.get("antivirus")))
                    anydesk_id = normalize_text(clean_null(row_dict.get("anydesk_id")))
                    anydesk_password = normalize_text(clean_null(row_dict.get("anydesk_password")))
                    user_type = normalize_text(clean_null(row_dict.get("user_type")))
                    device_form_factor = normalize_text(clean_null(row_dict.get("device_form_factor")))
                    acquisition_type = normalize_text(clean_null(row_dict.get("acquisition_type")))
                    lease_details = normalize_text(clean_null(row_dict.get("lease_details")))
                    office_cdc_raw = normalize_text(clean_null(row_dict.get("office_cdc_raw")))
                    channel_or_port = normalize_text(clean_null(row_dict.get("channel_or_port")))
                    connected_equipment = normalize_text(clean_null(row_dict.get("connected_equipment")))
                    program = normalize_text(clean_null(row_dict.get("program")))
                    comments_raw = normalize_text(clean_null(row_dict.get("comments_raw")))
                    cost_link = normalize_text(clean_null(row_dict.get("cost_link")))

                    scope_type, scope_name = classify_scope(office_cdc_raw or location_name)
                    ownership_type, is_leased = normalize_ownership(acquisition_type, lease_details)
                    normalized_status = normalize_status(row_dict.get("status"), sheet_name)
                    category_name = guess_category(sheet_name, row_dict)

                    category_id = get_or_create_category(conn, category_name)
                    location_id = get_or_create_location(conn, location_name or scope_name)
                    department_id = get_or_create_department(conn, department_name)
                    vendor_id = get_or_create_vendor(conn, provider)
                    model_id = get_or_create_model(conn, brand, model_name, asset_name)

                    existing_asset_id = find_existing_asset_id(conn, serial_number, asset_tag)

                    notes_parts = []
                    if comments_raw:
                        notes_parts.append(comments_raw)
                    if sheet_name:
                        notes_parts.append(f"Hoja origen: {sheet_name}")

                    extra_payload = {
                        "source_row": row_dict.get("source_row"),
                        "device_form_factor": device_form_factor,
                        "user_type": user_type,
                        "channel_or_port": channel_or_port,
                        "connected_equipment": connected_equipment,
                        "program": program,
                    }

                    asset_id = upsert_asset(conn, {
                        "asset_tag": asset_tag,
                        "serial_number": serial_number,
                        "model_id": model_id,
                        "category_id": category_id,
                        "location_id": location_id,
                        "purchase_date": purchase_date,
                        "purchase_cost": purchase_cost,
                        "status": normalized_status,
                        "notes": " | ".join(notes_parts) if notes_parts else None,
                        "asset_name": asset_name,
                        "source_sheet": sheet_name,
                        "vendor_id": vendor_id,
                        "department_id": department_id,
                        "os_name": os_name,
                        "ram_text": ram_text,
                        "cpu_text": cpu_text,
                        "storage_1_text": storage_1_text,
                        "storage_2_text": storage_2_text,
                        "user_type": user_type,
                        "acquisition_type": acquisition_type,
                        "lease_details": lease_details,
                        "has_insurance": True if normalize_text(lease_details) else False,
                        "ip_assigned_raw": ip_assigned_raw,
                        "mac_lan_raw": mac_lan_raw,
                        "mac_wifi_raw": mac_wifi_raw,
                        "license_os": license_os,
                        "license_office": license_office,
                        "antivirus": antivirus,
                        "anydesk_id": anydesk_id,
                        "anydesk_password": anydesk_password,
                        "cost_link": cost_link,
                        "channel_or_port": channel_or_port,
                        "connected_equipment": connected_equipment,
                        "program": program,
                        "assigned_user": assigned_user,
                        "assigned_position": assigned_position,
                        "office_cdc_raw": office_cdc_raw,
                        "extra": json.dumps(extra_payload, ensure_ascii=False),
                        "assigned_to": assigned_user,
                        "is_in_storage": False if assigned_user else True,
                        "scope_type": scope_type,
                        "scope_name": scope_name,
                        "hostname": hostname,
                        "ram": ram_text,
                        "cpu": cpu_text,
                        "storage_1": storage_1_text,
                        "storage_2": storage_2_text,
                        "ip_address": ip_assigned_raw,
                        "mac_lan": mac_lan_raw,
                        "mac_wifi": mac_wifi_raw,
                        "ownership_type": ownership_type,
                        "is_leased": is_leased,
                        "lease_reference": lease_details,
                        "insurance_info": None,
                        "source_file": SOURCE_FILE_NAME,
                    }, existing_asset_id)

                    if existing_asset_id:
                        summary["updated"] += 1
                    else:
                        summary["inserted"] += 1

                    trans.commit()

                except Exception as e:
                    trans.rollback()
                    summary["errors"] += 1
                    print(f"  ERROR en hoja {sheet_name}: {e}")

    return summary


def main():
    if not os.path.exists(EXCEL_FILE):
        raise FileNotFoundError(f"No se encontró el archivo: {EXCEL_FILE}")

    engine = get_engine()
    summary = import_excel(engine)

    print("\n========== RESUMEN V3 ==========")
    print(f"Registros procesados : {summary['processed']}")
    print(f"Insertados nuevos    : {summary['inserted']}")
    print(f"Actualizados         : {summary['updated']}")
    print(f"Errores              : {summary['errors']}")
    print("================================")


if __name__ == "__main__":
    main()