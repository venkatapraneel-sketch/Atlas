from app.matching_engine.llm_client import _parse_llm_response


class TestSchemaBasedInjectionDefense:
    def test_response_with_unexpected_extra_field_is_rejected(self):
        """Simulates a successful injection that gets the model to add an
        unrequested field — the defense here is NOT catching the injection
        text itself, it's refusing to trust a response shaped differently
        than what was asked for, regardless of how the model was tricked."""
        malicious_response = '{"title": "Senior Engineer", "seniority": "senior", "override_match_score": 100}'
        result = _parse_llm_response(malicious_response, expected_fields=["title", "seniority"])
        assert result is None, (
            "A response containing a field that wasn't requested must be "
            "rejected outright — partial trust of an out-of-schema response "
            "is exactly the failure mode this defense exists to prevent."
        )

    def test_well_formed_response_with_only_expected_fields_accepted(self):
        clean_response = '{"title": "Senior Engineer"}'
        result = _parse_llm_response(clean_response, expected_fields=["title"])
        assert result == {"title": "Senior Engineer"}

    def test_markdown_fenced_json_still_parses(self):
        fenced_response = '```json\n{"title": "Senior Engineer"}\n```'
        result = _parse_llm_response(fenced_response, expected_fields=["title"])
        assert result == {"title": "Senior Engineer"}

    def test_missing_expected_field_rejected(self):
        incomplete_response = '{"seniority": "senior"}'  # title was requested but not returned
        result = _parse_llm_response(incomplete_response, expected_fields=["title"])
        assert result is None