#!/usr/bin/env python3
"""Relit le site de gestion sportive de la FFVB et écrit data.json.

Lancé toutes les heures par GitHub Actions (.github/workflows/update.yml).
Les équipes et compétitions suivies sont décrites dans config.json.
Si une page ne peut pas être lue, les données précédentes de cette
compétition sont conservées et l'erreur est notée dans data.json.
"""
import base64
import html
import json
import re
import sys
import time
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php"
SLEEP = 5
UA = "Mozilla/5.0 (compatible; suivi-volley-famille/1.0)"

TAG = re.compile(r"<[^>]+>")
ROW = re.compile(r"<tr[\s>]", re.I)
CELL = re.compile(r"<td\b[^>]*>(.*?)(?=<td\b|</tr|$)", re.I | re.S)
CODE = re.compile(r"^[A-Z0-9]{3,4}\d{3}$")
DATE = re.compile(r"^\d{2}/\d{2}/\d{2}$")
SCORE = re.compile(r"^(\d|P)$")


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(TAG.sub(" ", s))).strip()


def rows(page):
    for frag in ROW.split(page)[1:]:
        yield [clean(c) for c in CELL.findall(frag)]


def num(s):
    try:
        return int(s)
    except ValueError:
        return 0


def parse(page):
    """Découpe une page calendrier en blocs {st, m, poule, teams}."""
    blocks, b, hdr, lab = [], None, None, ""

    def new():
        nonlocal b
        b = {"st": [], "m": [], "teams": [], "poule": ""}
        blocks.append(b)

    for c in rows(page):
        if not c:
            continue
        if "Points" in c and "Jou." in c:
            # Après une « Composition de la poule » vide, le tableau des points appartient au même bloc.
            if not (b and not b["st"] and not b["m"]):
                new()
            hdr = c
            continue
        comp = next((x for x in c if x.startswith("Composition de la Poule")), None)
        if comp:
            new()
            b["poule"] = comp.split()[-1]
            continue
        if b is None:
            continue
        if b["poule"] and not b["teams"] and len(c) >= 2 and any(re.fullmatch(r"\d{2}", x) for x in c):
            b["teams"] = [c[i - 1] for i, x in enumerate(c) if re.fullmatch(r"\d{2}", x) and i > 0 and c[i - 1]]
            continue
        if re.fullmatch(r"\d+\.", c[0]) and len(c) > 5 and hdr:
            def g(k):
                return num(c[hdr.index(k)]) if k in hdr and hdr.index(k) < len(c) else 0
            b["st"].append([c[1], g("Points"), g("Jou."), g("Gag."), g("Per."), g("Set.P"), g("Set.C"), g("Pts.P"), g("Pts.C")])
            continue
        if len(c) == 1 and re.match(r"^(Journée|Tour|Tournoi)\b", c[0]):
            lab = c[0].split()[-1]
            continue
        if CODE.match(c[0]) and len(c) >= 6 and DATE.match(c[1]):
            played = len(c) > 7 and SCORE.match(c[6] or "") and SCORE.match(c[7] or "")
            salle = ""
            if not played:
                salle = next((x for x in c[6:8] if x and not SCORE.match(x)), "")
            b["m"].append({
                "j": lab, "code": c[0], "d": c[1], "h": c[2], "dom": c[3], "ext": c[5],
                "sd": c[6] if played else "", "se": c[7] if played else "",
                "sets": c[8] if played and len(c) > 8 else "", "salle": salle,
            })
            if not b["poule"]:
                b["poule"] = c[0][:3]
    return [x for x in blocks if x["st"] or x["m"]]


def fetch(params):
    url = BASE + "?" + "&".join(f"{k}={v}" for k, v in params.items())
    last = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                raw = r.read()
            return url, raw.decode("cp1252", errors="replace")
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(SLEEP * (attempt + 1))
    raise RuntimeError(f"{url} : {last}")


def has_team(block, team):
    return (any(r[0] == team for r in block["st"]) or team in block["teams"]
            or any(team in (m["dom"], m["ext"]) for m in block["m"]))


def as_group(block, label, lab, url):
    st = block["st"]
    todo = not st or all(r[2] == 0 for r in st)
    if not st:
        names = block["teams"] or sorted({n for m in block["m"] for n in (m["dom"], m["ext"]) if n != "xxxxx"})
        st = [[n, 0, 0, 0, 0, 0, 0, 0, 0] for n in names]
    return {"label": label, "lab": lab, "url": url, "todo": todo, "st": st, "m": block["m"]}


def read_comp(saison, team, comp, old=()):
    t = comp["type"]
    if t in ("poule", "tournoi"):
        url, page = fetch({"saison": saison, "codent": comp["codent"], "poule": comp["poule"], "calend": "COMPLET"})
        blocks = [x for x in parse(page) if has_team(x, team)] or parse(page)
        if not blocks:
            raise RuntimeError(f"aucune donnée lue sur {url}")
        lab = "Plateau" if t == "tournoi" else "Journée"
        label = "Plateau" if t == "tournoi" else f"Poule {comp['poule'][-1]}"
        return [as_group(blocks[0], label, lab, url)]
    if t == "coupe":
        groups, failed = [], 0
        for n in range(1, comp.get("tours", 4) + 1):
            tour = f"{n:02d}"
            try:
                url, page = fetch({"saison": saison, "codent": comp["codent"], "division": comp["division"], "tour": tour})
            except Exception:  # noqa: BLE001
                # Tour illisible : on garde ce qu'on avait pour ce tour, s'il existait.
                failed += 1
                groups += [g for g in old if g["label"].startswith(f"Tour {n} ")]
                continue
            for blk in parse(page):
                if has_team(blk, team):
                    groups.append(as_group(blk, f"Tour {n} · poule {blk['poule']}", "Tour", url))
        if failed == comp.get("tours", 4):
            raise RuntimeError("aucun tour n'a pu être lu")
        return list(reversed(groups))
    raise ValueError(f"type inconnu : {t}")


DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")
HOUR = re.compile(r"^\d{1,2}:\d{2}$")


TYPES = {"darts", "astreinte", "autre"}


def read_perso(dirs=("steph", "darts"), typed=True):
    """Lit un agenda perso : un fichier JSON par événement, ou une liste d'événements dans un même fichier
    (steph/ et darts/ pour Steph, clemence/ pour Clémence)."""
    events, errors = [], []
    files = [p for d in dirs for p in sorted(list((ROOT / d).glob("*.json")) + list((ROOT / d).glob("*.txt")))]
    for p in files:
        try:
            txt = p.read_text(encoding="utf-8").strip()
            if txt.startswith("SEF1."):
                # Fiche encodée (lien envoyé par message) : base64 « url » d'un JSON
                b64 = re.sub(r"[^A-Za-z0-9_-]", "", txt[5:])
                txt = base64.urlsafe_b64decode(b64 + "=" * (-len(b64) % 4)).decode("utf-8")
            raw = json.loads(txt)
        except Exception as ex:  # noqa: BLE001
            errors.append(f"{p.parent.name}/{p.name} : {ex}")
            continue
        items = raw if isinstance(raw, list) else [raw]
        for n, e in enumerate(items, 1):
            where = f"{p.parent.name}/{p.name}" + (f" (n° {n})" if len(items) > 1 else "")
            try:
                if not isinstance(e, dict):
                    raise ValueError("fiche illisible")
                typ = str(e.get("type", "darts") or "darts").strip().lower() if typed else ""
                nom, lieu = str(e.get("nom", "")).strip(), str(e.get("lieu", "") or "").strip()
                debut = str(e.get("debut", "")).strip()
                fin = str(e.get("fin", "") or debut).strip()
                hd, hf = str(e.get("heure_debut", "") or "").strip(), str(e.get("heure_fin", "") or "").strip()
                if typed and typ not in TYPES:
                    raise ValueError(f"type « {typ} » inconnu (darts, astreinte ou autre)")
                if not nom:
                    raise ValueError("le nom manque")
                if not DAY.match(debut):
                    raise ValueError("date de début au format AAAA-MM-JJ attendue")
                if not DAY.match(fin) or fin < debut:
                    raise ValueError("date de fin invalide")
                for h in (hd, hf):
                    if h and not HOUR.match(h):
                        raise ValueError(f"heure « {h} » au format HH:MM attendue")
                events.append({"file": p.name, "dir": p.parent.name, "lot": len(items), "type": typ, "nom": nom,
                               "lieu": lieu, "debut": debut, "fin": fin, "heure_debut": hd, "heure_fin": hf,
                               "infos": str(e.get("infos", "") or "").strip()})
            except Exception as ex:  # noqa: BLE001
                errors.append(f"{where} : {ex}")
    events.sort(key=lambda e: (e["debut"], e["heure_debut"], e["nom"]))
    return events, errors


def main():
    cfg = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
    out_path = ROOT / "data.json"
    old = {}
    if out_path.exists():
        try:
            old = json.loads(out_path.read_text(encoding="utf-8"))
        except ValueError:
            old = {}
    old_groups = {c["key"]: c["groups"] for c in old.get("comps", [])}

    comps, errors = [], []
    for team in cfg["equipes"]:
        for comp in team["competitions"]:
            key = f"{team['id']}-{comp['id']}"
            try:
                groups = read_comp(cfg["saison"], team["nom_ffvb"], comp, old_groups.get(key, []))
            except Exception as e:  # noqa: BLE001
                errors.append(f"{team['court']} · {comp['nom']} : {e}")
                groups = old_groups.get(key, [])
            comps.append({"key": key, "team": team["id"], "id": comp["id"], "nom": comp["nom"],
                          "titre": comp["titre"], "couleur": comp["couleur"], "groups": groups})

    now = datetime.now(ZoneInfo("Europe/Paris")).isoformat(timespec="minutes")
    teams = [{k: t[k] for k in ("id", "nom_ffvb", "court", "categorie")} | {"comps": [f"{t['id']}-{c['id']}" for c in t["competitions"]]}
             for t in cfg["equipes"]]
    perso, perso_errors = read_perso()
    clem, clem_errors = read_perso(("clemence",), typed=False)
    content_changed = (comps != old.get("comps") or teams != old.get("teams")
                       or perso != old.get("perso") or perso_errors != old.get("perso_errors")
                       or clem != old.get("clemence") or clem_errors != old.get("clemence_errors"))
    data = {
        "checked": now,
        "updated": now if content_changed else old.get("updated", now),
        "errors": errors,
        "teams": teams,
        "comps": comps,
        "repo": cfg.get("github", ""),
        "perso": perso,
        "perso_errors": perso_errors,
        "clemence": clem,
        "clemence_errors": clem_errors,
    }
    out_path.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(comps)} compétitions, {len(errors)} erreur(s), changement : {content_changed}")
    for e in errors + perso_errors + clem_errors:
        print("  !", e)
    # Échec seulement si rien n'a pu être lu et qu'aucune donnée précédente n'existe.
    return 1 if errors and len(errors) == len(comps) and not old_groups else 0


if __name__ == "__main__":
    sys.exit(main())
