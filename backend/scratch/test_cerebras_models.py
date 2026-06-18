import os
from dotenv import load_dotenv
import litellm
from litellm import completion

# Load env
parent_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(parent_dir, ".env"))

cerebras_key = os.getenv("CEREBRAS_API_KEY")
if cerebras_key:
    os.environ["CEREBRAS_API_KEY"] = cerebras_key
    for m in ["openai/gpt-oss-120b", "openai/zai-glm-4.7", "openai/llama-3.3-70b", "openai/llama-3.1-8b"]:
        print(f"Testing Cerebras with model {m}...")
        try:
            r = completion(
                model=m,
                messages=[{"role": "user", "content": "Say OK."}],
                api_key=cerebras_key,
                api_base="https://api.cerebras.ai/v1",
                request_timeout=10
            )
            print(f"  SUCCESS: {r.choices[0].message.content.strip()}")
        except Exception as e:
            print(f"  FAILED: {str(e)}")
else:
    print("No Cerebras API key found.")
