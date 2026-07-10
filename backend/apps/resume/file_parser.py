"""
Utility module to extract raw text from PDF and DOCX files.
Uses PyPDF2 and python-docx.
"""
import io
import PyPDF2
import docx


def extract_text_from_pdf(file_obj) -> str:
    """Extract text from a PDF file-like object."""
    reader = PyPDF2.PdfReader(file_obj)
    text_content = []
    for page in reader.pages:
        page_text = page.extract_text()
        if page_text:
            text_content.append(page_text)
    return "\n".join(text_content)


def extract_text_from_docx(file_obj) -> str:
    """Extract text from a DOCX file-like object."""
    # python-docx Document expects a file path or file-like object
    # If file_obj is in memory, it works correctly.
    doc = docx.Document(file_obj)
    text_content = []
    for para in doc.paragraphs:
        if para.text:
            text_content.append(para.text)
    return "\n".join(text_content)


def extract_text(file_obj, file_type: str) -> str:
    """
    Dispatcher to extract text based on file extension/type.
    """
    file_type = file_type.lower().strip('.')
    if file_type == 'pdf':
        return extract_text_from_pdf(file_obj)
    elif file_type in ['docx', 'doc']:
        return extract_text_from_docx(file_obj)
    else:
        raise ValueError(f"Unsupported file type: {file_type}")
