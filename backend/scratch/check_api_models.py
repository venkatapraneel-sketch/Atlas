import os
import requests
import json
from dotenv import load_dotenv

# Load env from parent dir of scratch
parent_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(parent_dir, ".env"))

# 1. Query Cerebras models
cerebras_key = os.getenv("CEREBRAS_API_KEY")
if cerebras_key:
    print("--- Querying Cerebras models endpoint ---")
    headers = {"Authorization": f"Bearer {cerebras_key}"}
    try:
        r = requests.get("https://api.cerebras.ai/v1/models", headers=headers)
        if r.status_code == 200:
            print("Cerebras models:")
            models = r.json().get("data", [])
            for m in models:
                print(f"  - {m['id']}")
        else:
            print(f"Cerebras models API returned {r.status_code}: {r.text}")
    except Exception as e:
        print(f"Error querying Cerebras: {str(e)}")
else:
    print("No Cerebras API key.")

# 2. Test Gemini additional models
gemini_key = os.getenv("GEMINI_API_KEY")
if gemini_key:
    import litellm
    from litellm import completion
    litellm.telemetry = False
    
    extra_gemini = [
        "gemini/gemini-2.0-flash",
        "gemini/gemini-2.5-pro",
        "gemini/gemini-1.5-flash", # Let's see if this one fails consistently
        "gemini/gemini-2.0-pro-exp"
    ]
    print("\n--- Testing extra Gemini models ---")
    os.environ["GEMINI_API_KEY"] = gemini_key
    for m in extra_gemini:
        try:
            print(f"Testing {m}...")
            r = completion(
                model=m,
                messages=[{"role": "user", "content": "Say OK."}],
                request_timeout=10
            )
            print(f"  SUCCESS: {r.choices[0].message.content.strip()}")
        except Exception as e:
            print(f"  FAILED: {str(e)}")
