import requests
import traceback
try:
  resp = requests.get('http://127.0.0.1:8001/catalogs/options/types', timeout=2)
  print(resp.status_code)
  print(resp.text)
except Exception as e:
  print(e)
