import requests
resp = requests.get('http://127.0.0.1:8001/catalogs/users')
print('Status:', resp.status_code)
print('Body:', resp.text[:1000])
