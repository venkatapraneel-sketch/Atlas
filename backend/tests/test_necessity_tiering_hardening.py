import pytest
from app.matching_engine.job_requirements import _classify_necessity_tier
from app.matching_engine.models import NecessityTier, ConfidenceLevel


class TestNegationHandling:
    def test_no_degree_required_is_not_a_hard_requirement(self):
        tier, confidence = _classify_necessity_tier("No degree required to apply.")
        assert tier != NecessityTier.HARD_REQUIREMENT, (
            f"'No degree required' was classified as {tier} — the negation "
            f"was not detected, meaning the system would treat an EXPLICITLY "
            f"waived requirement as mandatory."
        )

    def test_not_necessary_phrasing_detected(self):
        tier, confidence = _classify_necessity_tier("Prior management experience is not necessary.")
        assert tier != NecessityTier.HARD_REQUIREMENT

    def test_without_a_degree_phrasing_detected(self):
        tier, confidence = _classify_necessity_tier("Candidates without a degree are welcome to apply.")
        assert tier != NecessityTier.HARD_REQUIREMENT

    def test_negation_does_not_false_positive_on_normal_requirement(self):
        """Guard against an overly broad negation regex that accidentally
        catches legitimate requirements containing the word 'not' in an
        unrelated context, e.g. 'Must not have gaps in employment
        exceeding 6 months without explanation' — this is NOT a negated
        requirement, it's a real constraint."""
        tier, confidence = _classify_necessity_tier(
            "Must not have any unresolved compliance violations in the past 5 years."
        )
        assert tier == NecessityTier.HARD_REQUIREMENT, (
            f"Got {tier} — negation detection may be over-triggering on "
            f"sentences that contain 'not' without actually negating the requirement."
        )


class TestSalaryContextFiltering:
    def test_salary_range_not_misread_as_years_of_experience(self):
        tier, confidence = _classify_necessity_tier("Compensation: $120,000 - $150,000 depending on experience.")
        assert confidence.level != ConfidenceLevel.HIGH or tier != NecessityTier.HARD_REQUIREMENT, (
            "Salary range was likely misread as an experience-years requirement."
        )

    def test_years_in_business_not_misread_as_requirement(self):
        """A classic false positive: 'we've been in business for 20 years'
        matches a naive '\\d+ years' pattern but is not a candidate
        requirement at all."""
        tier, confidence = _classify_necessity_tier(
            "Our company has been serving clients for over 20 years of dedicated service."
        )
        assert tier != NecessityTier.HARD_REQUIREMENT

    def test_real_years_of_experience_requirement_still_detected(self):
        """Guard against the salary/years-in-business fix being so broad
        it breaks the legitimate case it's supposed to still catch."""
        tier, confidence = _classify_necessity_tier("5+ years of experience in backend development required.")
        assert tier == NecessityTier.HARD_REQUIREMENT
        assert confidence.level == ConfidenceLevel.HIGH


class TestDisjunctiveRequirements:
    def test_python_or_java_not_split_into_two_hard_requirements(self):
        from app.matching_engine.job_requirements import _split_disjunctive_requirement
        text, is_disjunctive = _split_disjunctive_requirement("Python or Java experience required.")
        assert is_disjunctive is True, (
            "Disjunctive requirement 'Python or Java' was not flagged as such — "
            "downstream scoring will likely require both skills instead of either."
        )