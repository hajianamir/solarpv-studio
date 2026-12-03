import os, urllib.request, ssl, time
os.environ['HTTPS_PROXY'] = 'http://127.0.0.1:1822'
os.environ['HTTP_PROXY'] = 'http://127.0.0.1:1822'
ctx = ssl.create_default_context()
for url in ("https://pypi.org/simple/", "https://pypi.org/simple/numpy/"):
    for attempt in range(3):
        t = time.time()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "pip/24.0"})
            data = urllib.request.urlopen(req, timeout=25, context=ctx).read()
            print("OK", url, "bytes=", len(data), "ms=", int((time.time()-t)*1000), "attempt", attempt)
            break
        except Exception as e:
            print("FAIL", url, "attempt", attempt, type(e).__name__, str(e)[:100])
