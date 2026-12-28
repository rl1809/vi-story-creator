#!/usr/bin/env python3
"""Arithmetic/Ledger Validator: kiểm bảng thu chi trước khi Writer viết thoại.
Input JSON: {"periods":[{"name":"năm ngoái","income":8000,"expenses":{"sinh hoạt":2000,...},"deficit_acknowledged":false}], "monthly_wages":{"quản sổ":10}, "annual_funds":{"sinh hoạt":2000}, "headcount":300, "debt":{"principal":50000,"annual_interest_paid":1500}}
Thoát 0 đạt, 3 cần rà, 2 chặn."""
import json,sys
data=json.load(open(sys.argv[1])) if len(sys.argv)>1 else json.load(sys.stdin)
issues=[]
for p in data.get("periods",[]):
    total=sum(p["expenses"].values()); inc=p["income"]
    if total>inc and not p.get("deficit_acknowledged"):
        issues.append(("BLOCK",f"{p['name']}: chi {total} vượt thu {inc} lệch {total-inc} mà không nhắc thâm hụt/dự trữ"))
    if total<inc and not p.get("surplus_acknowledged"):
        issues.append(("WARN",f"{p['name']}: thu {inc} chi {total} dư {inc-total} chưa nói rõ đi đâu"))
for name,w in data.get("monthly_wages",{}).items():
    annual=w*12
    for fund,amt in data.get("annual_funds",{}).items():
        hc=data.get("headcount",0)
        if hc and amt/hc < annual:
            issues.append(("WARN",f"quỹ {fund} {amt}/năm chia {hc} người = {amt/hc:.1f}/người/năm, thấp hơn lương năm của {name} ({annual}); kiểm tra quy đổi tháng-năm và phạm vi quỹ"))
d=data.get("debt")
if d and d["principal"]:
    rate=d["annual_interest_paid"]/d["principal"]*100
    if rate<5:
        issues.append(("WARN",f"lãi nợ {rate:.1f}%/năm quá thấp so với áp lực ép trả; cân nhắc lãi theo quý hoặc giảm gốc"))
for lvl,msg in issues: print(f"[{lvl}] {msg}")
if any(l=="BLOCK" for l,_ in issues): sys.exit(2)
if issues: sys.exit(3)
print("[OK] Sổ sách cân đối, quy đổi tháng-năm và lãi suất hợp lý")
