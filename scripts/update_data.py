#!/usr/bin/env python3
"""Refresh group entries and visible picks from ESPN's Bowl Mania group endpoint."""
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "data.json"
GAMES_PATH = ROOT / "data" / "games.json"
GROUP_ID = "c297afa5-b775-4fe3-b9dd-e10f172e84bb"
CHALLENGE_ID = 291
BASE_URL = f"https://gambit-api.fantasy.espn.com/apis/v1/challenges/{CHALLENGE_ID}/groups/{GROUP_ID}/"


def fetch_page(session: requests.Session, offset: int) -> dict:
    params = {
        "view": "chui_pagetype_group_picks",
        "platform": "chui",
        "filter": json.dumps({"filterSortId": {"value": 0}, "limit": 30, "offset": offset}, separators=(",", ":")),
    }
    response = session.get(BASE_URL, params=params, timeout=30)
    response.raise_for_status()
    payload = response.json()
    if "entries" not in payload or "size" not in payload:
        raise RuntimeError(f"Unexpected ESPN response at offset {offset}: {list(payload)[:10]}")
    return payload


def main() -> None:
    with DATA_PATH.open(encoding="utf-8") as f:
        previous = json.load(f)
    with GAMES_PATH.open(encoding="utf-8") as f:
        games = json.load(f)
    games_by_id = {game["id"]: game for game in games}
    outcome_to_game = {
        outcome_id: game
        for game in games
        for outcome_id in game["outcomes"]
    }

    session = requests.Session()
    session.headers.update({
        "User-Agent": "Mozilla/5.0 (compatible; BowlManiaGroupPicks/1.0)",
        "Accept": "application/json, text/plain, */*",
        "Origin": "https://fantasy.espn.com",
        "Referer": "https://fantasy.espn.com/",
    })
    entries_by_id = {}
    total = None
    for offset in (0, 30, 60):
        payload = fetch_page(session, offset)
        total = payload["size"]
        for entry in payload["entries"]:
            picks = {}
            for pick in entry.get("picks", []):
                outcomes = pick.get("outcomesPicked") or []
                if not outcomes:
                    continue
                outcome_id = outcomes[0].get("outcomeId")
                game = outcome_to_game.get(outcome_id)
                if not game:
                    continue
                picks[game["id"]] = {
                    "outcomeId": outcome_id,
                    "confidence": pick.get("confidenceScore"),
                    "result": outcomes[0].get("result"),
                }
            member = entry.get("member") or {}
            score = entry.get("score") or {}
            record = score.get("record") or {}
            entries_by_id[entry["id"]] = {
                "id": entry["id"],
                "entryName": entry.get("name") or member.get("fullName") or member.get("displayName") or "Unnamed entry",
                "participant": member.get("fullName") or member.get("displayName") or "",
                "score": score.get("overallScore", 0),
                "rank": score.get("rank"),
                "wins": record.get("wins", 0),
                "losses": record.get("losses", 0),
                "picks": picks,
            }
    if total is None or len(entries_by_id) != total:
        raise RuntimeError(f"Expected {total} group entries, received {len(entries_by_id)} unique entries. Refusing to overwrite data.")

    updated = {
        "groupName": previous.get("groupName", "SBFFC COLLEGE BOWL PICK EM' 2026-27"),
        "groupId": GROUP_ID,
        "challengeId": CHALLENGE_ID,
        "updatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "games": games,
        "entries": list(entries_by_id.values()),
        "source": "ESPN Group Picks API",
    }
    DATA_PATH.write_text(json.dumps(updated, indent=2) + "\n", encoding="utf-8")
    visible = sum(len(entry["picks"]) for entry in updated["entries"])
    print(f"Updated {len(updated['entries'])} entries, {visible} visible picks across {len(games_by_id)} propositions.")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ESPN update failed: {exc}", file=sys.stderr)
        raise
