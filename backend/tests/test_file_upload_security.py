import pytest
import io
import zipfile
from app.resume.parser import parse_document


@pytest.mark.anyio
async def test_parse_document_valid_pdf_magic_bytes(monkeypatch):
    # Mock MarkItDown conversion
    class MockMarkItDownResult:
        text_content = "Parsed PDF Content"

    class MockMarkItDown:
        def convert(self, path):
            return MockMarkItDownResult()

    monkeypatch.setattr("app.resume.parser.MarkItDown", MockMarkItDown)

    # Valid PDF magic bytes
    pdf_bytes = b"%PDF-1.4\nSome text content"
    result = await parse_document(pdf_bytes, "my_resume.pdf")
    assert result == "Parsed PDF Content"


@pytest.mark.anyio
async def test_parse_document_invalid_magic_bytes():
    # Attempting to send bad bytes with PDF name should be rejected by content verification
    bad_bytes = b"EXE_OR_MALICIOUS_BYTES_HERE"
    with pytest.raises(ValueError, match="Unsupported file format or invalid file content."):
        await parse_document(bad_bytes, "my_resume.pdf")


@pytest.mark.anyio
async def test_parse_document_zip_bomb():
    # Build a simulated zip bomb in-memory by writing 51MB of nulls
    bio = io.BytesIO()
    with zipfile.ZipFile(bio, "w") as zf:
        zf.writestr("[Content_Types].xml", b"\x00" * (51 * 1024 * 1024))
    
    zip_bomb_bytes = bio.getvalue()
    with pytest.raises(ValueError, match="potential zip-bomb detected"):
        await parse_document(zip_bomb_bytes, "my_resume.docx")


@pytest.mark.anyio
async def test_parse_document_non_docx_zip():
    # Build a simple zip that is NOT a docx
    bio = io.BytesIO()
    with zipfile.ZipFile(bio, "w") as zf:
        zf.writestr("some_other_file.txt", b"Hello World")
    
    zip_bytes = bio.getvalue()
    with pytest.raises(ValueError, match="Zip file does not contain valid Word document structure"):
        await parse_document(zip_bytes, "my_resume.docx")
