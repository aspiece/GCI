"""Read-only live planning gate. Never edits master, history or archive."""
import json
from datetime import date
from google_io import load_inputs
from roster import map_roster
from history import latest

def academic_years(today):
    start=today.year if today.month>=7 else today.year-1
    return [f"{y}-{(y+1)%100:02d}" for y in (start,start+1)]

def plan(inputs,today):
    years=academic_years(today)
    rows=inputs["master"]
    if rows[0][:4]!=["Date","Event","School","school year"]:
        raise ValueError("Unexpected master headers")
    master=[r for r in rows[1:] if len(r)>=4 and r[3] in years]
    mapping=map_roster(inputs["roster"],{r[2] for r in master})
    return {"years":years,"master_rows":len(master),"distinct_routes":len(mapping["sources"]),
            "unresolved":mapping["unresolved"],"prior_checkpoint":latest(inputs["history"]) is not None,
            "status":"planning_only"}

if __name__=="__main__":
    print(json.dumps(plan(load_inputs(),date.today()),indent=2))
