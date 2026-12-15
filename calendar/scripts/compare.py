"""Compare explicitly normalized attendance records; no inferred dates."""
def compare(master, observed, scope, complete=False):
    if not complete:
        return {"status":"incomplete","proposals":[]}
    def index(rows):
        result={}
        for row in rows:
            key=(row["school"],row["year"],row["date"],row.get("group","all"))
            if key[:2] not in scope:
                continue
            if key in result:
                raise ValueError("Duplicate normalized attendance key")
            result[key]=row["event"]
        return result
    old,new=index(master),index(observed)
    return {"status":"compared","proposals":[
        {"key":key,"old":old.get(key),"new":new.get(key)}
        for key in sorted(old.keys()|new.keys()) if old.get(key)!=new.get(key)]}
