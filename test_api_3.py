import requests
try:
  resp = requests.get('http://127.0.0.1:8001/vault/stats', timeout=2)
  print('Status:', resp.status_code)
except Exception as e:
  print('Error:', e)
