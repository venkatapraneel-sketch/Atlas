import asyncio
import os
import sys
import logging
from dotenv import load_dotenv

# Setup paths
sys.path.append("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend")

# Load environment
load_dotenv("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend/.env")

# Configure logging to stdout
logging.basicConfig(level=logging.INFO)

from app.utils.ai_gateway import ai_gateway

def main():
    print("Testing real AIGateway completion...")
    print(f"GROQ_API_KEY: {os.getenv('GROQ_API_KEY')[:10] if os.getenv('GROQ_API_KEY') else None}...")
    print(f"GEMINI_API_KEY: {os.getenv('GEMINI_API_KEY')[:10] if os.getenv('GEMINI_API_KEY') else None}...")
    
    try:
        response = ai_gateway.completion(
            model="groq/llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": "Return the word 'HELLO' and nothing else."}]
        )
        print("\n--- Success! ---")
        print(response.choices[0].message.content)
        print("----------------")
    except Exception as e:
        print(f"\n--- Error during completion: {e} ---")
        print(f"Exception type: {type(e)}")

if __name__ == "__main__":
    main()
