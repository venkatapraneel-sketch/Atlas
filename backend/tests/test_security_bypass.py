import pytest
import os
from unittest.mock import patch
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from app.utils.security import verify_token


def test_bypass_inactive_outside_development():
    # Force _BYPASS_ENABLED to False simulating non-development environments
    with patch("app.utils.security._BYPASS_ENABLED", False):
        credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="bypass-token-for-testing")
        with pytest.raises(HTTPException) as exc_info:
            verify_token(credentials)
        assert exc_info.value.status_code == 401


def test_bypass_active_in_development_with_correct_token():
    with patch("app.utils.security._BYPASS_ENABLED", True), \
         patch("app.utils.security._BYPASS_TOKEN", "my-secret-test-token"):
        credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="my-secret-test-token")
        payload = verify_token(credentials)
        assert payload["sub"] == "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY"


def test_bypass_fails_in_development_with_wrong_token():
    with patch("app.utils.security._BYPASS_ENABLED", True), \
         patch("app.utils.security._BYPASS_TOKEN", "my-secret-test-token"):
        credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="wrong-token")
        with pytest.raises(HTTPException):
            verify_token(credentials)


def test_require_admin_valid_role():
    from app.utils.security import require_admin
    # Role admin should be accepted
    with patch("app.utils.security._BYPASS_ENABLED", False):
        payload = {"sub": "user_admin", "role": "admin"}
        assert require_admin(payload) == payload


def test_require_admin_invalid_role():
    from app.utils.security import require_admin
    # Non-admin roles should raise 403 HTTPException
    with patch("app.utils.security._BYPASS_ENABLED", False):
        payload = {"sub": "user_regular", "role": "member"}
        with pytest.raises(HTTPException) as exc_info:
            require_admin(payload)
        assert exc_info.value.status_code == 403
        assert "Admin privileges required" in exc_info.value.detail