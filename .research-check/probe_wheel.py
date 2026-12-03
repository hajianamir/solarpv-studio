import os, urllib.request, ssl, time
os.environ['HTTPS_PROXY'] = 'http://127.0.0.1:1822'
os.environ['HTTP_PROXY'] = 'http://127.0.0.1:1822'
ctx = ssl.create_default_context()
targets = [
    "https://pypi.org/simple/numpy/",
    "https://files.pythonhosted.org/",
]
for url in targets:
    for attempt in range(2):
        t = time.time()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "pip/24.0"})
            data = urllib.request.urlopen(req, timeout=15, context=ctx).read()
            print("OK", url, "bytes=", len(data), "ms=", int((time.time()-t)*1000), "a", attempt)
            break
        except Exception as e:
            print("FAIL", url, "a", attempt, type(e).__name__, str(e)[:90])
