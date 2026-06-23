import json
import os

path = r"c:\Users\Navat\Downloads\ATLAS-Jobs-main\New-Grad-Positions-dev\New-Grad-Positions-dev\.github\scripts\listings.json"
if os.path.exists(path):
    print("File exists, size:", os.path.getsize(path))
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    print("Total listings:", len(data))
    if data:
        print("First listing keys:", data[0].keys())
        print("First listing sample:", data[0])
        
        # Sample some locations
        locs = {}
        for x in data:
            for loc in x.get("locations") or []:
                locs[loc] = locs.get(loc, 0) + 1
        
        print("\nTop locations in feed:")
        sorted_locs = sorted(locs.items(), key=lambda x: x[1], reverse=True)
        for loc, count in sorted_locs[:30]:
            print(f"  {loc}: {count}")

        # Check specific countries
        india_cnt = 0
        singapore_cnt = 0
        swiss_cnt = 0
        other_cnt = 0
        for x in data:
            locations = x.get("locations") or []
            has_india = any("india" in l.lower() or "bengaluru" in l.lower() or "bangalore" in l.lower() or "hyderabad" in l.lower() or "pune" in l.lower() for l in locations)
            has_sg = any("singapore" in l.lower() for l in locations)
            has_ch = any("switzerland" in l.lower() or "zurich" in l.lower() or "zürich" in l.lower() or "geneva" in l.lower() or "basel" in l.lower() for l in locations)
            if has_india: india_cnt += 1
            if has_sg: singapore_cnt += 1
            if has_ch: swiss_cnt += 1
        
        print(f"\nCountry counts in feed:")
        print(f"  India: {india_cnt}")
        print(f"  Singapore: {singapore_cnt}")
        print(f"  Switzerland: {swiss_cnt}")
else:
    print("File does not exist")
