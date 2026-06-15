import pytest
from app.resume.parser import restore_dates_from_markdown

def test_restore_dates_from_markdown():
    # Mock extracted LLM data that has year-only dates
    parsed_data = {
        "education": [
            {
                "institution": "University of Technology",
                "degree": "BS",
                "fieldOfStudy": "Computer Science",
                "years": "2020 - 2024"
            }
        ],
        "leadership": [
            {
                "organization": "Developer Club",
                "role": "Lead",
                "years": "2022 - 2023",
                "description": ["Organized hackathons"]
            }
        ]
    }
    
    # Mock raw markdown that contains the actual month-precision dates
    markdown = """
    # John Doe
    Education:
    - University of Technology (Sep 2020 - May 2024)
    Leadership:
    - Developer Club, Lead (Jan 2022 - Dec 2023)
    """
    
    result = restore_dates_from_markdown(parsed_data, markdown)
    
    assert result["education"][0]["years"] == "Sep 2020 - May 2024"
    assert result["leadership"][0]["years"] == "Jan 2022 - Dec 2023"

def test_restore_dates_already_has_months():
    # If it already has months, it should not change
    parsed_data = {
        "education": [
            {
                "institution": "University of Technology",
                "degree": "BS",
                "fieldOfStudy": "Computer Science",
                "years": "Sep 2020 - May 2024"
            }
        ]
    }
    markdown = "University of Technology (Sep 2020 - May 2024)"
    result = restore_dates_from_markdown(parsed_data, markdown)
    assert result["education"][0]["years"] == "Sep 2020 - May 2024"
