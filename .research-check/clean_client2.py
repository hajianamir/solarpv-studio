import re
p = 'src/components/ResearchEditor.tsx'
src = open(p, encoding='utf-8').read()

# 1. Remove authConfigured state from line 55
src = re.sub(r",\[authConfigured,setAuthConfigured\]=useState<boolean\|null>\(null\)", "", src)

# 2. Remove setAuthConfigured call from fetch in line 59
src = src.replace("setAuthConfigured(c.authenticationConfigured??null);", "")

# 3. Remove authConfigured branch from executionHint in line 66
#    The full conditional is authConfigured===false?(en?'...':'...')
src = re.sub(r":authConfigured===false\?\(en\?'[^']*':'[^']*'\)", "", src)

# 4. Update the ready-to-submit hint that mentions token (line 66)
src = src.replace("A valid token or authenticated gateway is required.", "No token required.")
src = src.replace("توکن معتبر یا gateway احراز‌شده لازم است.", "نیازی به توکن نیست.")

# 5. Update 401 error hint in line 70
src = src.replace("Enter a valid, unexpired token or use an authenticated gateway.", "Research request rejected; check the operation parameters.")
src = src.replace("توکن معتبر و منقضی‌نشده وارد کنید یا از gateway احراز‌شده استفاده کنید.", "درخواست پژوهش رد شد؛ پارامترهای عملیات را بررسی کنید.")

open(p, 'w', encoding='utf-8').write(src)
print('token refs remaining:', src.count('token'))
print('authConfigured refs remaining:', src.count('authConfigured'))
print('AUTH_ refs remaining:', src.count('AUTH_'))
