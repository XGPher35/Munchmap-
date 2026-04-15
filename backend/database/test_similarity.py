"""
test_similarity.py
Quick sanity check for similar_restaurants.json
Usage: python test_similarity.py <business_id>
       python test_similarity.py  ← picks a random one
"""

import json
import sys
import random
from pathlib import Path
import django, os

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "backend.settings")
django.setup()
from database.models import Restaurant

JSON_PATH = Path(__file__).resolve().parent / "ml_models" / "similar_restaurants.json"

print(f"Loading {JSON_PATH}...")
with open(JSON_PATH) as f:
    index = json.load(f)
print(f"Loaded. {len(index)} restaurants indexed.\n")

# Pick target
if len(sys.argv) > 1:
    target_id = sys.argv[1]
    if target_id not in index:
        print(f"ID '{target_id}' not found in index.")
        sys.exit(1)
else:
    target_id = random.choice(list(index.keys()))
    print(f"No ID provided — picking random: {target_id}\n")

results = index[target_id]

print(f"Source ID : {target_id}")
print(f"Top {len(results)} similar restaurants:")
print("-" * 60)
all_ids = [e["business_id"] for e in results] + [target_id]
db = {r.business_id: r for r in Restaurant.objects.filter(business_id__in=all_ids)}

source = db.get(target_id)
if source:
    print(f"Source      : {source.name}")
    print(f"Stars       : {source.stars} | Reviews: {source.review_count}")
    print(f"Address     : {source.address}")
    print(f"Categories  : {source.categories}")
print("-" * 60)

for i, entry in enumerate(results, 1):
    r = db.get(entry["business_id"])
    print(f"{i:>2}. {r.name if r else 'Unknown'} (ID: {entry['business_id']})")
    print(f"    Score       : {entry['score']:.4f}")
    if r:
        print(f"    Stars       : {r.stars} | Reviews: {r.review_count}")
        print(f"    Address     : {r.address}")
        print(f"    Categories  : {r.categories}")
    print("-" * 60)

# Quick stats
scores = [e["score"] for e in results]
if scores:
    print(f"\nScore range : {min(scores):.4f} – {max(scores):.4f}")
    print(f"Mean score  : {sum(scores) / len(scores):.4f}")
