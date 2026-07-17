import pytest
from app.matching_engine.job_requirements import (
    _match_canonical_skill,
    _classify_necessity_tier,
    AlgorithmConfig
)

def test_company_name_in_narrative_sentence_not_matched_as_skill():
    config = AlgorithmConfig()
    synonym_to_canonical = {}
    for alias, canonical in config.synonyms.items():
        canonical_lower = canonical.lower()
        for cat_skills in config.taxonomy.values():
            if canonical_lower in [s.lower() for s in cat_skills]:
                synonym_to_canonical[alias.lower()] = canonical_lower
                break

    # Should NOT produce a requirement matched to the 'databricks' skill
    result = _match_canonical_skill(
        "this is what we do every day at databricks.",
        synonym_to_canonical,
        config,
        company_name="Databricks"
    )
    assert result is None

def test_real_databricks_requirement_still_matches():
    config = AlgorithmConfig()
    synonym_to_canonical = {}
    for alias, canonical in config.synonyms.items():
        canonical_lower = canonical.lower()
        for cat_skills in config.taxonomy.values():
            if canonical_lower in [s.lower() for s in cat_skills]:
                synonym_to_canonical[alias.lower()] = canonical_lower
                break

    # A sentence that actually requires Databricks skill AND mentions the company should still match.
    result = _match_canonical_skill(
        "3+ years of experience with databricks and spark required.",
        synonym_to_canonical,
        config,
        company_name="Databricks"
    )
    assert result == "databricks"
