import re
p = 'src/components/ResearchEditor.tsx'
src = open(p, encoding='utf-8').read()

# 1. Remove token state from line 53: ',[token,setToken]=useState(\'\')'
src = re.sub(r",\[token,setToken\]=useState\(''\)", "", src)

# 2. Remove 'authConfigured===false||' from line 65 blocked expr
src = src.replace("||authConfigured===false||!valid", "||!valid")

# 3. Remove Authorization header from run fetch (line 69)
src = src.replace("headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})}",
                  "headers:{'Content-Type':'application/json'}")

open(p, 'w', encoding='utf-8').write(src)
print('client edits done')
print('token refs remaining:', src.count('token'))
print('authConfigured refs remaining:', src.count('authConfigured'))
