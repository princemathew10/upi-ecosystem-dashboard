import csv, json, os
from collections import defaultdict

BASE = "/home/antigravity/upi-ecosystem-dashboard"
DATA = os.path.join(BASE, "data")
JS_DIR = os.path.join(BASE, "js")
os.makedirs(JS_DIR, exist_ok=True)

def load_csv(name):
    with open(os.path.join(DATA, name), newline='', encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))

months_raw = sorted(load_csv("dim_month.csv"), key=lambda r: int(r["month_sort"]))
months = [
    {"id": m["month"], "label": m["month_label"], "sort": int(m["month_sort"])}
    for m in months_raw
]
month_ids = [m["id"] for m in months]
month_label = {m["id"]: m["label"] for m in months}

dim_app = {r["app_key"]: r["app_name"].strip() for r in load_csv("dim_app.csv")}
dim_bank = {r["bank_key"]: r["bank_name"].strip() for r in load_csv("dim_bank.csv")}
dim_mcc = {r["mcc"]: r["category"].strip() for r in load_csv("dim_mcc.csv")}

fact_apps = load_csv("fact_apps.csv")
fact_mcc = load_csv("fact_mcc.csv")
fact_rem = load_csv("fact_remitter.csv")
dq_log = load_csv("dq_log.csv")

# Clean short names for display while preserving full names
def short_mcc(name):
    fixes = {
        "Telecommunication services, including local and long distance calls, credit card calls, calls through use of magnetic stripe reading telephones and fax services": "Telecom services",
        "Service stations (with or without ancillary services)": "Service stations & fuel",
        "Utilities electric, gas, water and sanitary": "Utilities (power, gas, water)",
        "Courier services air and ground and freight forwarders": "Courier & logistics",
        "Department stores": "Department stores",
        "Securities brokers and dealers": "Securities & broking",
        "Mutual funds": "Mutual funds",
    }
    if name in fixes:
        return fixes[name]
    return name if len(name) <= 34 else name[:32].rstrip() + "…"

def short_bank(name):
    return (
        name.replace(" Limited", "")
            .replace(" Ltd.", "")
            .replace("(North East Small Finance Bank)", "")
            .strip()
    )

# Monthly app totals & HHI
apps_by_month = defaultdict(list)
for r in fact_apps:
    m = r["month"]
    v = float(r["volume_mn"])
    val = float(r["value_cr"])
    apps_by_month[m].append({
        "k": r["app_key"],
        "v": round(v, 2),
        "val": round(val, 2)
    })

monthly_summary = []
for m in month_ids:
    rows = apps_by_month[m]
    tot_vol = sum(x["v"] for x in rows)
    tot_val = sum(x["val"] for x in rows)
    hhi = sum((x["v"] / tot_vol * 100) ** 2 for x in rows) if tot_vol else 0
    sorted_r = sorted(rows, key=lambda x: -x["v"])
    top2 = sum(x["v"] for x in sorted_r[:2]) / tot_vol * 100 if tot_vol else 0
    top5 = sum(x["v"] for x in sorted_r[:5]) / tot_vol * 100 if tot_vol else 0
    avg_ticket = (tot_val * 10.0) / tot_vol if tot_vol else 0
    monthly_summary.append({
        "month": m,
        "label": month_label[m],
        "volume_mn": round(tot_vol, 2),
        "value_cr": round(tot_val, 2),
        "avg_ticket": round(avg_ticket, 1),
        "active_apps": len(rows),
        "hhi": round(hhi, 1),
        "top2_share": round(top2, 2),
        "top5_share": round(top5, 2),
    })

# Remitter monthly summary
rem_by_month = defaultdict(list)
for r in fact_rem:
    m = r["month"]
    rem_by_month[m].append({
        "k": r["bank_key"],
        "v": round(float(r["volume_mn"]), 2),
        "a": round(float(r["approved_mn"]), 3),
        "bd": round(float(r["bd_mn"]), 3),
        "td": round(float(r["td_mn"]), 3),
    })

rem_monthly = []
for m in month_ids:
    rows = rem_by_month[m]
    v = sum(x["v"] for x in rows)
    a = sum(x["a"] for x in rows)
    bd = sum(x["bd"] for x in rows)
    td = sum(x["td"] for x in rows)
    rem_monthly.append({
        "month": m,
        "label": month_label[m],
        "volume_mn": round(v, 2),
        "approved_mn": round(a, 2),
        "bd_mn": round(bd, 2),
        "td_mn": round(td, 2),
        "approval_pct": round(a / v * 100, 2) if v else 0,
        "bd_pct": round(bd / v * 100, 2) if v else 0,
        "td_pct": round(td / v * 100, 2) if v else 0,
        "active_banks": len(rows),
    })

# MCC monthly rows
mcc_by_month = defaultdict(list)
for r in fact_mcc:
    m = r["month"]
    mcc_by_month[m].append({
        "k": r["mcc"],
        "v": round(float(r["volume_mn"]), 2),
        "val": round(float(r["value_cr"]), 2),
    })

# MCC monthly totals
mcc_monthly = []
for m in month_ids:
    rows = mcc_by_month[m]
    tot_v = sum(x["v"] for x in rows)
    tot_val = sum(x["val"] for x in rows)
    ex_other_v = sum(x["v"] for x in rows if x["k"] != "OTHR")
    ex_other_val = sum(x["val"] for x in rows if x["k"] != "OTHR")
    mcc_monthly.append({
        "month": m,
        "label": month_label[m],
        "volume_mn": round(tot_v, 2),
        "value_cr": round(tot_val, 2),
        "ex_other_vol_mn": round(ex_other_v, 2),
        "ex_other_val_cr": round(ex_other_val, 2),
        "categories": len(rows),
    })

# Store compact dicts
payload = {
    "meta": {
        "title": "India UPI Ecosystem Analytics",
        "period": f"{months[0]['label']} – {months[-1]['label']}",
        "month_count": len(months),
        "source": "NPCI UPI Ecosystem Statistics (Cleaned Star Schema)",
        "total_apps_dim": len(dim_app),
        "total_banks_dim": len(dim_bank),
        "total_mcc_dim": len(dim_mcc),
        "row_counts": {
            "fact_apps": len(fact_apps),
            "fact_remitter": len(fact_rem),
            "fact_mcc": len(fact_mcc),
            "dq_log": len(dq_log),
        }
    },
    "months": months,
    "dim_app": dim_app,
    "dim_bank": {k: {"full": v, "short": short_bank(v)} for k, v in dim_bank.items()},
    "dim_mcc": {k: {"full": v, "short": short_mcc(v)} for k, v in dim_mcc.items()},
    "monthly_summary": monthly_summary,
    "rem_monthly": rem_monthly,
    "mcc_monthly": mcc_monthly,
    "apps_by_month": dict(apps_by_month),
    "rem_by_month": dict(rem_by_month),
    "mcc_by_month": dict(mcc_by_month),
    "dq_log": dq_log,
}

json_path = os.path.join(DATA, "dashboard_data.json")
with open(json_path, "w", encoding="utf-8") as f:
    json.dump(payload, f, separators=(",", ":"))

js_path = os.path.join(JS_DIR, "dashboard_data.js")
with open(js_path, "w", encoding="utf-8") as f:
    f.write("window.UPI_DATA = ")
    json.dump(payload, f, separators=(",", ":"))
    f.write(";\n")

print(f"Wrote {json_path} ({os.path.getsize(json_path):,} bytes)")
print(f"Wrote {js_path} ({os.path.getsize(js_path):,} bytes)")
