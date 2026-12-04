import glob
for f in sorted(glob.glob('services/pvlib_research/*.py')):
    data = open(f, 'rb').read()
    crlf = data.count(b'\r\n')
    print(('CRLF' if crlf else 'LF  '), f)
