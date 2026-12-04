import sys
for f in sys.argv[1:]:
    data = open(f, 'rb').read()
    if data.count(b'\r\n') == 0 and b'\n' in data:
        data = data.replace(b'\n', b'\r\n')
        open(f, 'wb').write(data)
        print('CRLF-normalized', f)
    else:
        print('already CRLF/empty', f)
