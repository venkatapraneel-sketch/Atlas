import pytest
from app.resume.extractor import check_grounding
from app.schemas.profile import CandidateProfile, PersonalInfo, ExtractionMetadata

def test_check_grounding_valid():
    # Valid profile: education institution exists in markdown
    profile = CandidateProfile(
        personalInfo=PersonalInfo(name="John Doe", email="john@example.com", location="City, State"),
        summary="Experienced engineer.",
        experienceYears=2.0,
        education=[
            {
                "institution": "Stanford University",
                "degree": "MS",
                "fieldOfStudy": "Computer Science",
                "years": "2020-2022"
            }
        ],
        projects=[
            {
                "name": "Project X",
                "description": ["Implemented React UI features."],
                "technologies": ["React"]
            }
        ],
        metadata=ExtractionMetadata(extractedAt=12345.0, confidenceScore=0.9)
    )
    
    markdown = """
    # John Doe
    Stanford University, MS in Computer Science, 2020-2022
    Projects:
    - Project X: Implemented React UI features.
    """
    
    is_valid, s_alignment, mismatches = check_grounding(profile, markdown)
    assert is_valid is True
    assert s_alignment == 1.0
    assert len(mismatches) == 0

def test_check_grounding_invalid():
    # Invalid profile: university is not in markdown
    profile = CandidateProfile(
        personalInfo=PersonalInfo(name="John Doe", email="john@example.com", location="City, State"),
        summary="Experienced engineer.",
        experienceYears=2.0,
        education=[
            {
                "institution": "Harvard University",
                "degree": "MS",
                "fieldOfStudy": "Computer Science",
                "years": "2020-2022"
            }
        ],
        projects=[
            {
                "name": "Project X",
                "description": ["Implemented React UI features."],
                "technologies": ["React"]
            }
        ],
        metadata=ExtractionMetadata(extractedAt=12345.0, confidenceScore=0.9)
    )
    
    markdown = """
    # John Doe
    Stanford University, MS in Computer Science, 2020-2022
    Projects:
    - Project X: Implemented React UI features.
    """
    
    is_valid, s_alignment, mismatches = check_grounding(profile, markdown)
    assert is_valid is False
    assert s_alignment < 1.0
    assert "Harvard University" in mismatches[0]
