from .models import ConfidenceScore, ConfidenceLevel

_LEVEL_ORDER = {
    ConfidenceLevel.HIGH: 3,
    ConfidenceLevel.MEDIUM: 2,
    ConfidenceLevel.LOW: 1,
    ConfidenceLevel.ESTIMATED: 0,
}


def aggregate(scores: list[ConfidenceScore]) -> ConfidenceScore:
    """
    Aggregate confidence is the WEAKEST link, not an average — a single
    low-confidence required field should pull the aggregate down, not get
    diluted by several unrelated high-confidence fields.
    """
    if not scores:
        return ConfidenceScore(level=ConfidenceLevel.LOW, source="none", reason="no data")

    weakest = min(scores, key=lambda s: _LEVEL_ORDER[s.level])
    return ConfidenceScore(
        level=weakest.level,
        source="aggregated",
        reason=f"weakest contributing factor: {weakest.reason or weakest.source}",
    )
