"""
testing the classify endpoint
run the server first (python classify_server.py) then run this
pass a wav file to test valid uploads: python test_classify.py clip.wav
"""

import sys
import httpx
import io

BASE = "http://localhost:8000"

passed = 0
failed = 0

def check(name, fn):
    global passed, failed
    try:
        fn()
        print(f"  PASS  {name}")
        passed += 1
    except Exception as e:
        print(f"  FAIL  {name} -- {e}")
        failed += 1

# health check
def test_health():
    r = httpx.get(f"{BASE}/health", timeout=10)
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

# sending nothing should give 422
def test_no_file():
    r = httpx.post(f"{BASE}/classify", timeout=10)
    assert r.status_code == 422

# empty file should get rejected not crash
def test_empty():
    r = httpx.post(f"{BASE}/classify", files={"file": ("empty.wav", b"", "audio/wav")}, timeout=10)
    assert r.status_code == 200
    assert r.json()["status"] == "rejected"

# random text as audio should also get rejected
def test_garbage_input():
    fake = io.BytesIO(b"lol this isnt audio")
    r = httpx.post(f"{BASE}/classify", files={"file": ("fake.wav", fake, "audio/wav")}, timeout=10)
    assert r.status_code == 200
    assert r.json()["status"] == "rejected"

# classify-url with no body
def test_url_no_body():
    r = httpx.post(f"{BASE}/classify-url", json={}, timeout=10)
    assert r.status_code == 422

# classify-url with a fake url
def test_url_doesnt_exist():
    r = httpx.post(f"{BASE}/classify-url", json={"audio_url": "https://fake.example.com/nah.wav"}, timeout=30)
    assert r.status_code == 400

# actual file upload
def test_real_file(path):
    with open(path, "rb") as f:
        r = httpx.post(f"{BASE}/classify", files={"file": (path, f, "audio/wav")}, timeout=30)
    assert r.status_code == 200
    data = r.json()
    assert "role_suggestions" in data
    assert "sound_labels" in data
    assert len(data["role_suggestions"]) > 0
    valid = {"percussion", "rhythmic", "melodic", "ambient", "transition"}
    for entry in data["role_suggestions"]:
        assert entry["role"].lower() in valid, f"weird role: {entry['role']}"
    print(f"         got: {data['role_suggestions'][0]['role']} | labels: {data['sound_labels'][:3]}")

# check all 5 roles come back
def test_all_roles(path):
    with open(path, "rb") as f:
        r = httpx.post(f"{BASE}/classify", files={"file": (path, f, "audio/wav")}, timeout=30)
    roles = {e["role"].lower() for e in r.json()["all_roles"]}
    assert roles == {"percussion", "rhythmic", "melodic", "ambient", "transition"}

if __name__ == "__main__":
    wav = sys.argv[1] if len(sys.argv) > 1 else None

    print("\nbasics:")
    check("health", test_health)
    check("no file", test_no_file)
    check("empty file", test_empty)
    check("garbage input", test_garbage_input)
    check("url missing body", test_url_no_body)
    check("url doesnt exist", test_url_doesnt_exist)

    if wav:
        print(f"\nreal file ({wav}):")
        check("valid upload", lambda: test_real_file(wav))
        check("all 5 roles present", lambda: test_all_roles(wav))
    else:
        print("\nskipped real file tests, pass a wav to run them")

    print(f"\n{passed} passed, {failed} failed")