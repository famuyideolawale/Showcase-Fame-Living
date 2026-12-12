# Retrace from the LAS26001 Rev A warrant drawings (November 2026)

Inputs (not stored here): first-floor plan as `f1.pdf`, fourth-floor plan as `f4.pdf`, elevations as `elev1.pdf` / `elev2.pdf`, rear garden plan as `gf.pdf`.

1. `reg.py` / `reg2.py` / `reg3.py` find where each sheet sits on the model grid (offsets are in the scripts).
2. For each floor (`f1`, `f4`): `tr1.py <pdf> <tag>` wall masks and labels → `tr2.py` doors, flats → `tr3.py` rooms → `tr4.py` fittings and furniture → `tr5.py` assembles the floor.
3. `merge.py` writes the new `typ` (floors 1–3), `t4` (fourth floor), `flats`, `flats4` into `model.js`, keeping the shell, cores, ground floor and basement.
4. `crops_ch.py` cuts the drawing crops in `plans/`.

Kitchen runs are read off the drawings by hand (`TOPS` in `tr5.py`); the 3D roof (mansard, dormers, gable, chimneys) is built in `viewer3d.js` from `M.outline`.
