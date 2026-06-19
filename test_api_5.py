import requests
resp = requests.get('http://192.168.30.2:8001/catalogs/users')
print('Status:', resp.status_code)
print('Body:', resp.text[:1000])
