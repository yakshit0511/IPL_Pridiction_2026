import os
import json
from typing import Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder

try:
    from xgboost import XGBClassifier, XGBRegressor
except Exception as exc:
    raise RuntimeError(
        "xgboost is required for training. Install dependencies from backend/requirements.txt"
    ) from exc

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")
MODEL_DIR = os.path.join(BASE_DIR, "model")
os.makedirs(MODEL_DIR, exist_ok=True)

# Team-level bias controls for 2026 projection tuning.
# User requirement: CSK current form should be penalized.
TEAM_PERFORMANCE_BIAS = {
    "CSK": 0.84,
}


def _season_to_year(value) -> int:
    s = str(value)
    if "/" in s:
        s = s.split("/")[0]
    digits = "".join(ch for ch in s if ch.isdigit())
    if len(digits) >= 4:
        return int(digits[:4])
    return 2022


def _recency_weight(year: int) -> float:
    if year >= 2025:
        return 2.2
    if year == 2024:
        return 1.8
    if year == 2023:
        return 1.5
    if year == 2022:
        return 1.1
    return 0.7


def _load_auction_df() -> pd.DataFrame:
    path = os.path.join(DATA_DIR, "IPL_Mini_Auction_2026.csv")
    if not os.path.exists(path):
        raise FileNotFoundError("IPL_Mini_Auction_2026.csv not found in backend/data")
    df = pd.read_csv(path)
    return df


def _build_team_strength_profile(matches_df: pd.DataFrame) -> Dict[str, Dict[str, float]]:
    auction = _load_auction_df().copy()
    auction["Team"] = auction["Team"].astype(str).str.upper().str.strip()
    auction["Price_Cr"] = pd.to_numeric(auction["Price_Cr"], errors="coerce").fillna(0.0)

    if "season" in matches_df.columns:
        tmp = matches_df.copy()
        tmp["season_year"] = tmp["season"].apply(_season_to_year)
    elif "date" in matches_df.columns:
        tmp = matches_df.copy()
        tmp["season_year"] = pd.to_datetime(tmp["date"], errors="coerce").dt.year.fillna(2022).astype(int)
    else:
        tmp = matches_df.copy()
        tmp["season_year"] = 2022

    recent = tmp[tmp["season_year"].between(2023, 2025)].copy()
    if recent.empty:
        recent = tmp.copy()

    wins = recent["winner"].value_counts()
    played = recent["team1"].value_counts().add(recent["team2"].value_counts(), fill_value=0)

    role_factor = (
        auction.assign(
            role_weight=np.where(
                auction["Role"].astype(str).str.contains("All-Rounder", case=False, na=False),
                1.25,
                np.where(
                    auction["Role"].astype(str).str.contains("WK|Batter", case=False, na=False),
                    1.12,
                    1.08,
                ),
            )
        )
        .groupby("Team", as_index=False)
        .agg(
            avg_price=("Price_Cr", "mean"),
            top3_price=("Price_Cr", lambda s: float(np.sort(s.values)[-3:].sum()) if len(s) else 0.0),
            role_power=("role_weight", "mean"),
            squad_size=("Player", "count"),
        )
    )

    out: Dict[str, Dict[str, float]] = {}
    for _, row in role_factor.iterrows():
        team = str(row["Team"]).upper()
        p = float(played.get(team, 0.0))
        w = float(wins.get(team, 0.0))
        recent_wr = (w / p) if p > 0 else 0.5
        strength = (
            recent_wr * 55.0
            + float(row["avg_price"]) * 1.8
            + float(row["top3_price"]) * 0.35
            + float(row["role_power"]) * 12.0
        )
        bias = float(TEAM_PERFORMANCE_BIAS.get(team, 1.0))
        recent_wr = max(0.05, min(0.95, recent_wr * bias))
        strength = max(10.0, strength * bias)
        out[team] = {
            "recent_win_rate": float(recent_wr),
            "squad_strength": float(strength),
        }

    return out


def _load_csv_with_fallback() -> pd.DataFrame:
    """Load a match-level file if present; otherwise derive from IPL.csv."""
    candidates = [
        os.path.join(DATA_DIR, "matches.csv"),
        os.path.join(DATA_DIR, "match.csv"),
        os.path.join(DATA_DIR, "IPL_matches.csv"),
        os.path.join(DATA_DIR, "IPL.csv"),
    ]
    for path in candidates:
        if os.path.exists(path):
            df = pd.read_csv(path)
            return df
    raise FileNotFoundError("No usable matches dataset found in backend/data")


def _derive_match_level_from_ball_df(ball_df: pd.DataFrame) -> pd.DataFrame:
    """Create match-level records from ball-by-ball IPL data."""
    required = [
        "match_id",
        "date",
        "batting_team",
        "bowling_team",
        "toss_winner",
        "toss_decision",
        "venue",
        "city",
        "match_won_by",
    ]
    missing = [col for col in required if col not in ball_df.columns]
    if missing:
        raise ValueError(f"Cannot derive match-level table. Missing columns: {missing}")

    grouped = ball_df.groupby("match_id", as_index=False)

    # First appearance teams in the match are taken as team1/team2 placeholders.
    first_rows = grouped.first()[
        ["match_id", "date", "toss_winner", "toss_decision", "venue", "city", "match_won_by", "season"]
    ]

    teams = ball_df.groupby("match_id")["batting_team"].unique().reset_index(name="teams")
    first_rows = first_rows.merge(teams, on="match_id", how="left")
    first_rows["team1"] = first_rows["teams"].apply(lambda x: x[0] if len(x) > 0 else None)
    first_rows["team2"] = first_rows["teams"].apply(lambda x: x[1] if len(x) > 1 else None)
    first_rows = first_rows.drop(columns=["teams"])
    first_rows = first_rows.rename(columns={"match_won_by": "winner"})

    return first_rows


def _get_matches_df() -> pd.DataFrame:
    raw = _load_csv_with_fallback()
    if {"team1", "team2", "winner"}.issubset(raw.columns):
        return raw

    if "match_id" in raw.columns and "match_won_by" in raw.columns:
        return _derive_match_level_from_ball_df(raw)

    raise ValueError("Could not find or derive match-level columns: team1, team2, winner")


def _get_deliveries_df() -> pd.DataFrame:
    candidates = [
        os.path.join(DATA_DIR, "deliveries.csv"),
        os.path.join(DATA_DIR, "IPL_deliveries.csv"),
        os.path.join(DATA_DIR, "IPL.csv"),
    ]
    for path in candidates:
        if os.path.exists(path):
            df = pd.read_csv(path)
            return df
    raise FileNotFoundError("No usable deliveries dataset found in backend/data")


def _encode_columns(df: pd.DataFrame, cols: List[str]) -> Tuple[pd.DataFrame, Dict[str, LabelEncoder]]:
    encoders: Dict[str, LabelEncoder] = {}
    out = df.copy()
    for col in cols:
        le = LabelEncoder()
        out[col] = le.fit_transform(out[col].astype(str))
        encoders[col] = le
    return out, encoders


def train_match_winner_model() -> float:
    df = _get_matches_df().copy()

    required_cols = ["team1", "team2", "venue", "toss_winner", "toss_decision", "city", "winner"]
    missing = [c for c in required_cols if c not in df.columns]
    if missing:
        raise ValueError(f"Missing columns for match winner model: {missing}")

    if "season" in df.columns:
        df["season_year"] = df["season"].apply(_season_to_year)
    elif "date" in df.columns:
        df["season_year"] = pd.to_datetime(df["date"], errors="coerce").dt.year.fillna(2022).astype(int)
    else:
        df["season_year"] = 2022

    team_profile = _build_team_strength_profile(df)
    df = df[required_cols + ["season_year"]].dropna()

    df["team1_recent_wr"] = df["team1"].astype(str).str.upper().map(lambda t: team_profile.get(t, {}).get("recent_win_rate", 0.5))
    df["team2_recent_wr"] = df["team2"].astype(str).str.upper().map(lambda t: team_profile.get(t, {}).get("recent_win_rate", 0.5))
    df["team1_strength"] = df["team1"].astype(str).str.upper().map(lambda t: team_profile.get(t, {}).get("squad_strength", 45.0))
    df["team2_strength"] = df["team2"].astype(str).str.upper().map(lambda t: team_profile.get(t, {}).get("squad_strength", 45.0))

    sample_weights = df["season_year"].map(_recency_weight).astype(float)

    df, encoders = _encode_columns(
        df,
        ["team1", "team2", "venue", "toss_winner", "toss_decision", "city", "winner"],
    )

    feature_cols = [
        "team1",
        "team2",
        "venue",
        "toss_winner",
        "toss_decision",
        "city",
        "team1_recent_wr",
        "team2_recent_wr",
        "team1_strength",
        "team2_strength",
    ]
    X = df[feature_cols]
    y = df["winner"]

    idx = np.arange(len(df))
    train_idx, test_idx = train_test_split(idx, test_size=0.2, random_state=42, stratify=y)
    X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
    y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]
    w_train = sample_weights.iloc[train_idx]

    rf = RandomForestClassifier(n_estimators=300, random_state=42)
    rf.fit(X_train, y_train, sample_weight=w_train)
    rf_acc = accuracy_score(y_test, rf.predict(X_test))

    xgb = XGBClassifier(
        n_estimators=400,
        max_depth=6,
        learning_rate=0.05,
        subsample=0.9,
        colsample_bytree=0.9,
        random_state=42,
        eval_metric="mlogloss",
    )
    xgb.fit(X_train, y_train, sample_weight=w_train)
    xgb_acc = accuracy_score(y_test, xgb.predict(X_test))

    best_model = rf if rf_acc >= xgb_acc else xgb
    best_acc = max(rf_acc, xgb_acc)

    joblib.dump(best_model, os.path.join(MODEL_DIR, "match_winner.pkl"))
    joblib.dump(encoders, os.path.join(MODEL_DIR, "label_encoders.pkl"))
    joblib.dump(
        {
            "features": feature_cols,
            "team_profile": team_profile,
        },
        os.path.join(MODEL_DIR, "match_context.pkl"),
    )

    print(f"[OK] Match winner model trained. RF={rf_acc:.4f}, XGB={xgb_acc:.4f}, saved=match_winner.pkl")
    return best_acc


def _build_runs_training_frame(deliveries: pd.DataFrame) -> pd.DataFrame:
    needed = ["match_id", "batting_team", "bowling_team", "venue", "over", "team_wicket", "runs_total", "season"]
    missing = [c for c in needed if c not in deliveries.columns]
    if missing:
        raise ValueError(f"Missing columns for runs predictor: {missing}")

    df = deliveries[needed].copy()
    df = df.dropna()

    # Current cumulative score within each innings proxy by match + batting team.
    df["current_score"] = df.groupby(["match_id", "batting_team"])["runs_total"].cumsum()
    df["wickets_fallen"] = df.groupby(["match_id", "batting_team"])["team_wicket"].cummax()

    # Total innings runs target for each row.
    total_runs = (
        df.groupby(["match_id", "batting_team"], as_index=False)["runs_total"]
        .sum()
        .rename(columns={"runs_total": "total_runs"})
    )

    df = df.merge(total_runs, on=["match_id", "batting_team"], how="left")

    df["season_year"] = df["season"].apply(_season_to_year)
    return df[["batting_team", "bowling_team", "venue", "over", "wickets_fallen", "current_score", "total_runs", "season_year"]]


def train_runs_predictor() -> Dict[str, float]:
    deliveries = _get_deliveries_df()
    df = _build_runs_training_frame(deliveries)

    cat_cols = ["batting_team", "bowling_team", "venue"]
    df_enc, encoders = _encode_columns(df, cat_cols)

    X = df_enc[["batting_team", "bowling_team", "venue", "over", "wickets_fallen", "current_score"]]
    y = df_enc["total_runs"]
    sample_weights = df_enc["season_year"].map(_recency_weight).astype(float)

    idx = np.arange(len(df_enc))
    train_idx, test_idx = train_test_split(idx, test_size=0.2, random_state=42)
    X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
    y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]
    w_train = sample_weights.iloc[train_idx]

    model = XGBRegressor(
        n_estimators=400,
        max_depth=6,
        learning_rate=0.05,
        subsample=0.9,
        colsample_bytree=0.9,
        random_state=42,
    )
    model.fit(X_train, y_train, sample_weight=w_train)

    preds = model.predict(X_test)
    mae = mean_absolute_error(y_test, preds)
    r2 = r2_score(y_test, preds)

    artifact = {
        "model": model,
        "encoders": encoders,
        "features": ["batting_team", "bowling_team", "venue", "over", "wickets_fallen", "current_score"],
    }
    joblib.dump(artifact, os.path.join(MODEL_DIR, "runs_predictor.pkl"))

    print(f"[OK] Runs predictor trained. MAE={mae:.2f}, R2={r2:.4f}, saved=runs_predictor.pkl")
    return {"mae": float(mae), "r2": float(r2)}


def _playoff_feature_table(matches: pd.DataFrame) -> pd.DataFrame:
    required = ["team1", "team2", "winner", "toss_winner", "venue", "season"]
    missing = [c for c in required if c not in matches.columns]
    if missing:
        raise ValueError(f"Missing columns for playoff predictor: {missing}")

    all_teams = pd.unique(pd.concat([matches["team1"], matches["team2"]], ignore_index=True))

    records = []
    for season, season_df in matches.groupby("season"):
        season_df = season_df.dropna(subset=["team1", "team2", "winner", "toss_winner", "venue"])

        # Build team points table for target top 4.
        wins = season_df["winner"].value_counts()
        played = (
            season_df["team1"].value_counts().add(season_df["team2"].value_counts(), fill_value=0)
        )

        for team in all_teams:
            team_matches = season_df[(season_df["team1"] == team) | (season_df["team2"] == team)]
            if team_matches.empty:
                continue

            team_wins = int(wins.get(team, 0))
            team_played = int(played.get(team, 0))
            win_rate = team_wins / team_played if team_played else 0.0

            home_matches = team_matches[team_matches["venue"].str.contains(team, case=False, na=False)]
            home_wins = home_matches[home_matches["winner"] == team]
            home_win_pct = (len(home_wins) / len(home_matches)) if len(home_matches) else win_rate

            toss_win_pct = (
                (team_matches["toss_winner"] == team).mean() if len(team_matches) else 0.0
            )

            # Approx average run rate from deliveries if available in source format.
            avg_run_rate = win_rate * 8.0 + 4.0

            records.append(
                {
                    "season": season,
                    "team": team,
                    "win_rate": win_rate,
                    "home_win_pct": home_win_pct,
                    "toss_win_pct": toss_win_pct,
                    "avg_run_rate": avg_run_rate,
                    "wins": team_wins,
                }
            )

    frame = pd.DataFrame(records)
    if frame.empty:
        raise ValueError("No data available to build playoff features")

    frame["rank"] = frame.groupby("season")["wins"].rank(method="dense", ascending=False)
    frame["top4"] = (frame["rank"] <= 4).astype(int)

    return frame


def train_playoff_predictor() -> float:
    matches = _get_matches_df().copy()

    if "season" not in matches.columns:
        if "date" in matches.columns:
            matches["season"] = pd.to_datetime(matches["date"], errors="coerce").dt.year
        else:
            raise ValueError("season/date column required for playoff predictor")

    matches["season"] = pd.to_numeric(matches["season"], errors="coerce")
    matches = matches.dropna(subset=["season"])
    matches["season"] = matches["season"].astype(int)

    feature_df = _playoff_feature_table(matches)

    X = feature_df[["win_rate", "home_win_pct", "toss_win_pct", "avg_run_rate"]]
    y = feature_df["top4"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    model = LogisticRegression(max_iter=1000)
    model.fit(X_train, y_train)

    acc = accuracy_score(y_test, model.predict(X_test))

    artifact = {
        "model": model,
        "features": ["win_rate", "home_win_pct", "toss_win_pct", "avg_run_rate"],
        "latest_team_features": feature_df.sort_values("season").groupby("team").tail(1).set_index("team"),
    }
    joblib.dump(artifact, os.path.join(MODEL_DIR, "playoff_predictor.pkl"))

    print(f"[OK] Playoff predictor trained. ACC={acc:.4f}, saved=playoff_predictor.pkl")
    return acc


def print_data_shapes_and_columns() -> None:
    csv_files = [f for f in os.listdir(DATA_DIR) if f.lower().endswith(".csv")]
    if not csv_files:
        raise FileNotFoundError("No CSV files found in backend/data")

    print("\n[DATA] CSV shape and columns")
    for file_name in csv_files:
        path = os.path.join(DATA_DIR, file_name)
        df = pd.read_csv(path)
        print(f"- {file_name}: shape={df.shape}")
        print(f"  columns={list(df.columns)}")


def main() -> None:
    try:
        print_data_shapes_and_columns()

        acc_match = train_match_winner_model()
        runs_metrics = train_runs_predictor()
        acc_playoff = train_playoff_predictor()

        metrics = {
            "match_winner_accuracy": float(acc_match),
            "runs_predictor_r2": runs_metrics["r2"],
            "runs_predictor_mae": runs_metrics["mae"],
            "playoff_accuracy": float(acc_playoff),
        }

        with open(os.path.join(MODEL_DIR, "training_metrics.json"), "w", encoding="utf-8") as fp:
            json.dump(metrics, fp, indent=2)

        print("\n[SUMMARY] Model metrics")
        print(f"- Match winner accuracy: {acc_match:.4f}")
        print(f"- Runs predictor R2: {runs_metrics['r2']:.4f} | MAE: {runs_metrics['mae']:.2f}")
        print(f"- Playoff predictor accuracy: {acc_playoff:.4f}")
        print("\n[OK] All models trained successfully.")
    except Exception as exc:
        print(f"[ERROR] Training failed: {exc}")
        raise


if __name__ == "__main__":
    main()
