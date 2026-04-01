from datetime import datetime
from typing import Any, Dict

import pandas as pd
import pytz
from flask import Flask, jsonify, request
from flask_cors import CORS

from utils.model_simulation import (
    _predict_match_core,
    completed_matches,
    remaining_matches,
    season_simulation,
    team_squad,
    today_match,
)
from utils.schedule import TEAM_CODES

app = Flask(__name__)
CORS(app)


def _india_today_str() -> str:
    return datetime.now(pytz.timezone("Asia/Kolkata")).strftime("%Y-%m-%d")


@app.route("/api/today-matches", methods=["GET"])
def today_matches():
    try:
        matches = today_match()
        return jsonify({"date": _india_today_str(), "matches": matches})
    except FileNotFoundError:
        return jsonify({"error": "Model files missing. Run backend/model/train_model.py first."}), 500
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/schedule", methods=["GET"])
def full_schedule():
    try:
        sim = season_simulation()
        rows = sim["matches"]
        return jsonify({"count": len(rows), "matches": rows})
    except FileNotFoundError:
        return jsonify({"error": "Model files missing. Run backend/model/train_model.py first."}), 500
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/results", methods=["GET"])
def results():
    try:
        rows = completed_matches()
        sim = season_simulation()
        yesterday = None
        if rows:
            target = (
                datetime.now(pytz.timezone("Asia/Kolkata")).date()
                - pd.Timedelta(days=1)
            ).strftime("%Y-%m-%d")
            yesterday = next((m for m in rows if m.get("date") == target), None)

        return jsonify(
            {
                "count": len(rows),
                "matches": rows,
                "yesterday_match": yesterday,
                "top_performers": sim.get("top_performers", {}),
            }
        )
    except FileNotFoundError:
        return jsonify({"error": "Model files missing. Run backend/model/train_model.py first."}), 500
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/predict-match", methods=["POST"])
def predict_match():
    try:
        payload = request.get_json(force=True)
        required = ["team1", "team2", "venue", "toss_winner", "toss_decision"]
        missing = [k for k in required if k not in payload]
        if missing:
            return jsonify({"error": f"Missing fields: {missing}"}), 400

        city = payload.get("city") or "Unknown"

        pred = _predict_match_core(
            team1=str(payload["team1"]).upper(),
            team2=str(payload["team2"]).upper(),
            venue=str(payload["venue"]),
            toss_winner=str(payload["toss_winner"]).upper(),
            toss_decision=str(payload["toss_decision"]).lower(),
            city=city,
        )

        return jsonify(
            {
                "predicted_winner": pred["winner"],
                "win_probability": round(float(pred["win_probability"]), 2),
                "toss_impact": pred["toss_impact"],
                "expected_runs_team1": int(pred["expected_runs_team1"]),
                "expected_runs_team2": int(pred["expected_runs_team2"]),
            }
        )
    except FileNotFoundError:
        return jsonify({"error": "Model files missing. Run backend/model/train_model.py first."}), 500
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/playoffs", methods=["GET"])
def playoffs():
    try:
        sim = season_simulation()
        table = sim["points_table"]

        teams = []
        total = max(1, len(table))
        for row in table:
            rank = row["rank"]
            # Rank-based probability derived from full season simulation table.
            qualify_prob = max(1.0, min(99.0, 110.0 - (rank * (100.0 / total))))
            if rank <= 4:
                status = "QUALIFY"
                qualify_prob = max(qualify_prob, 80.0)
            elif rank <= 6:
                status = "DANGER"
            else:
                status = "ELIMINATED"
                qualify_prob = min(qualify_prob, 35.0)

            teams.append(
                {
                    "team": row["team"],
                    "qualify_probability": round(float(qualify_prob), 2),
                    "current_points": int(row["Pts"]),
                    "nrr": round(float(row["NRR"]), 3),
                    "status": status,
                    "P": int(row["P"]),
                    "W": int(row["W"]),
                    "L": int(row["L"]),
                    "rank": int(rank),
                }
            )

        return jsonify(
            {
                "teams": teams,
                "points_table": table,
                "playoff_simulation": sim.get("playoffs", {}),
                "season_matches": sim.get("matches", []),
            }
        )
    except FileNotFoundError:
        return jsonify({"error": "Model files missing. Run backend/model/train_model.py first."}), 500
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/trophy", methods=["GET"])
def trophy():
    try:
        sim = season_simulation()
        points = sim["points_table"]
        playoffs_obj = sim["playoffs"]

        champion = playoffs_obj.get("champion")
        runner_up = playoffs_obj.get("runner_up")

        max_pts = max([r["Pts"] for r in points] + [1])
        max_nrr = max([r["NRR"] for r in points] + [0.1])

        all_rows = []
        for row in points:
            team = row["team"]
            squad = team_squad(team)
            avg_price = sum(float(p.get("price_cr", 0.0)) for p in squad) / max(1, len(squad))
            squad_strength = min(100.0, avg_price * 4.5)
            top_batter = max(squad, key=lambda p: float(p.get("bat_score", 0.0)), default=None)
            top_bowler = max(squad, key=lambda p: float(p.get("bowl_score", 0.0)), default=None)

            season_component = (row["Pts"] / max_pts) * 65.0
            nrr_component = ((row["NRR"] / max_nrr) if max_nrr else 0.0) * 20.0
            trophy_prob = max(1.0, season_component + nrr_component + (squad_strength * 0.15))

            if team == champion:
                trophy_prob += 8.0
            elif team == runner_up:
                trophy_prob += 3.0

            all_rows.append(
                {
                    "team": team,
                    "trophy_probability": round(float(trophy_prob), 2),
                    "rank": row["rank"],
                    "points": row["Pts"],
                    "nrr": row["NRR"],
                    "squad_strength_component": round(float(squad_strength), 2),
                    "batting_rating": round(float(sum(p.get("bat_score", 0.0) for p in squad) / max(1, len(squad))), 2),
                    "bowling_rating": round(float(sum(p.get("bowl_score", 0.0) for p in squad) / max(1, len(squad))), 2),
                    "key_player": top_batter["player"] if top_batter else team,
                    "key_bowler": top_bowler["player"] if top_bowler else team,
                    "squad": squad,
                }
            )

        total_prob = sum(x["trophy_probability"] for x in all_rows) or 1.0
        for row in all_rows:
            row["trophy_probability"] = round((row["trophy_probability"] / total_prob) * 100.0, 2)

        all_rows.sort(key=lambda x: x["trophy_probability"], reverse=True)
        return jsonify(
            {
                "predicted_champion": champion,
                "runner_up": runner_up,
                "top_3": all_rows[:3],
                "all_teams": all_rows,
                "playoff_simulation": playoffs_obj,
            }
        )
    except FileNotFoundError:
        return jsonify({"error": "Model files missing. Run backend/model/train_model.py first."}), 500
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/team-squad/<team>", methods=["GET"])
def team_squad_view(team: str):
    try:
        code = str(team).upper()
        if code not in TEAM_CODES:
            return jsonify({"error": f"Unknown team: {code}"}), 404

        squad = team_squad(code)
        bat_leader = max(squad, key=lambda p: float(p.get("bat_score", 0.0)), default=None)
        bowl_leader = max(squad, key=lambda p: float(p.get("bowl_score", 0.0)), default=None)

        return jsonify(
            {
                "team": code,
                "squad_size": len(squad),
                "key_player": bat_leader["player"] if bat_leader else None,
                "key_bowler": bowl_leader["player"] if bowl_leader else None,
                "players": squad,
            }
        )
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/team-stats/<team>", methods=["GET"])
def team_stats(team: str):
    try:
        code = str(team).upper()
        if code not in TEAM_CODES:
            return jsonify({"error": f"Unknown team: {code}"}), 404

        squad = team_squad(code)
        sim = season_simulation()
        row = next((r for r in sim["points_table"] if r["team"] == code), None)
        if not row:
            return jsonify({"error": f"Team not found in simulation: {code}"}), 404

        wins = int(row["W"])
        played = int(row["P"])
        win_pct = round((wins / played) * 100.0, 2) if played else 0.0

        return jsonify(
            {
                "team": code,
                "matches_played": played,
                "wins": wins,
                "losses": int(row["L"]),
                "win_percentage": win_pct,
                "points": int(row["Pts"]),
                "nrr": float(row["NRR"]),
                "squad_size": len(squad),
            }
        )
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/api/season-simulation", methods=["GET"])
def season_simulation_view():
    try:
        sim = season_simulation()
        return jsonify(
            {
                "count": len(sim.get("matches", [])),
                "matches": sim.get("matches", []),
                "points_table": sim.get("points_table", []),
                "playoffs": sim.get("playoffs", {}),
            }
        )
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/", methods=["GET"])
def health():
    return jsonify({"message": "IPL 2026 Prediction API is running", "port": 5000})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
