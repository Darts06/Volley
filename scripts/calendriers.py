"""Fabrique les calendriers .ics (abonnement depuis l'agenda du téléphone) avec une alerte 1 h avant."""
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

PARIS = ZoneInfo("Europe/Paris")
ALERTE_MIN = 60
DUREE_MATCH = timedelta(hours=2)
DUREE_PLATEAU = timedelta(hours=4)
TYPES = {"darts": "Darts", "astreinte": "Astreinte", "autre": "Steph"}


def nice(n):
    s = re.sub(r"(^|[\s'/-])(\w)", lambda m: m.group(1) + m.group(2).upper(), n.lower())
    s = re.sub(r"\bVolley-Ball\b", "VB", s)
    s = re.sub(r"\b(Cov|Pgvb|Pdfvb|Aslm|Us|As|Vb|Var|Rc)\b", lambda m: m.group(0).upper(), s)
    s = re.sub(r"(?<=\S )(De|Du|Des|La|Le|Les|Sur|En)\b(?!$)", lambda m: m.group(0).lower(), s)
    return s.replace("V.b.", "V.B.")


def esc(s):
    bs = chr(92)
    return str(s).replace(bs, bs * 2).replace(";", bs + ";").replace(",", bs + ",").replace("\n", bs + "n")


def fold(line):
    out, b = [], line.encode("utf-8")
    while len(b) > 74:
        cut = 74
        while (b[cut] & 0xC0) == 0x80:
            cut -= 1
        out.append(b[:cut].decode("utf-8"))
        b = b" " + b[cut:]
    out.append(b.decode("utf-8"))
    return "\r\n".join(out)


def utc(dt):
    return dt.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")


def ddmmyy(d):
    dd, mm, yy = d.split("/")
    return datetime(2000 + int(yy), int(mm), int(dd))


def event(uid, titre, debut, fin, lieu="", desc="", journee=False, alerte=True):
    L = ["BEGIN:VEVENT", f"UID:{uid}@sport-en-famille", f"DTSTAMP:{utc(datetime.now(timezone.utc))}"]
    if journee:
        L += [f"DTSTART;VALUE=DATE:{debut:%Y%m%d}", f"DTEND;VALUE=DATE:{fin:%Y%m%d}"]
    else:
        L += [f"DTSTART:{utc(debut)}", f"DTEND:{utc(fin)}"]
    L.append(f"SUMMARY:{esc(titre)}")
    if lieu:
        L.append(f"LOCATION:{esc(lieu)}")
    if desc:
        L.append(f"DESCRIPTION:{esc(desc)}")
    if alerte and not journee:
        L += ["BEGIN:VALARM", "ACTION:DISPLAY", f"DESCRIPTION:{esc(titre)}",
              f"TRIGGER:-PT{ALERTE_MIN}M", "END:VALARM"]
    L.append("END:VEVENT")
    return L


def team_events(team, comps):
    nom, court, ev = team["nom_ffvb"], team["court"], []
    for key in team["comps"]:
        c = comps.get(key)
        if not c:
            continue
        for g in c["groups"]:
            mine = [m for m in g["m"] if nom in (m["dom"], m["ext"]) and "xxxxx" not in (m["dom"], m["ext"])]
            if g["lab"] == "Journée":
                for m in mine:
                    home = m["dom"] == nom
                    adv = nice(m["ext"] if home else m["dom"])
                    titre = f"🏐 {court} – {adv}" if home else f"🏐 {adv} – {court}"
                    if m["sd"]:
                        titre += f" ({m['sd']}-{m['se']})"
                    desc = f"{c['nom']} · journée {int(m['j']) if m['j'].isdigit() else m['j']} · {'domicile' if home else 'extérieur'}"
                    ev.append((m, titre, desc, m["code"]))
            else:
                # Coupe / plateau : un seul événement par journée de plateau
                days = {}
                for m in g["m"]:
                    days.setdefault(m["d"], []).append(m)
                for d, ms in days.items():
                    if not any(x in mine for x in ms):
                        continue
                    advs = sorted({nice(x["ext"] if x["dom"] == nom else x["dom"]) for x in ms if x in mine})
                    first = next((x for x in ms if x["h"]), ms[0])
                    titre = f"🏐 {court} · {c['nom']} {g['label'].split(' · ')[0]} (plateau)"
                    desc = "Adversaires : " + ", ".join(advs)
                    ev.append(({**first, "plateau": True}, titre, desc, f"{first['code']}-plateau"))
    out = []
    for m, titre, desc, uid in ev:
        day = ddmmyy(m["d"])
        lieu = nice(m.get("salle", "")) if m.get("salle") else ""
        if m["h"]:
            hh, mn = map(int, m["h"].split(":"))
            start = day.replace(hour=hh, minute=mn, tzinfo=PARIS)
            end = start + (DUREE_PLATEAU if m.get("plateau") else DUREE_MATCH)
            out.append(event(f"{team['id']}-{uid}", titre, start, end, lieu, desc))
        else:
            out.append(event(f"{team['id']}-{uid}", titre, day, day + timedelta(days=1), lieu, desc, journee=True))
    return out


def perso_events(perso):
    out = []
    for e in perso:
        d0, d1 = datetime.fromisoformat(e["debut"]), datetime.fromisoformat(e["fin"])
        titre = ("🎯 " if e["type"] == "darts" else "") + e["nom"]
        if e["type"] != "darts" and e["nom"].lower() != TYPES[e["type"]].lower():
            titre = f"{TYPES[e['type']]} : {e['nom']}"
        base = f"steph-{e['file'].rsplit('.', 1)[0]}"
        hd, hf = e["heure_debut"], e["heure_fin"]
        def at(d, h):
            hh, mn = map(int, h.split(":"))
            return d.replace(hour=hh, minute=mn, tzinfo=PARIS)
        if not hd:
            out.append(event(base, titre, d0, d1 + timedelta(days=1), e["lieu"], e["infos"], journee=True))
        elif e["type"] == "astreinte" or d0 == d1:
            end = at(d1, hf) if hf else at(d0, hd) + timedelta(hours=2)
            if end <= at(d0, hd):
                end = at(d0, hd) + timedelta(hours=2)
            out.append(event(base, titre, at(d0, hd), end, e["lieu"], e["infos"]))
        else:  # tournoi sur plusieurs jours : un événement par journée, alerte chaque matin
            d = d0
            while d <= d1:
                end = at(d, hf) if hf and hf > hd else at(d, hd) + timedelta(hours=8)
                out.append(event(f"{base}-{d:%Y%m%d}", titre, at(d, hd), end, e["lieu"], e["infos"]))
                d += timedelta(days=1)
    return out


def write_ics(path, name, events):
    L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sport en famille//FR", "CALSCALE:GREGORIAN",
         "METHOD:PUBLISH", f"X-WR-CALNAME:{esc(name)}", "X-WR-TIMEZONE:Europe/Paris",
         "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"]
    for e in events:
        L += e
    L.append("END:VCALENDAR")
    Path(path).write_text("\r\n".join(fold(x) for x in L) + "\r\n", encoding="utf-8")


def build(root, data):
    comps = {c["key"]: c for c in data["comps"]}
    d = Path(root) / "calendriers"
    d.mkdir(exist_ok=True)
    every = []
    for t in data["teams"]:
        ev = team_events(t, comps)
        every += ev
        write_ics(d / f"{t['id']}.ics", f"{t['court']} · {t['categorie']}", ev)
    pe = perso_events(data.get("perso", []))
    write_ics(d / "steph.ics", "Steph · tournois et astreintes", pe)
    write_ics(d / "tout.ics", "Sport en famille", every + pe)
    return sorted(p.name for p in d.glob("*.ics"))
