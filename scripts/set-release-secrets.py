import base64
import json
import os
import sys
import urllib.request

import nacl.public
import nacl.encoding

REPO = "Crease521/pickwise"
SECRETS_DIR = r"C:\Users\Administrator\.pickwise-secrets"


def api(path, token, method="GET", body=None):
    req = urllib.request.Request(
        f"https://api.github.com{path}", method=method,
        headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"},
        data=json.dumps(body).encode() if body else None,
    )
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read() or b"{}")


def set_secret(name, value, token):
    key = api(f"/repos/{REPO}/actions/secrets/public-key", token)
    pk = nacl.public.PublicKey(key["key"].encode(), nacl.encoding.Base64Encoder())
    sealed = nacl.public.SealedBox(pk).encrypt(value.encode(), nacl.encoding.Base64Encoder()).decode()
    api(f"/repos/{REPO}/actions/secrets/{name}", token, "PUT",
        {"encrypted_value": sealed, "key_id": key["key_id"]})
    print(f"  ✓ {name}")


def main():
    token = sys.argv[1]
    with open(os.path.join(SECRETS_DIR, "passwords.json"), encoding="utf-8") as f:
        pw = json.load(f)
    with open(os.path.join(SECRETS_DIR, "pickwise-release.jks"), "rb") as f:
        keystore_b64 = base64.b64encode(f.read()).decode()

    secret_map = {
        "ANDROID_KEYSTORE_BASE64": keystore_b64,
        "ANDROID_KEYSTORE_PASSWORD": pw["storePassword"],
        "ANDROID_KEY_ALIAS": pw["keyAlias"],
        "ANDROID_KEY_PASSWORD": pw["keyPassword"],
    }
    print("写入 GitHub Secrets：")
    for name, value in secret_map.items():
        set_secret(name, value, token)
    print("完成")


if __name__ == "__main__":
    main()
