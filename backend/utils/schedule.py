from datetime import datetime
from typing import Dict, List

import pytz

TEAM_CODES = ["RCB", "SRH", "MI", "KKR", "CSK", "RR", "GT", "DC", "PBKS", "LSG"]
VENUE_BY_TEAM = {
    "RCB": ("M. Chinnaswamy Stadium", "Bengaluru"),
    "SRH": ("Rajiv Gandhi International Stadium", "Hyderabad"),
    "MI": ("Wankhede Stadium", "Mumbai"),
    "KKR": ("Eden Gardens", "Kolkata"),
    "CSK": ("M. A. Chidambaram Stadium", "Chennai"),
    "RR": ("Sawai Mansingh Stadium", "Jaipur"),
    "GT": ("Narendra Modi Stadium", "Ahmedabad"),
    "DC": ("Arun Jaitley Stadium", "Delhi"),
    "PBKS": ("PCA New Stadium", "Mullanpur"),
    "LSG": ("BRSABV Ekana Stadium", "Lucknow"),
}


def _build_schedule() -> List[Dict]:
    fixture_rows = [
        (1, "2026-03-28", "19:30", "RCB", "SRH", "M. Chinnaswamy Stadium", "Bengaluru"),
        (2, "2026-03-29", "19:30", "MI", "KKR", "Wankhede Stadium", "Mumbai"),
        (3, "2026-03-30", "19:30", "RR", "CSK", "Barsapara Cricket Stadium", "Guwahati"),
        (4, "2026-03-31", "19:30", "PBKS", "GT", "New Chandigarh Stadium", "New Chandigarh"),
        (5, "2026-04-01", "19:30", "LSG", "DC", "BRSABV Ekana Stadium", "Lucknow"),
        (6, "2026-04-02", "19:30", "KKR", "SRH", "Eden Gardens", "Kolkata"),
        (7, "2026-04-03", "19:30", "CSK", "PBKS", "M. A. Chidambaram Stadium", "Chennai"),
        (8, "2026-04-04", "15:30", "DC", "MI", "Arun Jaitley Stadium", "Delhi"),
        (9, "2026-04-04", "19:30", "GT", "RR", "Narendra Modi Stadium", "Ahmedabad"),
        (10, "2026-04-05", "15:30", "SRH", "LSG", "Rajiv Gandhi International Stadium", "Hyderabad"),
        (11, "2026-04-05", "19:30", "RCB", "CSK", "M. Chinnaswamy Stadium", "Bengaluru"),
        (12, "2026-04-06", "19:30", "KKR", "PBKS", "Eden Gardens", "Kolkata"),
        (13, "2026-04-07", "19:30", "RR", "MI", "Barsapara Cricket Stadium", "Guwahati"),
        (14, "2026-04-08", "19:30", "DC", "GT", "Arun Jaitley Stadium", "Delhi"),
        (15, "2026-04-09", "19:30", "KKR", "LSG", "Eden Gardens", "Kolkata"),
        (16, "2026-04-10", "19:30", "RR", "RCB", "Barsapara Cricket Stadium", "Guwahati"),
        (17, "2026-04-11", "15:30", "PBKS", "SRH", "New Chandigarh Stadium", "New Chandigarh"),
        (18, "2026-04-11", "19:30", "CSK", "DC", "M. A. Chidambaram Stadium", "Chennai"),
        (19, "2026-04-12", "15:30", "LSG", "GT", "BRSABV Ekana Stadium", "Lucknow"),
        (20, "2026-04-12", "19:30", "MI", "RCB", "Wankhede Stadium", "Mumbai"),
        (21, "2026-04-13", "19:30", "SRH", "RR", "Rajiv Gandhi International Stadium", "Hyderabad"),
        (22, "2026-04-14", "19:30", "CSK", "KKR", "M. A. Chidambaram Stadium", "Chennai"),
        (23, "2026-04-15", "19:30", "RCB", "LSG", "M. Chinnaswamy Stadium", "Bengaluru"),
        (24, "2026-04-16", "19:30", "MI", "PBKS", "Wankhede Stadium", "Mumbai"),
        (25, "2026-04-17", "19:30", "GT", "KKR", "Narendra Modi Stadium", "Ahmedabad"),
        (26, "2026-04-18", "15:30", "RCB", "DC", "M. Chinnaswamy Stadium", "Bengaluru"),
        (27, "2026-04-18", "19:30", "SRH", "CSK", "Rajiv Gandhi International Stadium", "Hyderabad"),
        (28, "2026-04-19", "15:30", "KKR", "RR", "Eden Gardens", "Kolkata"),
        (29, "2026-04-19", "19:30", "PBKS", "LSG", "New Chandigarh Stadium", "New Chandigarh"),
        (30, "2026-04-20", "19:30", "GT", "MI", "Narendra Modi Stadium", "Ahmedabad"),
        (31, "2026-04-21", "19:30", "SRH", "DC", "Rajiv Gandhi International Stadium", "Hyderabad"),
        (32, "2026-04-22", "19:30", "LSG", "RR", "BRSABV Ekana Stadium", "Lucknow"),
        (33, "2026-04-23", "19:30", "MI", "CSK", "Wankhede Stadium", "Mumbai"),
        (34, "2026-04-24", "19:30", "RCB", "GT", "M. Chinnaswamy Stadium", "Bengaluru"),
        (35, "2026-04-25", "15:30", "DC", "PBKS", "Arun Jaitley Stadium", "Delhi"),
        (36, "2026-04-25", "19:30", "RR", "SRH", "Sawai Mansingh Stadium", "Jaipur"),
        (37, "2026-04-26", "15:30", "GT", "CSK", "Narendra Modi Stadium", "Ahmedabad"),
        (38, "2026-04-26", "19:30", "LSG", "KKR", "BRSABV Ekana Stadium", "Lucknow"),
        (39, "2026-04-27", "19:30", "DC", "RCB", "Arun Jaitley Stadium", "Delhi"),
        (40, "2026-04-28", "19:30", "PBKS", "RR", "New Chandigarh Stadium", "New Chandigarh"),
        (41, "2026-04-29", "19:30", "MI", "SRH", "Wankhede Stadium", "Mumbai"),
        (42, "2026-04-30", "19:30", "GT", "RCB", "Narendra Modi Stadium", "Ahmedabad"),
        (43, "2026-05-01", "19:30", "RR", "DC", "Sawai Mansingh Stadium", "Jaipur"),
        (44, "2026-05-02", "19:30", "CSK", "MI", "M. A. Chidambaram Stadium", "Chennai"),
        (45, "2026-05-03", "15:30", "SRH", "KKR", "Rajiv Gandhi International Stadium", "Hyderabad"),
        (46, "2026-05-03", "19:30", "GT", "PBKS", "Narendra Modi Stadium", "Ahmedabad"),
        (47, "2026-05-04", "19:30", "MI", "LSG", "Wankhede Stadium", "Mumbai"),
        (48, "2026-05-05", "19:30", "DC", "CSK", "Arun Jaitley Stadium", "Delhi"),
        (49, "2026-05-06", "19:30", "SRH", "PBKS", "Rajiv Gandhi International Stadium", "Hyderabad"),
        (50, "2026-05-07", "19:30", "LSG", "RCB", "BRSABV Ekana Stadium", "Lucknow"),
        (51, "2026-05-08", "19:30", "DC", "KKR", "Arun Jaitley Stadium", "Delhi"),
        (52, "2026-05-09", "19:30", "RR", "GT", "Sawai Mansingh Stadium", "Jaipur"),
        (53, "2026-05-10", "15:30", "CSK", "LSG", "M. A. Chidambaram Stadium", "Chennai"),
        (54, "2026-05-10", "19:30", "RCB", "MI", "Shaheed Veer Narayan Singh International Stadium", "Raipur"),
        (55, "2026-05-11", "19:30", "PBKS", "DC", "HPCA Stadium", "Dharamshala"),
        (56, "2026-05-12", "19:30", "GT", "SRH", "Narendra Modi Stadium", "Ahmedabad"),
        (57, "2026-05-13", "19:30", "RCB", "KKR", "Shaheed Veer Narayan Singh International Stadium", "Raipur"),
        (58, "2026-05-14", "19:30", "PBKS", "MI", "HPCA Stadium", "Dharamshala"),
        (59, "2026-05-15", "19:30", "LSG", "CSK", "BRSABV Ekana Stadium", "Lucknow"),
        (60, "2026-05-16", "19:30", "KKR", "GT", "Eden Gardens", "Kolkata"),
        (61, "2026-05-17", "15:30", "PBKS", "RCB", "HPCA Stadium", "Dharamshala"),
        (62, "2026-05-17", "19:30", "DC", "RR", "Arun Jaitley Stadium", "Delhi"),
        (63, "2026-05-18", "19:30", "CSK", "SRH", "M. A. Chidambaram Stadium", "Chennai"),
        (64, "2026-05-19", "19:30", "RR", "LSG", "Sawai Mansingh Stadium", "Jaipur"),
        (65, "2026-05-20", "19:30", "KKR", "MI", "Eden Gardens", "Kolkata"),
        (66, "2026-05-21", "19:30", "CSK", "GT", "M. A. Chidambaram Stadium", "Chennai"),
        (67, "2026-05-22", "19:30", "SRH", "RCB", "Rajiv Gandhi International Stadium", "Hyderabad"),
        (68, "2026-05-23", "19:30", "LSG", "PBKS", "BRSABV Ekana Stadium", "Lucknow"),
        (69, "2026-05-24", "15:30", "MI", "RR", "Wankhede Stadium", "Mumbai"),
        (70, "2026-05-24", "19:30", "KKR", "DC", "Eden Gardens", "Kolkata"),
    ]

    fixtures: List[Dict] = []
    for match_no, date_str, start_time, team1, team2, venue, city in fixture_rows:
        day_name = datetime.strptime(date_str, "%Y-%m-%d").strftime("%A")

        fixtures.append(
            {
                "match_no": match_no,
                "date": date_str,
                "day": day_name,
                "time": start_time,
                "team1": team1,
                "team2": team2,
                "venue": venue,
                "city": city,
                "result": None,
            }
        )

    return fixtures


IPL_2026_SCHEDULE = _build_schedule()


def get_today_matches() -> List[Dict]:
    india_tz = pytz.timezone("Asia/Kolkata")
    today_ist = datetime.now(india_tz).strftime("%Y-%m-%d")
    return [match for match in IPL_2026_SCHEDULE if match.get("date") == today_ist]
