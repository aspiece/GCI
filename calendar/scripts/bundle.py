"""Portable, private checkpoint for the authenticated Drive connector."""
import json

from engine import digest, save

FILES = ("state.json", "routes.json", "reviews.json", "audit-priority.json",
         "dispositions.json", "archive-index.json", "archive-years.json", "targeted.json")


def pack(root):
    payload = {name: json.loads((root / name).read_text())
               for name in FILES if (root / name).exists()}
    if not payload.get("state.json", {}).get("sources"):
        raise ValueError("No source state")
    target = root / "resume.json"
    save(target, payload)
    return digest(target.read_bytes())


def restore(root, pointer):
    target = root / "resume.json"
    if digest(target.read_bytes()) != pointer["bundle_sha256"]:
        raise ValueError("Wrong or damaged checkpoint")
    payload = json.loads(target.read_text())
    if set(payload) - set(FILES) or not payload.get("state.json", {}).get("sources"):
        raise ValueError("Invalid checkpoint contents")
    for name, value in payload.items():
        if name != "state.json" and not (root / name).exists():
            save(root / name, value)
    save(root / "state.json", payload["state.json"])
