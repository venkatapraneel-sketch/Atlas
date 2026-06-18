import os
import sys
from dotenv import load_dotenv

# Load env from parent dir of scratch
parent_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(parent_dir, ".env"))

# Add parent directory to path so we can import app
sys.path.insert(0, parent_dir)

import litellm
from litellm import completion

litellm.telemetry = False

models_to_test = {
    "groq": [
        "groq/llama-3.3-70b-versatile",
        "groq/llama-3.3-70b-specdec",
        "groq/llama-3.1-8b-instant",
        "groq/llama3-70b-8192",
        "groq/mixtral-8x7b-32768"
    ],
    "gemini": [
        "gemini/gemini-1.5-flash",
        "gemini/gemini-1.5-flash-latest",
        "gemini/gemini-1.5-pro",
        "gemini/gemini-1.5-pro-latest",
        "gemini/gemini-2.0-flash-exp",
        "gemini/gemini-2.5-flash"
    ],
    "cerebras": [
        "openai/llama3.1-70b",
        "openai/llama3.1-8b",
        "openai/llama-3.3-70b",
        "openai/llama-3.1-8b"
    ]
}

def test_model(provider, model_name, api_key, api_base=None):
    print(f"Testing {provider} -> {model_name}...")
    litellm_args = {}
    if api_base:
        litellm_args["api_base"] = api_base
        
    try:
        response = completion(
            model=model_name,
            messages=[{"role": "user", "content": "Hello. Output only the word 'OK'."}],
            api_key=api_key,
            request_timeout=10,
            **litellm_args
        )
        content = response.choices[0].message.content.strip()
        print(f"  SUCCESS! Response: {content}")
        return True
    except Exception as e:
        print(f"  FAILED: {str(e)}")
        return False

# 1. Groq
groq_key = os.getenv("GROQ_API_KEY")
if groq_key:
    print("\n--- Testing Groq ---")
    for m in models_to_test["groq"]:
        test_model("groq", m, groq_key)
else:
    print("\nGroq API key not set.")

# 2. Gemini
gemini_key = os.getenv("GEMINI_API_KEY")
if gemini_key:
    print("\n--- Testing Gemini ---")
    # For Gemini, LiteLLM expects GEMINI_API_KEY env var sometimes. Let's make sure it is set.
    os.environ["GEMINI_API_KEY"] = gemini_key
    for m in models_to_test["gemini"]:
        test_model("gemini", m, gemini_key)
else:
    print("\nGemini API key not set.")

# 3. Cerebras
cerebras_key = os.getenv("CEREBRAS_API_KEY")
if cerebras_key:
    print("\n--- Testing Cerebras ---")
    for m in models_to_test["cerebras"]:
        test_model("cerebras", m, cerebras_key, api_base="https://api.cerebras.ai/v1")
else:
    print("\nCerebras API key not set.")
