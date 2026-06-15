import asyncio
import pytest
from app.resume.parser import parse_document

def test_parse_document_unsupported_format():
    with pytest.raises(ValueError) as excinfo:
        asyncio.run(parse_document(b"dummy content", "resume.txt"))
    assert "Unsupported file format" in str(excinfo.value)
