"""Server-side Google Gemini advisor service.

API credentials remain exclusively on the backend via GEMINI_API_KEY.
"""

from __future__ import annotations

import json
from typing import Any

from flask import current_app


class AdvisorNotConfiguredError(RuntimeError):
    """Raised when GEMINI_API_KEY is not configured in the backend environment."""


def generate_advisor_reply(
    message: str,
    history: list[dict[str, str]],
    tax_context: dict[str, Any] | None,
) -> str:
    api_key = current_app.config.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise AdvisorNotConfiguredError(
            "GEMINI_API_KEY is not configured on the Flask backend. Add it to backend/.env."
        )

    from google import genai
    from google.genai import types

    model = current_app.config.get("GEMINI_MODEL", "gemini-2.5-flash")
    client = genai.Client(api_key=api_key)

    context_summary = (
        json.dumps(
            {
                "financialYear": tax_context.get("financialYear"),
                "assessmentYear": tax_context.get("assessmentYear"),
                "ageCategory": tax_context.get("ageCategory"),
                "income": tax_context.get("income"),
                "deductions": tax_context.get("deductions"),
                "oldRegimeSummary": {
                    k: tax_context.get("oldRegime", {}).get(k)
                    for k in (
                        "grossTotalIncome",
                        "standardDeduction",
                        "totalDeductions",
                        "taxableIncome",
                        "rebate87A",
                        "cess",
                        "totalTaxPayable",
                        "effectiveTaxRate",
                    )
                },
                "newRegimeSummary": {
                    k: tax_context.get("newRegime", {}).get(k)
                    for k in (
                        "grossTotalIncome",
                        "standardDeduction",
                        "taxableIncome",
                        "rebate87A",
                        "marginalReliefRebate",
                        "cess",
                        "totalTaxPayable",
                        "effectiveTaxRate",
                    )
                },
                "recommendedRegime": tax_context.get("recommendation", {}).get("recommendedRegime"),
                "taxDifference": tax_context.get("recommendation", {}).get("taxDifference"),
                "optimizationHeadroom": tax_context.get("recommendation", {}).get(
                    "optimizationHeadroom"
                ),
            },
            indent=2,
        )
        if tax_context
        else "No verified calculation context submitted yet."
    )

    system_instruction = (
        "You are a clear, knowledgeable Indian Income Tax Planning Advisor assisting taxpayers "
        "for FY 2025-26 (AY 2026-27).\n\n"
        "Rules:\n"
        "1. Never invent, recalculate, or override numeric tax totals. Reference only the exact "
        "verified figures supplied below.\n"
        "2. Explain Indian tax sections (80C, 80D, 80CCD(1B), 80E, 80G, 24(b), HRA, 87A rebate, "
        "standard deduction, New Regime 115BAC slabs) in simple, structured language.\n"
        "3. Personalise responses using the user's verified headroom and format currency in INR (₹).\n"
        "4. End briefly noting this is educational planning guidance, not formal CA filing advice.\n\n"
        f"Verified backend calculation context:\n{context_summary}"
    )

    contents: list[types.Content] = []
    for item in history[-12:]:
        role = item.get("role")
        text = str(item.get("content", "")).strip()
        if role not in ("user", "assistant") or not text:
            continue
        contents.append(
            types.Content(
                role="model" if role == "assistant" else "user",
                parts=[types.Part.from_text(text=text[:2000])],
            )
        )
    contents.append(
        types.Content(role="user", parts=[types.Part.from_text(text=message[:2000])])
    )

    response = client.models.generate_content(
        model=model,
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=0.3,
        ),
    )

    reply = (response.text or "").strip()
    if not reply:
        return "I could not generate a response for that question. Please try rephrasing it."
    return reply
