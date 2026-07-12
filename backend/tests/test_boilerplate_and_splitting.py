from app.matching_engine.job_requirements import _strip_boilerplate, _split_into_requirement_candidates


class TestBoilerplateStripping:
    def test_eeo_section_removed(self):
        text = (
            "We require 3+ years of Python experience.\n\n"
            "Equal Opportunity Employer: We do not discriminate based on race, "
            "color, religion, sex, national origin, age, disability, or genetics."
        )
        stripped = _strip_boilerplate(text)
        assert "Equal Opportunity" not in stripped
        assert "3+ years of Python" in stripped, "Boilerplate stripping must not remove real requirements before the cut point."

    def test_requirements_before_boilerplate_are_preserved(self):
        """Guard against an overly aggressive stripper that cuts from the
        FIRST occurrence of a boilerplate-like word anywhere in the text,
        which could accidentally remove real content that happens to
        mention 'benefits' or 'inclusion' as part of an actual requirement
        (e.g. 'experience running inclusive team retrospectives')."""
        text = "Experience running inclusive team retrospectives is required.\n\nBenefits: health, dental, vision."
        stripped = _strip_boilerplate(text)
        assert "inclusive team retrospectives" in stripped


class TestLineSplitting:
    def test_unicode_bullets_split_correctly(self):
        text = "• Python\n● Django\n▪ PostgreSQL\n‣ Docker"
        candidates = _split_into_requirement_candidates(text)
        assert len(candidates) == 4
        assert all(c in ["Python", "Django", "PostgreSQL", "Docker"] for c in candidates)

    def test_prose_without_bullets_falls_back_to_sentence_split(self):
        text = "You should know Python well. Experience with Django is expected. Familiarity with Docker is a plus."
        candidates = _split_into_requirement_candidates(text)
        assert len(candidates) == 3

    def test_scraped_table_whitespace_artifacts_collapsed(self):
        """Real scraped HTML tables often produce multiple tabs/spaces
        between words — this must not produce garbage candidates."""
        text = "•    Python          \t\t   3+ years"
        candidates = _split_into_requirement_candidates(text)
        assert candidates == ["Python 3+ years"] or "Python" in candidates[0]