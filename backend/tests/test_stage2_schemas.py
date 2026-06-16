import pytest
from app.schemas.matching import AlgorithmConfig, FeatureFlags, CandidateIntelligence, JobIntelligence

def test_algorithm_config_defaults():
    config = AlgorithmConfig()
    assert config.version == "v1.0"
    assert config.weights["requiredSkills"] == 30.0
    assert config.penalties["criticalMissingSkill"] == 15.0
    assert config.boosts["recentExperience"] == 5.0
    assert config.thresholds["dreamMatch"] == 95.0
    assert config.synonyms["js"] == "javascript"
    assert not config.featureFlags.useEmbeddings

def test_feature_flags():
    flags = FeatureFlags(useEmbeddings=True, useGraphRAG=False)
    assert flags.useEmbeddings
    assert not flags.useGraphRAG
