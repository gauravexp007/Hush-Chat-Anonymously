from pathlib import Path

p = Path("app/src/features/auth/AuthScreen.tsx")
text = p.read_text()

pairs = [
    (
        "if (mode === 'signup' && password.length < 8) {",
        "if ((mode === 'signup' || mode === 'googlename') && password.length < 8) {",
    ),
    (
        "const res = await signInGoogle(googleToken, username.trim().toLowerCase());",
        "const res = await signInGoogle(googleToken, username.trim().toLowerCase(), password);",
    ),
    (
        "? `Google knows you as ${googleEmail || 'a new friend'}. Now pick the username only you see.`",
        "? `Google knows you as ${googleEmail || 'a new friend'}. Pick the username only you see, and a password. You can then sign in with them, even without Google.`",
    ),
    (
        "{mode !== 'forgot' && mode !== 'signupcode' && mode !== 'googlename' ? (",
        "{mode !== 'forgot' && mode !== 'signupcode' ? (",
    ),
    (
        "hint={mode === 'signup' || mode === 'reset' ? 'At least 8 characters.' : undefined}",
        "hint={\n                      mode === 'signup' || mode === 'reset' || mode === 'googlename'\n                        ? 'At least 8 characters. You use it to sign in later.'\n                        : undefined\n                    }",
    ),
]

for old, new in pairs:
    if old not in text:
        if new in text:
            continue
        raise SystemExit("missing text: " + old[:60])
    text = text.replace(old, new, 1)

p.write_text(text)

for junk in [".github/workflows/patch-google-password.yml", "tools/patch_authscreen.py"]:
    q = Path(junk)
    if q.exists():
        q.unlink()

print("patched")
