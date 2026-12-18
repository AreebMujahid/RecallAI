from pathlib import Path
import fitz
from pptx import Presentation
from docx import Document


def extract_text(file_path: str, filename: str) -> str:
    suffix = Path(filename).suffix.lower()
    if suffix == ".pdf":
        with fitz.open(file_path) as pdf:
            return "\n".join(page.get_text("text") for page in pdf)
    if suffix in (".ppt", ".pptx"):
        presentation = Presentation(file_path)
        blocks = []
        for slide in presentation.slides:
            for shape in slide.shapes:
                if hasattr(shape, "text") and shape.text.strip():
                    blocks.append(shape.text)
        return "\n".join(blocks)
    if suffix == ".docx":
        document = Document(file_path)
        return "\n".join(paragraph.text for paragraph in document.paragraphs)
    if suffix == ".txt":
        return Path(file_path).read_text(encoding="utf-8", errors="replace")
    raise ValueError("Unsupported document type")
