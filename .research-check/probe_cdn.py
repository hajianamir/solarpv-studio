import os, urllib.request, ssl, time, re
os.environ['HTTPS_PROXY'] = 'http://127.0.0.1:1822'
os.environ['HTTP_PROXY'] = 'http://127.0.0.1:1822'
ctx = ssl.create_default_context()
opener = urllib.request.build_opener(
    urllib.request.ProxyHandler({'https': 'http://127.0.0.1:1822', 'http': 'http://127.0.0.1:1822'}),
    urllib.request.HTTPSHandler(context=ctx),
)
# 1. get the numpy index and find a real wheel URL
req = urllib.request.Request("https://pypi.org/simple/numpy/", headers={"User-Agent": "pip/24.0"})
html = opener.open(req, timeout=25).read().decode("utf-8", "replace")
links = re.findall(r'href="([^"]+\.whl[^"]*)"', html)
print("wheel links found:", len(links))
if links:
    # pick a cp312 manylinux wheel if present
    cand = next((l for l in links if "cp312" in l and "manylinux" in l and "x86_64" in l), links[0])
    # strip fragment
    wheel = cand.split("#")[0]
    print("testing:", wheel[:110])
    t = time.time()
    try:
        resp = opener.open(wheel, timeout=30)
        chunk = resp.read(1_000_000)
        print("CDN OK first chunk bytes=", len(chunk), "ms=", int((time.time()-t)*1000))
    except Exception as e:
        print("CDN FAIL", type(e).__name__, str(e)[:120], "ms=", int((time.time()-t)*1000))
