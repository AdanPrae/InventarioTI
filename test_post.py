import urllib.request, json
from urllib.error import HTTPError

req = urllib.request.Request('http://localhost:8001/maintenance/garantias', data=json.dumps({
    'equipo_id': 1806, 'proveedor': 'Test', 'tipo_garantia': 'fabricante', 
    'fecha_inicio': '', 'fecha_fin': '', 'numero_poliza': '', 'cobertura': '', 'contacto': '', 'notas': ''
}).encode('utf-8'), headers={'Content-Type': 'application/json'})
try:
    with urllib.request.urlopen(req) as response:
        print("Status:", response.status)
        print("Body:", response.read().decode())
except HTTPError as e:
    print("HTTPError Status:", e.code)
    print("HTTPError Body:", e.read().decode())
except Exception as e:
    print("Other Error:", str(e))
