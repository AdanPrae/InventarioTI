import requests
try:
  resp = requests.get('http://127.0.0.1:8001/catalogs/users', timeout=2)
  print('Status:', resp.status_code)
  print('Body:', resp.text[:1000])
except Exception as e:
  print('Error:', e)
