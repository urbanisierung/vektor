"""Which city the tools make: New York, or `CITY=paris` of ../../cities/places. All of them are 40 km wide, the origin in the middle."""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
CITY = os.environ.get("CITY")
PLACE = json.load(open(f"{HERE}/../../cities/places/{CITY}.json")) if CITY else {}
DATA = f"{HERE}/../../cities/data/{CITY}/" if CITY else f"{HERE}/../data/"
LANDMARKS = PLACE["landmarks"] if CITY else json.load(open(f"{HERE}/../landmarks.json"))
# New York's lies between Midtown and Queens; x points east, z south, metres.
LON0, LAT0 = PLACE.get("origin", (-73.9700, 40.7300))
# Metres around the origin with houses and streets; beyond it only land and water.
REACH = PLACE.get("reach", 1e9)


def box(metres):
    """West, south, east, north in degrees."""
    x, y = metres / 111320 / math.cos(math.radians(LAT0)), metres / 111050
    return LON0 - x, LAT0 - y, LON0 + x, LAT0 + y
