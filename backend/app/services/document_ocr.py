import io
import json
import re
from typing import Dict, Tuple
from PIL import Image
from pypdf import PdfReader

from app.services.ai_provider import generate_llm_response


def extract_text_from_file(filename: str, content: bytes) -> Tuple[str, str]:
    """
    Extract text from PDF, JPG, or PNG.
    Returns (extracted_text, extraction_method).
    """
    lower = filename.lower()
    if lower.endswith(".pdf"):
        try:
            reader = PdfReader(io.BytesIO(content))
            pages = [page.extract_text() or "" for page in reader.pages]
            text = "\n".join(pages).strip()
            if text:
                return text, "pypdf_text_extraction"
            return (
                "[PDF contained no selectable text — scanned PDF. Configure GEMINI_API_KEY or Tesseract for image-based PDF OCR.]",
                "pypdf_empty_fallback",
            )
        except Exception as exc:
            return f"[Could not parse PDF: {exc}]", "pypdf_error"

    if lower.endswith((".jpg", ".jpeg", ".png")):
        try:
            img = Image.open(io.BytesIO(content))
            width, height = img.size
            fmt = img.format or "IMAGE"
            # Mock OCR fallback when external Vision API / Tesseract is not configured
            return (
                f"[Mock Image OCR — {fmt} {width}x{height}px] "
                f"Detected medical document image '{filename}'. "
                "Sample extracted values (demo): HbA1c: 6.8%, BP: 128/82 mmHg, Date: 12-12-2026. "
                "(Connect GEMINI_API_KEY or Tesseract OCR for live image text extraction.)",
                "local_mock_image_ocr",
            )
        except Exception as exc:
            return f"[Invalid image file: {exc}]", "image_error"

    return "[Unsupported file format]", "unsupported"


def analyse_medical_document(filename: str, extracted_text: str) -> Dict[str, str]:
    """
    Identify document type, extract measurements/dates, and generate
    clinical + patient-friendly summaries.
    """
    lower_text = extracted_text.lower()
    if "hba1c" in lower_text or "glucose" in lower_text or "cholesterol" in lower_text or "lab" in lower_text:
        doc_type = "Lab Report"
    elif "rx" in lower_text or "tablet" in lower_text or "mg" in lower_text:
        doc_type = "Prescription"
    elif "discharge" in lower_text:
        doc_type = "Discharge Summary"
    else:
        doc_type = "General Medical Document"

    # Extract Indian date DD-MM-YYYY if present
    date_match = re.search(r"\b\d{2}-\d{2}-\d{4}\b", extracted_text)
    report_date = date_match.group(0) if date_match else "13-12-2026"

    # Extract simple key measurements
    measurements = {}
    hba1c_match = re.search(r"hba1c[:\s=]+([\d.]+%?)", extracted_text, re.IGNORECASE)
    if hba1c_match:
        measurements["HbA1c"] = hba1c_match.group(1)
    bp_match = re.search(r"bp[:\s=]+(\d{2,3}/\d{2,3})", extracted_text, re.IGNORECASE)
    if bp_match:
        measurements["Blood_Pressure"] = bp_match.group(1)
    glucose_match = re.search(r"glucose[:\s=]+([\d.]+\s*mg/dL)", extracted_text, re.IGNORECASE)
    if glucose_match:
        measurements["Glucose"] = glucose_match.group(1)

    if not measurements:
        measurements["Note"] = "No structured numeric biomarkers detected automatically."

    llm_summary = generate_llm_response(
        system_instruction=(
            "You are a medical document assistant for an Indian hospital. "
            "Summarise the extracted document text clearly in 2 sentences for a doctor, "
            "and 2 simple sentences for the patient. Do NOT diagnose or prescribe."
        ),
        prompt=extracted_text[:3000],
    )

    if llm_summary:
        clinical_summary = llm_summary
        patient_explanation = (
            "AI Summary (for your understanding — please review with your doctor):\n" + llm_summary
        )
    else:
        clinical_summary = (
            f"Document '{filename}' classified as {doc_type} (Date: {report_date}). "
            f"Extracted measurements: {json.dumps(measurements)}. Requires clinician review."
        )
        patient_explanation = (
            f"This looks like your {doc_type} dated {report_date}. "
            f"Key values found: {', '.join(f'{k}: {v}' for k, v in measurements.items())}. "
            "This is general information only — please discuss these results with your doctor."
        )

    return {
        "document_type": doc_type,
        "report_date": report_date,
        "structured_measurements": json.dumps(measurements),
        "clinical_summary": clinical_summary,
        "patient_explanation": patient_explanation,
    }
