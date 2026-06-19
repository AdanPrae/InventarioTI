import requests
import json

BASE = "http://127.0.0.1:8001"

# Test asset-stats
res = requests.get(f"{BASE}/catalogs/asset-stats")
print("asset-stats status:", res.status_code)
if res.ok:
    data = res.json()
    print("Total:", data.get("total"))
    print("By ubicacion:", data.get("by_ubicacion"))
    print("By health (sample):", data.get("by_health"))
    print("By categoria (top 5):", data.get("by_categoria")[:5])
    print("Bar data sample:", data.get("bar_data")[:3])
    print("Detail sample:", data.get("detail_sample")[:2] if data.get("detail_sample") else "EMPTY")
else:
    print("Error:", res.text[:400])

# Test asset-categorias
res2 = requests.get(f"{BASE}/catalogs/asset-categorias")
print("\nasset-categorias status:", res2.status_code)
if res2.ok:
    print(res2.json()[:5])

# Test asset-ubicaciones
res3 = requests.get(f"{BASE}/catalogs/asset-ubicaciones")
print("\nasset-ubicaciones status:", res3.status_code)
if res3.ok:
    print(res3.json())
