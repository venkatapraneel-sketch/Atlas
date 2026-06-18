import asyncio
import os
import sys
from dotenv import load_dotenv

# Setup paths
sys.path.append("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend")

# Load environment
load_dotenv("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend/.env")

from app.resume.extractor import extract_candidate_profile

DUMMY_RESUME = """
John Doe
Software Engineer
john.doe@example.com | 123-456-7890 | San Francisco, CA
linkedin.com/in/johndoe | github.com/johndoe

Summary:
Experienced software engineer specializing in Python and React.

Experience:
Software Engineer at Acme Corp (June 2021 - Present)
- Developed REST APIs using FastAPI and Python.
- Built responsive UI using React and TypeScript.

Education:
B.S. in Computer Science, Stanford University (2017 - 2021)
GPA: 3.8/4.0

Skills:
Languages: Python, JavaScript, TypeScript, SQL
Frameworks: FastAPI, React, Next.js
Tools: Git, Docker, AWS
"""

async def main():
    print("Testing resume extraction...")
    try:
        profile = await extract_candidate_profile(DUMMY_RESUME)
        print("\n--- Extracted Profile ---")
        import json
        print(json.dumps(profile, indent=2))
        print("-------------------------")
    except Exception as e:
        print(f"\n--- Extraction Error: {e} ---")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(main())
