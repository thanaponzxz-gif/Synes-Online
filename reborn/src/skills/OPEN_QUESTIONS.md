# Skill loadout: open questions for team A

1. Tie-break when two auto skills are ready on the same tick (ADR-039 section 3 gives no rule).
   Implemented: fixed slot order (slot 0 first), so replays are deterministic. Needs team A confirmation.
2. Do all ready auto skills fire on the same tick, or only the first one (shared global cooldown / cast lock)?
   `autoFireOrder` returns all ready ones in slot order; the caller decides.
3. Slot count is configuration (ADR-039 line 114). Saves with more slots than the current config are rejected;
   shorter saves are padded. Is that the wanted behaviour when the count changes between versions?
4. Putting a skill already in another slot: implemented as an error (a skill sits in one slot). Should it move instead?
5. Level cap, learned-skill sanity cap, and the ultimate being in a normal slot are TEST VALUES / assumptions.
6. When a skill is cleared from a slot, it keeps its auto switch. Confirm.
