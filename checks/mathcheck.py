import json, collections, math
from pathlib import Path

a = list(map(json.loads, open("screens.ndjson")))


def idx(v):
    v = collections.namedtuple("sample", v.keys())(**v)

    def fe(measured, plasma):
        return 100 * (measured / plasma) / (v.uc / v.cr)

    return dict(
        ag=v.na - v.cl - v.h,
        uag=v.un + v.uk - v.ucl,
        uog=v.uo - v.urea - v.ug - 2 * v.un - 2 * v.uk,
        ph=v.uph,
        feb=fe(v.uh, v.h),
        fena=fe(v.un, v.na),
        feu=fe(v.urea, v.pu),
        water=4 * v.wt * (v.na - v.target),
        glucose=v.na + max(0, v.glu - 100) * 0.016,
        osm=v.uo / v.po,
        ef=v.flow * (v.na - v.un - v.uk) / v.na,
        nak=v.un / v.uk,
        ttkg=v.uk * v.po / v.k / v.uo,
        kcr=v.uk * 100 / v.uc,
        ca=v.uca / v.uc,
        ca24=v.ca24 / v.wt,
        trp=100 - fe(v.up, v.p),
        tmp=v.p - v.up * v.cr / v.uc,
        femg=fe(v.um, v.mg) / 0.7,
        feur=fe(v.uu, v.ur),
        cacit=v.uca / v.cit,
        cit=v.cit24,
        calb=v.ca + (4 - v.alb) * 0.8,
        pcr=v.pro / v.uc,
        acr=v.al * 1000 / v.uc,
        lmw=v.lm * 100 / v.uc,
        aa=fe(v.ua, v.aa),
        feg=fe(v.ug, v.glu / 18),
        arr=v.ald / v.ren,
        thf=(v.thf + v.allo) / v.the,
    )


def evaluate(a):
    f = collections.defaultdict(list)
    pairs = 0
    n = collections.Counter()
    for z in a:
        r = z["labs"]
        v = z["fields"]
        age = z["age"]
        x = idx(v)

        def bad(rule, *o):
            f[rule].append([z["id"], age, *o])

        for k, expected in x.items():
            if z["idx"][k] == "Unavailable":
                continue
            pairs += 1
            shown = float(z["idx"][k].split()[0])
            if (
                not math.isfinite(expected)
                or not math.isfinite(shown)
                or abs(expected - shown) > 0.00501
            ):
                bad("math " + k, expected, shown)
        for lab, (lo, hi) in {
            "sosm": (275, 295),
            "na": (135, 145),
            "cl": (98, 107),
            "bic": (18, 24) if age < 2 else (22, 26),
            "k": (3.5, [6, 5.5, 5, 5][age]),
            "ca": (8, 11) if age == 0 else (8.8, 10.6),
            "mg": (1.7, 2.4),
            "p": [(4.65, 7.43), (4.65, 7.43), (3.7, 6.2), (2.17, 4.65)][age],
            "alb": (3.5, 5),
            "ag": (8, 12),
            "ur": (2, 5.5) if age in (1, 2) else (0, 1000),
            "cr": [(0, 100), (0.2, 0.4), (0.3, 0.7), (0.5, 1)][age],
            "glu": (70, 99),
        }.items():
            if (
                lab not in r
                or lab in ("glu", "cr")
                and age == 0
                or lab == "ur"
                and age in (0, 3)
            ):
                continue
            actual = v.get({"sosm": "po", "bic": "h"}.get(lab, lab), x.get(lab))
            if r[lab][0] in ["↑", "↓", "↔"]:
                n[lab] += 1
                direction = "↓" if actual < lo else "↑" if actual > hi else "↔"
                if r[lab][0] != direction:
                    bad("direction " + lab, r[lab], actual, [lo, hi])
        if "femg" in r and "↑" in r["femg"] and x["femg"] < 4:
            bad("mg", r["femg"], x["femg"])
        if (
            "uca" in r
            and "↑" in r["uca"]
            and (x["ca"] < [0.81, 0.81, 0.22, 0.24][age] or x["ca24"] <= 4)
        ):
            bad("ca", x["ca"], x["ca24"])
        if "vol" in r and "↑" in r["vol"] and v["flow"] * 60 / v["wt"] <= 2:
            bad("vol", r["vol"], v["flow"] * 60 / v["wt"])
        if "vol" in r and "↓" in r["vol"] and v["flow"] * 60 / v["wt"] > 1:
            bad("lowvol", r["vol"], v["flow"] * 60 / v["wt"])
        if v["un"] < 20 and z["idx"]["uag"] != "Unavailable":
            bad("UAGlow", v["un"], z["idx"]["uag"])
        if (v["uo"] <= v["po"] or v["un"] <= 25) and z["idx"]["ttkg"] != "Unavailable":
            bad("TTKG", x["ttkg"])
        if (
            "nh4" in r
            and "↑" in r["nh4"]
            and (x["uog"] < 150 or x["uag"] > 0 and z["idx"]["uag"] != "Unavailable")
        ):
            bad("nh4", x["uog"], x["uag"])
        if r.get("osm", "")[0:1] == "↑" and v["uo"] <= v["po"]:
            bad("osm", v["uo"], v["po"])
        if r.get("osm", "")[0:1] == "↓" and v["uo"] >= v["po"]:
            bad("dilution", v["uo"], v["po"])
        clear = v["uc"] * v["flow"] / v["cr"]
        # Reviewer-selected plausibility screen only, not a diagnostic threshold.
        if clear > 280:
            bad("Ccr>280", round(clear))
        if v["uo"] > [600, 800, 1200, 1200][age]:
            bad("concentration", v["uo"])
        if (
            "ua" in r
            and "↑" in r["ua"]
            and v["uu"] / v["uc"] <= [1.5, 1.5, 0.6, 0.4][age]
        ):
            bad("Uurate", v["uu"] / v["uc"])
        if "ug" in r and "↑" in r["ug"] and v["ug"] < 1:
            bad("ug", v["ug"])
        if "ket" in r and "↑" in r["ket"] and z["idx"]["uag"] != "Unavailable":
            bad("ket", r["ket"])
        if "cit" in r and "↓" in r["cit"] and v["cit24"] >= 365:
            bad("cit", v["cit24"])
    print("screens", len(a), "pairs", pairs, "directions", sum(n.values()), "flagged")
    for t, l in f.items():
        print(t, len(l), l[:5])
    Path("flags.json").write_text(json.dumps(f, ensure_ascii=False))


if __name__ == "__main__":
    evaluate(a)
