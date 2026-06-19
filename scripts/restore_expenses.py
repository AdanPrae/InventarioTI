import requests
import json
import os
import glob
from datetime import datetime

BASE_URL = "http://127.0.0.1:8001"
DATA_DIR = "D:/SistemasNuevos/InventarioTI/data"

pdf_files = [
    "Hootsuite Abr 16, 2026 invoice.pdf",
    "RECIBO ANTRHOPIC ABRIL.pdf",
    "PayPal_ Detalles de la transacción.pdf"
]

def restore_expenses():
    success_count = 0
    for file_name in pdf_files:
        file_path = os.path.join(DATA_DIR, file_name)
        if not os.path.exists(file_path):
            print(f"File not found: {file_path}")
            continue
            
        print(f"\nProcessing {file_name}...")
        
        # 1. Upload PDF
        with open(file_path, "rb") as f:
            files = {"file": (file_name, f, "application/pdf")}
            try:
                res = requests.post(f"{BASE_URL}/expenses/upload-pdf", files=files)
                if not res.ok:
                    print(f"Failed to upload PDF: {res.text}")
                    continue
                
                resp_data = res.json()
                if not resp_data.get("success"):
                    print("OCR failed.")
                    continue
                    
                data = resp_data["data"]
                print(f"Extracted: {data['vendor_name']} | {data['concept']} | Total: {data['total']}")
                
                # 2. Save expense
                payload = {
                    "expense_date": data.get("date") or "2026-04-01",
                    "invoice_number": data.get("invoice_number") or "S/N",
                    "is_non_deductible": False,
                    "vendor_name": data.get("vendor_name") or "Desconocido",
                    "vendor_tax_id": data.get("vendor_tax_id") or "XAXX010101000",
                    "concept": data.get("concept") or "Gastos",
                    "subtotal_mxn": float(data.get("total") or 0), # Simplified
                    "tax_mxn": 0,
                    "total_mxn": float(data.get("total") or 0),
                    "original_currency": data.get("currency") or "MXN",
                    "total_foreign": None,
                    "exchange_rate": 1.0,
                    "account_id": 2, # Account ID 2 -> "GASTOS OPERATIVOS CDC CHAMONTOYA"
                    "asset_id": None
                }
                
                # Assign to anthropic, hootsuite...
                if "anthropic" in file_name.lower():
                    payload["vendor_name"] = "ANTHROPIC PBC"
                    payload["original_currency"] = "USD"
                    payload["exchange_rate"] = 18.5
                    payload["total_mxn"] = payload["subtotal_mxn"] * 18.5
                    payload["total_foreign"] = payload["subtotal_mxn"]
                elif "hootsuite" in file_name.lower():
                    payload["vendor_name"] = "HOOTSUITE INC"
                    payload["original_currency"] = "USD"
                    payload["exchange_rate"] = 18.5
                    payload["total_mxn"] = payload["subtotal_mxn"] * 18.5
                    payload["total_foreign"] = payload["subtotal_mxn"]
                elif "paypal" in file_name.lower():
                    payload["vendor_name"] = "PAYPAL INC"
                
                save_res = requests.post(f"{BASE_URL}/expenses/", json=payload)
                if save_res.ok:
                    print("--> Expense saved successfully!")
                    success_count += 1
                else:
                    print(f"--> Failed to save expense: {save_res.text}")
                    
            except Exception as e:
                print(f"Error processing {file_name}: {e}")

    print(f"\nFinished. Recovered {success_count} expenses.")

if __name__ == "__main__":
    restore_expenses()
