import urllib.request, ssl
ctx = ssl.create_default_context()
print("TLS", ssl.OPENSSL_VERSION.split()[0])
print("proxies", urllib.request.getproxies())
for host in ("https://pypi.org/simple/", "https://files.pythonhosted.org/"):
    try:
        req = urllib.request.Request(host, headers={"User-Agent": "pip/24.0"})
        data = urllib.request.urlopen(req, timeout=20, context=ctx).read(120)
        print("GET", host, "OK bytes=", len(data))
    except Exception as e:
        print("GET", host, "FAILED:", type(e).__name__, str(e)[:140])
