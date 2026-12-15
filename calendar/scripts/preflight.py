from google_io import load_inputs

def main():
    inputs = load_inputs()
    for key in ("roster","master"):
        rows = inputs[key]
        if len(rows)<2:
            raise RuntimeError(f"{key} has no data rows")
        print(f"{key}: {len(rows)-1} data rows; headers: {rows[0]}")
    if not inputs["history"].get("body",{}).get("content"):
        raise RuntimeError("History is empty or inaccessible")
    print("Existing history readable; no production writes performed")

if __name__ == "__main__":
    main()
