#!/usr/bin/env python3
"""Ask Juno — report delivery tests (email CSV / WhatsApp PDF / PDF download)."""
import json
import urllib.request
import urllib.error
import base64
import time

BASE = "http://localhost:3001"
PASS, FAIL = 0, 0


def req(method, path, body=None, token=None):
    url = BASE + path
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, method=method)
    if body is not None:
        r.add_header("Content-Type", "application/json")
    if token:
        r.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(r, timeout=15) as resp:
            return resp.status, json.loads(resp.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")


def check(label, cond):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  ✅ {label}")
    else:
        FAIL += 1
        print(f"  ❌ {label}")


def main():
    print("=" * 60)
    print("REPORT DELIVERY — Email (CSV) / WhatsApp (PDF) / Download")
    print("=" * 60)

    # Register + set up a student with data
    print("\n[Setup]")
    email = f"reporter{int(time.time())}@example.com"
    s, d = req("POST", "/api/auth/register", {"fullName": "Report Tester", "email": email, "password": "password123"})
    check("Register student", d.get("success") and s == 201)
    token = d.get("token", "")
    req("PUT", "/api/preferences", {
        "destination": "India", "preferredCity": "Mumbai", "programmeLevel": "Master's",
        "preferredCourse": "Engineering", "annualTuitionBudget": 200000,
        "accommodationType": "College hostel", "accommodationBudget": 15000,
        "services": ["scholarship"], "needsScholarship": True,
    }, token=token)
    req("PUT", "/api/profile", {"examinationName": "GATE", "marks": 92, "passingYear": "2025"}, token=token)
    req("GET", "/api/colleges/recommendations", token=token)

    # WhatsApp status
    print("\n[WhatsApp configuration]")
    s, d = req("GET", "/api/whatsapp/status")
    check("WhatsApp status endpoint reachable", d.get("success") and "available" in d)
    # In this sandbox WhatsApp is NOT configured.
    check("WhatsApp not configured (sandbox)", d.get("available") is False)

    # --- Email CSV ---
    print("\n[Email (CSV) delivery]")
    s, d = req("POST", "/api/reports/email", {"email": email, "consent": True}, token=token)
    check("Email CSV sent with consent", d.get("success"))
    check("Email returns CSV content", len(d.get("csv", "")) > 0)
    check("Email returns filename", bool(d.get("filename")))
    check("Email provider reported", bool(d.get("provider")))

    # No consent → rejected
    s, d = req("POST", "/api/reports/email", {"email": email}, token=token)
    check("Email without consent rejected (400)", s == 400 and not d.get("success"))

    # Invalid email → rejected
    s, d = req("POST", "/api/reports/email", {"email": "notanemail", "consent": True}, token=token)
    check("Email with invalid address rejected (400)", s == 400)

    # --- WhatsApp PDF ---
    print("\n[WhatsApp (PDF) delivery]")
    s, d = req("POST", "/api/reports/whatsapp", {"phone": "123", "consent": True}, token=token)
    check("WhatsApp invalid phone rejected (400)", s == 400 and not d.get("success"))

    s, d = req("POST", "/api/reports/whatsapp", {"phone": "+919876543210"}, token=token)
    check("WhatsApp without consent rejected (400)", s == 400)

    s, d = req("POST", "/api/reports/whatsapp", {"phone": "+919876543210", "consent": True}, token=token)
    # Not configured → success with available=false + PDF for download
    check("WhatsApp not configured returns PDF fallback", d.get("success") and d.get("available") is False)
    check("WhatsApp fallback includes PDF", len(d.get("pdf", "")) > 0)
    # Verify the PDF is valid
    raw = base64.b64decode(d.get("pdf", ""))
    check("Generated PDF is valid (%PDF header)", raw[:4] == b"%PDF")

    # --- PDF download ---
    print("\n[PDF download]")
    s, d = req("POST", "/api/reports/pdf", token=token)
    check("PDF download generated", d.get("success"))
    raw = base64.b64decode(d.get("pdf", ""))
    check("Download PDF is valid (%PDF header)", raw[:4] == b"%PDF")
    check("PDF has reasonable size", len(raw) > 500)

    # --- Report history / delivery status persistence ---
    print("\n[Delivery history]")
    s, d = req("GET", "/api/reports", token=token)
    check("Report list reachable", d.get("success"))
    reports = d.get("reports", [])
    check(f"Report records persisted ({len(reports)})", len(reports) >= 3)
    channels = {r["channel"] for r in reports}
    check("Email report recorded", "email" in channels)
    check("WhatsApp report recorded", "whatsapp" in channels)
    check("Download report recorded", "download" in channels)
    statuses = {r["status"] for r in reports}
    check("At least one 'sent' delivery recorded", "sent" in statuses)

    # --- Auth protection ---
    print("\n[Security]")
    s, d = req("POST", "/api/reports/pdf")
    check("PDF endpoint requires auth (401)", s == 401)
    s, d = req("GET", "/api/reports")
    check("Reports list requires auth (401)", s == 401)
    s, d = req("POST", "/api/reports/email", {"email": "x@y.com", "consent": True}, token="bad.token.value")
    check("Email endpoint rejects invalid token (401)", s == 401)

    print("\n" + "=" * 60)
    print(f"RESULT: {PASS} passed, {FAIL} failed")
    print("=" * 60)
    return 0 if FAIL == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
