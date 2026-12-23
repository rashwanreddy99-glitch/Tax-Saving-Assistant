"""AI Tax Advisor chat and persisted conversation thread endpoints."""

from __future__ import annotations

import json

from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.extensions import db
from app.models import ChatMessage, ChatThread, TaxCalculation, utc_now_iso
from app.schemas import (
    ValidationError,
    validate_age_category,
    validate_deductions,
    validate_financial_year,
    validate_income,
)
from app.services.gemini_service import AdvisorNotConfiguredError, generate_advisor_reply
from app.services.tax_engine import calculate_tax

advisor_bp = Blueprint("advisor", __name__, url_prefix="/api/advisor")


def _resolve_verified_context(body: dict, user_id: str | None) -> tuple[dict | None, str | None]:
    """Never trust client-supplied tax totals; load owned record or recompute server-side."""
    calc_id = body.get("calculationId")
    if calc_id and user_id:
        owned = TaxCalculation.query.filter_by(id=str(calc_id), user_id=user_id).first()
        if owned:
            return json.loads(owned.payload_json), owned.id

    raw_ctx = body.get("taxContext")
    if isinstance(raw_ctx, dict) and isinstance(raw_ctx.get("income"), dict):
        try:
            fy = validate_financial_year(raw_ctx.get("financialYear", "2025-26"))
            age = validate_age_category(raw_ctx.get("ageCategory", "under60"))
            income = validate_income(raw_ctx.get("income", {}))
            deductions = validate_deductions(raw_ctx.get("deductions", {}), salary=income["salary"])
            return calculate_tax(fy, age, income, deductions), None
        except ValidationError:
            return None, None
    return None, None


@advisor_bp.post("/chat")
@jwt_required(optional=True)
def chat():
    body = request.get_json(silent=True) or {}
    message = str(body.get("message", "")).strip()
    if not message:
        return jsonify({"error": "Please enter a question for the Tax Advisor."}), 400
    if len(message) > 2000:
        return jsonify({"error": "Message must be 2000 characters or fewer."}), 400

    history = body.get("history") if isinstance(body.get("history"), list) else []
    user_id = get_jwt_identity()
    thread_id = body.get("threadId")
    thread = None
    if user_id and thread_id:
        thread = ChatThread.query.filter_by(id=str(thread_id), user_id=user_id).first()
        if not thread:
            return jsonify({"error": "Conversation thread not found."}), 404

    verified_context, verified_calc_id = _resolve_verified_context(body, user_id)

    try:
        reply = generate_advisor_reply(message, history, verified_context)
    except AdvisorNotConfiguredError as exc:
        return jsonify({"error": str(exc)}), 503
    except Exception as exc:
        current_app.logger.exception("Gemini advisor request failed: %s", exc)
        return jsonify({"error": "AI Tax Advisor service is temporarily unavailable."}), 502

    # Persist chat turn if authenticated
    if user_id:
        if not thread:
            title = message[:42] + ("…" if len(message) > 42 else "")
            thread = ChatThread(user_id=user_id, title=title)
            db.session.add(thread)
            db.session.flush()

        db.session.add(
            ChatMessage(
                thread_id=thread.id,
                user_id=user_id,
                role="user",
                content=message,
                calculation_id=verified_calc_id,
            )
        )
        db.session.add(
            ChatMessage(
                thread_id=thread.id,
                user_id=user_id,
                role="assistant",
                content=reply,
                calculation_id=verified_calc_id,
            )
        )
        thread.updated_at = utc_now_iso()
        db.session.commit()
        return jsonify({"reply": reply, "threadId": thread.id})

    return jsonify({"reply": reply})


@advisor_bp.get("/threads")
@jwt_required()
def list_threads():
    threads = (
        ChatThread.query.filter_by(user_id=get_jwt_identity())
        .order_by(ChatThread.updated_at.desc())
        .all()
    )
    return jsonify([t.to_dict(include_messages=True) for t in threads])


@advisor_bp.post("/threads")
@jwt_required()
def create_thread():
    body = request.get_json(silent=True) or {}
    title = str(body.get("title") or "New Tax Consultation").strip()[:140]
    thread = ChatThread(user_id=get_jwt_identity(), title=title)
    db.session.add(thread)
    db.session.commit()
    return jsonify(thread.to_dict(include_messages=True)), 201


@advisor_bp.get("/threads/<string:thread_id>")
@jwt_required()
def get_thread(thread_id: str):
    thread = ChatThread.query.filter_by(id=thread_id, user_id=get_jwt_identity()).first()
    if not thread:
        return jsonify({"error": "Conversation thread not found."}), 404
    return jsonify(thread.to_dict(include_messages=True))


@advisor_bp.patch("/threads/<string:thread_id>")
@jwt_required()
def rename_thread(thread_id: str):
    thread = ChatThread.query.filter_by(id=thread_id, user_id=get_jwt_identity()).first()
    if not thread:
        return jsonify({"error": "Conversation thread not found."}), 404

    body = request.get_json(silent=True) or {}
    title = str(body.get("title", "")).strip()[:140]
    if not title:
        return jsonify({"error": "Thread title cannot be empty."}), 400

    thread.title = title
    thread.updated_at = utc_now_iso()
    db.session.commit()
    return jsonify(thread.to_dict(include_messages=True))


@advisor_bp.delete("/threads/<string:thread_id>")
@jwt_required()
def delete_thread(thread_id: str):
    thread = ChatThread.query.filter_by(id=thread_id, user_id=get_jwt_identity()).first()
    if not thread:
        return jsonify({"error": "Conversation thread not found."}), 404
    db.session.delete(thread)
    db.session.commit()
    return jsonify({"ok": True, "deletedId": thread_id})


@advisor_bp.get("/messages")
@jwt_required()
def list_messages():
    user_id = get_jwt_identity()
    query = ChatMessage.query.filter_by(user_id=user_id)
    thread_id = request.args.get("threadId")
    if thread_id:
        query = query.filter_by(thread_id=thread_id)
    items = query.order_by(ChatMessage.created_at.asc()).all()
    return jsonify([m.to_dict() for m in items])
