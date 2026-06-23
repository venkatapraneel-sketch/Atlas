import sys
from pathlib import Path
from dotenv import load_dotenv

sys.path.append(r"c:\Users\Navat\Downloads\ATLAS-Jobs-main\backend")
load_dotenv(r"c:\Users\Navat\Downloads\ATLAS-Jobs-main\backend\.env")

from app.utils.ai_gateway import ai_gateway
from app.schemas.profile import CandidateProfile

def test_structured_completion():
    try:
        response = ai_gateway.completion(
            model="openai/gpt-oss-120b",
            messages=[
                {"role": "system", "content": "You are a precise data extractor helper."},
                {"role": "user", "content": "Name: John Doe\nEmail: john@example.com\nLocation: New York\nSummary: Software engineer with 5 years experience."}
            ],
            response_format=CandidateProfile,
            temperature=0.0,
            workload="resume_parsing"
        )
        print("Success!")
        print("Model returned:", response.model)
        print("Response content:", response.choices[0].message.content)
    except Exception as e:
        import traceback
        traceback.print_exc()

test_structured_completion()
