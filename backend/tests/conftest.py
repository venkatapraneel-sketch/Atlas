import os
import pytest

# Ensure these environment variables are set before any app code imports them
os.environ["ENVIRONMENT"] = "development"
os.environ["ATLAS_DEV_BYPASS_TOKEN"] = "test-only-token-set-in-conftest"

@pytest.fixture
def dev_auth_headers():
    return {"Authorization": f"Bearer {os.environ['ATLAS_DEV_BYPASS_TOKEN']}"}