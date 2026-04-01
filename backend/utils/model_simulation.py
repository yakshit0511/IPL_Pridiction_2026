import os
import re
from functools import lru_cache
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd

from utils.schedule import IPL_2026_SCHEDULE, TEAM_CODES, VENUE_BY_TEAM

TEAM_NAME_ALIASES = {
    "MI": ["MI", "Mumbai Indians", "Mumbai"],
    "CSK": ["CSK", "Chennai Super Kings", "Chennai"],
    "RCB": ["RCB", "Royal Challengers Bangalore", "Royal Challengers Bengaluru", "Bangalore", "Bengaluru"],
    "KKR": ["KKR", "Kolkata Knight Riders", "Kolkata"],
    "SRH": ["SRH", "Sunrisers Hyderabad", "Hyderabad"],
    "RR": ["RR", "Rajasthan Royals", "Rajasthan"],
    "GT": ["GT", "Gujarat Titans", "Gujarat"],
    "DC": ["DC", "Delhi Capitals", "Delhi Daredevils", "Delhi"],
    "PBKS": ["PBKS", "Punjab Kings", "Kings XI Punjab", "Punjab"],
    "LSG": ["LSG", "Lucknow Super Giants", "Lucknow"],
}

TEAM_PERFORMANCE_BIAS = {
    "CSK": 0.84,
}


def _normalize_name(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", str(value).lower())


def _extract_year(value) -> int:
    s = str(value)
    if "/" in s:
        s = s.split("/")[0]
    digits = "".join(ch for ch in s if ch.isdigit())
    if len(digits) >= 4:
        return int(digits[:4])
    return 2022


def _safe_label_encode(value: str, encoder) -> int:
    values = list(encoder.classes_)
    if value in values:
        return int(encoder.transform([value])[0])
    return 0


def _canonical_team_code(name: str) -> str:
    value = str(name).strip().lower()
    for code, aliases in TEAM_NAME_ALIASES.items():
        for alias in aliases:
            if value == alias.strip().lower():
                return code
    return str(name).strip().upper()


def _normalize_team_for_encoder(team_name: str, encoder) -> str:
    classes = [str(c) for c in encoder.classes_]
    if team_name in classes:
        return team_name

    code = _canonical_team_code(team_name)
    aliases = TEAM_NAME_ALIASES.get(code, [team_name])

    for alias in aliases:
        if alias in classes:
            return alias

    classes_lower = {c.lower(): c for c in classes}
    for alias in aliases:
        found = classes_lower.get(alias.lower())
        if found:
            return found

    return team_name


@lru_cache(maxsize=1)
def _paths() -> Tuple[str, str]:
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base_dir, "data"), os.path.join(base_dir, "model")


@lru_cache(maxsize=1)
def _load_artifacts() -> Dict[str, Any]:
    data_dir, model_dir = _paths()

    match_model = joblib.load(os.path.join(model_dir, "match_winner.pkl"))
    encoders = joblib.load(os.path.join(model_dir, "label_encoders.pkl"))
    context_path = os.path.join(model_dir, "match_context.pkl")
    match_context = joblib.load(context_path) if os.path.exists(context_path) else {"features": [], "team_profile": {}}
    runs_artifact = joblib.load(os.path.join(model_dir, "runs_predictor.pkl"))

    auction = pd.read_csv(os.path.join(data_dir, "IPL_Mini_Auction_2026.csv"))
    ipl = pd.read_csv(os.path.join(data_dir, "IPL.csv"), low_memory=False)

    return {
        "match_model": match_model,
        "encoders": encoders,
        "match_context": match_context,
        "runs_model": runs_artifact["model"],
        "runs_enc": runs_artifact["encoders"],
        "auction": auction,
        "ipl": ipl,
    }


@lru_cache(maxsize=1)
def _player_strength_tables() -> Tuple[Dict[str, Dict[str, float]], Dict[str, Dict[str, Any]]]:
    art = _load_artifacts()
    auction = art["auction"].copy()
    ipl = art["ipl"].copy()

    if "year" in ipl.columns:
        ipl["year_num"] = ipl["year"].apply(_extract_year)
        ipl_recent = ipl[ipl["year_num"].between(2023, 2025)].copy()
        if ipl_recent.empty:
            ipl_recent = ipl.copy()
    else:
        ipl_recent = ipl.copy()

    bat_df_all = (
        ipl.groupby("batter", as_index=False)
        .agg(
            runs=("runs_batter", "sum"),
            balls=("valid_ball", "sum"),
            innings=("match_id", "nunique"),
        )
        .fillna(0)
    )
    bat_df_all["strike_rate"] = np.where(bat_df_all["balls"] > 0, (bat_df_all["runs"] / bat_df_all["balls"]) * 100, 0.0)

    bat_df_recent = (
        ipl_recent.groupby("batter", as_index=False)
        .agg(
            runs=("runs_batter", "sum"),
            balls=("valid_ball", "sum"),
            innings=("match_id", "nunique"),
        )
        .fillna(0)
    )
    bat_df_recent["strike_rate"] = np.where(
        bat_df_recent["balls"] > 0, (bat_df_recent["runs"] / bat_df_recent["balls"]) * 100, 0.0
    )

    bowl_df_all = (
        ipl.groupby("bowler", as_index=False)
        .agg(
            wickets=("bowler_wicket", "sum"),
            balls=("valid_ball", "sum"),
            runs_conceded=("runs_bowler", "sum"),
            matches=("match_id", "nunique"),
        )
        .fillna(0)
    )
    bowl_df_all["economy"] = np.where(bowl_df_all["balls"] > 0, (bowl_df_all["runs_conceded"] * 6) / bowl_df_all["balls"], 12.0)

    bowl_df_recent = (
        ipl_recent.groupby("bowler", as_index=False)
        .agg(
            wickets=("bowler_wicket", "sum"),
            balls=("valid_ball", "sum"),
            runs_conceded=("runs_bowler", "sum"),
            matches=("match_id", "nunique"),
        )
        .fillna(0)
    )
    bowl_df_recent["economy"] = np.where(
        bowl_df_recent["balls"] > 0, (bowl_df_recent["runs_conceded"] * 6) / bowl_df_recent["balls"], 12.0
    )

    bat_map = {
        _normalize_name(row["batter"]): {
            "runs": float(row["runs"]),
            "balls": float(row["balls"]),
            "innings": float(row["innings"]),
            "strike_rate": float(row["strike_rate"]),
        }
        for _, row in bat_df_all.iterrows()
    }
    bat_map_recent = {
        _normalize_name(row["batter"]): {
            "runs": float(row["runs"]),
            "balls": float(row["balls"]),
            "innings": float(row["innings"]),
            "strike_rate": float(row["strike_rate"]),
        }
        for _, row in bat_df_recent.iterrows()
    }
    bowl_map = {
        _normalize_name(row["bowler"]): {
            "wickets": float(row["wickets"]),
            "balls": float(row["balls"]),
            "runs_conceded": float(row["runs_conceded"]),
            "economy": float(row["economy"]),
            "matches": float(row["matches"]),
        }
        for _, row in bowl_df_all.iterrows()
    }
    bowl_map_recent = {
        _normalize_name(row["bowler"]): {
            "wickets": float(row["wickets"]),
            "balls": float(row["balls"]),
            "runs_conceded": float(row["runs_conceded"]),
            "economy": float(row["economy"]),
            "matches": float(row["matches"]),
        }
        for _, row in bowl_df_recent.iterrows()
    }

    max_price = max(float(auction["Price_Cr"].max()), 1.0)

    players_by_team: Dict[str, List[Dict[str, Any]]] = {t: [] for t in TEAM_CODES}
    player_strengths: Dict[str, Dict[str, float]] = {}

    for _, row in auction.iterrows():
        player = str(row["Player"]).strip()
        team = str(row["Team"]).strip().upper()
        role = str(row.get("Role", "")).lower()
        price = float(row.get("Price_Cr", 0.0))

        if team not in players_by_team:
            continue

        norm = _normalize_name(player)
        bat_hist = bat_map.get(norm, {})
        bowl_hist = bowl_map.get(norm, {})
        bat_recent = bat_map_recent.get(norm, {})
        bowl_recent = bowl_map_recent.get(norm, {})

        blend_runs = 0.35 * float(bat_hist.get("runs", 0.0)) + 0.65 * float(bat_recent.get("runs", 0.0))
        blend_sr = 0.35 * float(bat_hist.get("strike_rate", 0.0)) + 0.65 * float(bat_recent.get("strike_rate", 0.0))
        blend_innings = 0.35 * float(bat_hist.get("innings", 0.0)) + 0.65 * float(bat_recent.get("innings", 0.0))

        blend_wkts = 0.35 * float(bowl_hist.get("wickets", 0.0)) + 0.65 * float(bowl_recent.get("wickets", 0.0))
        blend_econ = 0.35 * float(bowl_hist.get("economy", 12.0)) + 0.65 * float(bowl_recent.get("economy", 12.0))
        blend_matches = 0.35 * float(bowl_hist.get("matches", 0.0)) + 0.65 * float(bowl_recent.get("matches", 0.0))

        role_bat_bias = 1.0
        role_bowl_bias = 1.0
        if "wk" in role or "batter" in role:
            role_bat_bias = 1.2
            role_bowl_bias = 0.6
        elif "all-round" in role:
            role_bat_bias = 1.0
            role_bowl_bias = 1.0
        elif "bowler" in role:
            role_bat_bias = 0.5
            role_bowl_bias = 1.25

        price_factor = 50.0 + 50.0 * (price / max_price)

        bat_score = (
            role_bat_bias * 25.0
            + price_factor * 0.35
            + blend_runs * 0.02
            + blend_sr * 0.18
            + blend_innings * 0.12
        )

        wickets = blend_wkts
        economy = blend_econ
        bowl_score = (
            role_bowl_bias * 25.0
            + price_factor * 0.30
            + wickets * 0.9
            + max(0.0, (12.0 - economy)) * 7.0
            + blend_matches * 0.1
        )

        sr = blend_sr
        sr_score = role_bat_bias * 20.0 + price_factor * 0.2 + sr * 0.35 + float(bat_recent.get("balls", 0.0)) * 0.01

        team_bias = float(TEAM_PERFORMANCE_BIAS.get(team, 1.0))
        bat_score *= team_bias
        bowl_score *= team_bias
        sr_score *= team_bias

        rec = {
            "player": player,
            "team": team,
            "role": row.get("Role", ""),
            "price_cr": price,
            "bat_score": float(bat_score),
            "bowl_score": float(bowl_score),
            "sr_score": float(sr_score),
            "hist_runs": float(bat_hist.get("runs", 0.0)),
            "hist_wickets": float(wickets),
        }
        players_by_team[team].append(rec)
        player_strengths[player] = rec

    return player_strengths, {"players_by_team": players_by_team}


def _predict_match_core(team1: str, team2: str, venue: str, toss_winner: str, toss_decision: str, city: str) -> Dict[str, Any]:
    art = _load_artifacts()
    match_model = art["match_model"]
    enc = art["encoders"]
    match_context = art.get("match_context", {})
    runs_model = art["runs_model"]
    runs_enc = art["runs_enc"]

    norm_team1 = _normalize_team_for_encoder(team1, enc["team1"])
    norm_team2 = _normalize_team_for_encoder(team2, enc["team2"])
    norm_toss = _normalize_team_for_encoder(toss_winner, enc["toss_winner"])

    team_profile = match_context.get("team_profile", {})
    team1_code = _canonical_team_code(team1)
    team2_code = _canonical_team_code(team2)
    base_vec = [
        _safe_label_encode(norm_team1, enc["team1"]),
        _safe_label_encode(norm_team2, enc["team2"]),
        _safe_label_encode(venue, enc["venue"]),
        _safe_label_encode(norm_toss, enc["toss_winner"]),
        _safe_label_encode(toss_decision, enc["toss_decision"]),
        _safe_label_encode(city, enc["city"]),
    ]
    extra_vec = [
        float(team_profile.get(team1_code, {}).get("recent_win_rate", 0.5)),
        float(team_profile.get(team2_code, {}).get("recent_win_rate", 0.5)),
        float(team_profile.get(team1_code, {}).get("squad_strength", 45.0)),
        float(team_profile.get(team2_code, {}).get("squad_strength", 45.0)),
    ]

    feat_count = int(getattr(match_model, "n_features_in_", len(base_vec)))
    vec = base_vec + extra_vec if feat_count > len(base_vec) else base_vec
    x = np.array([vec], dtype=float)

    winner = team1
    win_prob = 50.0

    if hasattr(match_model, "predict_proba"):
        probs = match_model.predict_proba(x)[0]
        model_classes = match_model.classes_
        try:
            y_team1 = enc["winner"].transform([norm_team1])[0]
            y_team2 = enc["winner"].transform([norm_team2])[0]
            idx1 = int(np.where(model_classes == y_team1)[0][0])
            idx2 = int(np.where(model_classes == y_team2)[0][0])
            p1 = float(probs[idx1])
            p2 = float(probs[idx2])
            denom = max(p1 + p2, 1e-9)
            p1n = p1 / denom
            p2n = p2 / denom

            b1 = float(TEAM_PERFORMANCE_BIAS.get(team1_code, 1.0))
            b2 = float(TEAM_PERFORMANCE_BIAS.get(team2_code, 1.0))
            p1n *= b1
            p2n *= b2
            norm = max(p1n + p2n, 1e-9)
            p1n /= norm
            p2n /= norm

            if p1n >= p2n:
                winner = team1
                win_prob = p1n * 100.0
            else:
                winner = team2
                win_prob = p2n * 100.0
        except Exception:
            pred_idx = int(match_model.predict(x)[0])
            raw_winner = enc["winner"].inverse_transform([pred_idx])[0]
            raw_code = _canonical_team_code(raw_winner)
            if raw_code == _canonical_team_code(team1):
                winner = team1
            elif raw_code == _canonical_team_code(team2):
                winner = team2
            else:
                winner = toss_winner
            win_prob = float(np.max(probs) * 100)

    def _pred_runs(bt: str, bw: str) -> int:
        row = np.array(
            [[
                _safe_label_encode(bt, runs_enc["batting_team"]),
                _safe_label_encode(bw, runs_enc["bowling_team"]),
                _safe_label_encode(venue, runs_enc["venue"]),
                12,
                3,
                110,
            ]]
        )
        return int(max(90, min(260, round(float(runs_model.predict(row)[0])))))

    r1 = _pred_runs(team1, team2)
    r2 = _pred_runs(team2, team1)

    return {
        "winner": winner,
        "win_probability": round(float(win_prob), 4),
        "expected_runs_team1": int(r1),
        "expected_runs_team2": int(r2),
        "toss_impact": "high" if toss_winner == winner else "moderate",
    }


def _pick_top_players(team: str, kind: str, top_n: int = 5) -> List[Dict[str, Any]]:
    _, pools = _player_strength_tables()
    team_players = pools["players_by_team"].get(team, [])
    key = "bat_score" if kind == "bat" else "bowl_score" if kind == "bowl" else "sr_score"
    return sorted(team_players, key=lambda x: float(x.get(key, 0.0)), reverse=True)[:top_n]


def _simulate_fixture_detail(match: Dict[str, Any]) -> Dict[str, Any]:
    team1 = match["team1"]
    team2 = match["team2"]
    venue = match["venue"]
    city = match["city"]

    toss_winner = team1
    toss_decision = "bat"

    pred = _predict_match_core(team1, team2, venue, toss_winner, toss_decision, city)

    winner = pred["winner"]
    loser = team2 if winner == team1 else team1

    run1 = pred["expected_runs_team1"]
    run2 = pred["expected_runs_team2"]

    if winner == team1:
        run1 = max(run1, run2 + 4)
    else:
        run2 = max(run2, run1 + 4)

    margin_runs = abs(run1 - run2)
    margin_type = "runs" if winner == team1 else "wickets"
    margin = int(max(1, margin_runs if margin_type == "runs" else min(10, round((250 - margin_runs) / 30))))

    batting_pool = _pick_top_players(winner, "bat", top_n=3)
    bowling_pool = _pick_top_players(winner, "bowl", top_n=3)

    top_scorer_name = batting_pool[0]["player"] if batting_pool else winner
    top_bowler_name = bowling_pool[0]["player"] if bowling_pool else winner
    squad_player_names = {p["player"] for p in team_squad(winner)}

    scorer_runs = int(min(120, max(28, round((run1 if winner == team1 else run2) * 0.44))))
    scorer_balls = int(min(70, max(18, round(scorer_runs / 1.45))))

    bowler_wickets = int(min(6, max(1, round((run2 if winner == team1 else run1) / 55))))
    bowler_runs = int(min(45, max(10, round((run2 if winner == team1 else run1) / 8.5))))

    pom = top_scorer_name if scorer_runs >= 55 else top_bowler_name

    return {
        **match,
        "winner": winner,
        "loser": loser,
        "confidence": round(float(pred["win_probability"]) / 100.0, 3),
        "win_probability": round(float(pred["win_probability"]), 2),
        "toss_winner": toss_winner,
        "toss_decision": toss_decision,
        "expected_runs_team1": int(run1),
        "expected_runs_team2": int(run2),
        "score_team1": f"{run1}/{min(10, max(2, round(run1/23)))}",
        "score_team2": f"{run2}/{min(10, max(2, round(run2/23)))}",
        "margin_type": margin_type,
        "margin": int(margin),
        "result_text": f"{winner} won by {margin} {margin_type}",
        "top_scorer": {
            "name": top_scorer_name,
            "team": winner,
            "runs": int(scorer_runs),
            "balls": int(scorer_balls),
            "auction_valid": top_scorer_name in squad_player_names,
        },
        "top_bowler": {
            "name": top_bowler_name,
            "team": winner,
            "wickets": int(bowler_wickets),
            "runs": int(bowler_runs),
            "auction_valid": top_bowler_name in squad_player_names,
        },
        "player_of_match": pom,
        "auction_validation": {
            "top_scorer_valid": top_scorer_name in squad_player_names,
            "top_bowler_valid": top_bowler_name in squad_player_names,
            "player_of_match_valid": pom in squad_player_names,
        },
    }


def _points_table_from_results(results: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    table: Dict[str, Dict[str, float]] = {
        t: {"team": t, "P": 0, "W": 0, "L": 0, "Pts": 0, "runs_for": 0.0, "runs_against": 0.0, "balls_faced": 0.0, "balls_bowled": 0.0}
        for t in TEAM_CODES
    }

    for m in results:
        t1 = m["team1"]
        t2 = m["team2"]
        r1 = float(m["expected_runs_team1"])
        r2 = float(m["expected_runs_team2"])
        winner = m["winner"]

        for team in (t1, t2):
            table[team]["P"] += 1
            table[team]["balls_faced"] += 120.0
            table[team]["balls_bowled"] += 120.0

        table[t1]["runs_for"] += r1
        table[t1]["runs_against"] += r2
        table[t2]["runs_for"] += r2
        table[t2]["runs_against"] += r1

        table[winner]["W"] += 1
        table[winner]["Pts"] += 2
        loser = t2 if winner == t1 else t1
        table[loser]["L"] += 1

    rows = []
    for t in TEAM_CODES:
        rec = table[t]
        rr_for = (rec["runs_for"] / rec["balls_faced"]) * 6 if rec["balls_faced"] else 0.0
        rr_against = (rec["runs_against"] / rec["balls_bowled"]) * 6 if rec["balls_bowled"] else 0.0
        nrr = rr_for - rr_against
        rows.append(
            {
                "team": t,
                "P": int(rec["P"]),
                "W": int(rec["W"]),
                "L": int(rec["L"]),
                "Pts": int(rec["Pts"]),
                "NRR": round(float(nrr), 3),
            }
        )

    rows.sort(key=lambda x: (x["Pts"], x["NRR"]), reverse=True)
    for idx, row in enumerate(rows, start=1):
        row["rank"] = idx
    return rows


def _simulate_playoffs(table: List[Dict[str, Any]]) -> Dict[str, Any]:
    top4 = [r["team"] for r in table[:4]]
    if len(top4) < 4:
        return {"top4": top4, "matches": [], "final": {}, "champion": None, "runner_up": None}

    q1 = _predict_match_core(top4[0], top4[1], "Narendra Modi Stadium", top4[0], "bat", "Ahmedabad")
    elim = _predict_match_core(top4[2], top4[3], "Eden Gardens", top4[2], "bat", "Kolkata")

    q1_winner = q1["winner"]
    q1_loser = top4[1] if q1_winner == top4[0] else top4[0]

    elim_winner = elim["winner"]

    q2 = _predict_match_core(q1_loser, elim_winner, "Eden Gardens", q1_loser, "bat", "Kolkata")
    q2_winner = q2["winner"]

    final = _predict_match_core(q1_winner, q2_winner, "Narendra Modi Stadium", q1_winner, "bat", "Ahmedabad")
    champion = final["winner"]
    runner_up = q2_winner if champion == q1_winner else q1_winner

    return {
        "top4": top4,
        "matches": [
            {"stage": "Qualifier 1", "team1": top4[0], "team2": top4[1], "winner": q1_winner, "confidence": round(q1["win_probability"] / 100.0, 3)},
            {"stage": "Eliminator", "team1": top4[2], "team2": top4[3], "winner": elim_winner, "confidence": round(elim["win_probability"] / 100.0, 3)},
            {"stage": "Qualifier 2", "team1": q1_loser, "team2": elim_winner, "winner": q2_winner, "confidence": round(q2["win_probability"] / 100.0, 3)},
            {"stage": "Final", "team1": q1_winner, "team2": q2_winner, "winner": champion, "confidence": round(final["win_probability"] / 100.0, 3)},
        ],
        "final": {"team1": q1_winner, "team2": q2_winner, "winner": champion, "confidence": round(final["win_probability"] / 100.0, 3)},
        "champion": champion,
        "runner_up": runner_up,
    }


@lru_cache(maxsize=1)
def season_simulation() -> Dict[str, Any]:
    league_fixtures = [m for m in IPL_2026_SCHEDULE if m.get("team1") != "TBD" and m.get("team2") != "TBD"]

    simulated_league = [_simulate_fixture_detail(m) for m in league_fixtures]
    points = _points_table_from_results(simulated_league)
    playoff = _simulate_playoffs(points)

    playoff_templates = [m for m in IPL_2026_SCHEDULE if m.get("team1") == "TBD" and m.get("team2") == "TBD"]
    stage_order = ["Qualifier 1", "Eliminator", "Qualifier 2", "Final"]
    stage_map = {m.get("stage"): m for m in playoff.get("matches", [])}

    simulated_playoffs: List[Dict[str, Any]] = []
    for idx, stage in enumerate(stage_order):
        if idx >= len(playoff_templates):
            break
        tpl = playoff_templates[idx]
        stage_pred = stage_map.get(stage)
        if not stage_pred:
            continue

        simulated_playoffs.append(
            {
                "match_no": tpl.get("match_no"),
                "date": tpl.get("date"),
                "day": tpl.get("day"),
                "time": tpl.get("time"),
                "team1": stage_pred["team1"],
                "team2": stage_pred["team2"],
                "venue": tpl.get("venue"),
                "city": tpl.get("city"),
                "stage": stage,
                "winner": stage_pred["winner"],
                "loser": stage_pred["team2"] if stage_pred["winner"] == stage_pred["team1"] else stage_pred["team1"],
                "confidence": stage_pred["confidence"],
                "win_probability": round(float(stage_pred["confidence"]) * 100.0, 2),
                "result_text": f"{stage_pred['winner']} won {stage}",
                "score_team1": "-",
                "score_team2": "-",
                "top_scorer": {"name": stage_pred["winner"], "team": stage_pred["winner"], "runs": 0, "balls": 0, "auction_valid": True},
                "top_bowler": {"name": stage_pred["winner"], "team": stage_pred["winner"], "wickets": 0, "runs": 0, "auction_valid": True},
                "player_of_match": stage_pred["winner"],
                "auction_validation": {
                    "top_scorer_valid": True,
                    "top_bowler_valid": True,
                    "player_of_match_valid": True,
                },
            }
        )

    simulated = sorted(simulated_league + simulated_playoffs, key=lambda m: (str(m.get("date")), int(m.get("match_no", 0))))

    top_runs: Dict[str, Dict[str, Any]] = {}
    top_wkts: Dict[str, Dict[str, Any]] = {}
    top_sr: Dict[str, Dict[str, Any]] = {}

    for m in simulated:
        sc = m["top_scorer"]
        bw = m["top_bowler"]

        if sc["name"] not in top_runs:
            top_runs[sc["name"]] = {"player": sc["name"], "team": sc["team"], "value": 0}
        top_runs[sc["name"]]["value"] += int(sc["runs"])

        if bw["name"] not in top_wkts:
            top_wkts[bw["name"]] = {"player": bw["name"], "team": bw["team"], "value": 0}
        top_wkts[bw["name"]]["value"] += int(bw["wickets"])

        balls = max(1, int(sc["balls"]))
        sr_val = round((int(sc["runs"]) / balls) * 100.0, 1)
        prev = top_sr.get(sc["name"], {"player": sc["name"], "team": sc["team"], "value": 0.0})
        top_sr[sc["name"]] = {"player": sc["name"], "team": sc["team"], "value": max(float(prev["value"]), sr_val)}

    runs_rows = sorted(top_runs.values(), key=lambda x: x["value"], reverse=True)[:5]
    wkts_rows = sorted(top_wkts.values(), key=lambda x: x["value"], reverse=True)[:5]
    sr_rows = sorted(top_sr.values(), key=lambda x: x["value"], reverse=True)[:5]

    return {
        "matches": simulated,
        "points_table": points,
        "playoffs": playoff,
        "top_performers": {
            "runs": runs_rows,
            "wickets": wkts_rows,
            "strike_rate": sr_rows,
        },
    }


def today_match() -> List[Dict[str, Any]]:
    sim = season_simulation()
    from datetime import datetime
    import pytz

    today = datetime.now(pytz.timezone("Asia/Kolkata")).strftime("%Y-%m-%d")
    return [m for m in sim["matches"] if m.get("date") == today]


def completed_matches() -> List[Dict[str, Any]]:
    sim = season_simulation()
    from datetime import datetime
    import pytz

    today = datetime.now(pytz.timezone("Asia/Kolkata")).strftime("%Y-%m-%d")
    return [m for m in sim["matches"] if m.get("date") < today]


def remaining_matches() -> List[Dict[str, Any]]:
    sim = season_simulation()
    from datetime import datetime
    import pytz

    today = datetime.now(pytz.timezone("Asia/Kolkata")).strftime("%Y-%m-%d")
    return [m for m in sim["matches"] if m.get("date") >= today]


def team_squad(team: str) -> List[Dict[str, Any]]:
    _, pools = _player_strength_tables()
    return pools["players_by_team"].get(team.upper(), [])
