"""Compact way attributes for the shared JEJU building model, in metres."""


def metadata(tags, points, x, z):
    ring = []
    for u, v in points:
        pt = [u - x, v - z]
        if not ring or ring[-1] != pt:
            ring.append(pt)
    if len(ring) > 1 and ring[-1] == ring[0]:
        ring.pop()
    meta = {"outline": ring}
    for key, tag in (("type", "building"), ("roof", "roof:shape"),
                     ("material", "building:material")):
        value = tags.get(tag)
        if value and value != "yes":
            meta[key] = value
    try:
        height = round(float(tags.get("height", "0").rstrip(" m")), 1)
        if 0 < height < 1000:
            meta["height"] = height
    except ValueError:
        pass
    return meta


def unique_buildings(rows):
    """A duplicated source way would leave a second wall across the door."""
    seen = {}
    result = []
    for row in rows:
        if row[0]:
            result.append(row)
            continue
        key = tuple(row[1:6])
        if key not in seen:
            seen[key] = row
            result.append(row)
        elif len(row) > len(seen[key]) or (row[6] and not seen[key][6]):
            seen[key][:] = row
    return result
