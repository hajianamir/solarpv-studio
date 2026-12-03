import os, urllib.request, ssl, time
os.environ['HTTPS_PROXY'] = 'http://127.0.0.1:1822'
os.environ['HTTP_PROXY'] = 'http://127.0.0.1:1822'
ctx = ssl.create_default_context()
url = "https://pypi.org/simple/numpy/"
ok = 0
for attempt in range(6):
    t = time.time()
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "pip/24.0", "Accept": "text/html"})
        data = urllib.request.urlopen(req, timeout=20, context=ctx).read()
        ok += 1
        print("OK attempt", attempt, "bytes=", len(data), "ms=", int((time.time()-t)*1000))
    except Exception as e:
        print("FAIL attempt", attempt, type(e).__name__, str(e)[:80], "ms=", int((time.time()-t)*1000))
    time.sleep(1)
print("successes:", ok, "/6")
