"""
SQLAlchemy ORM models.

Importing this package registers every model with `Base.metadata` — required
for Alembic autogenerate and for `create_all` in dev/test.

This is the ONLY __init__.py that must eagerly import submodules.
"""

from app.models.api_key import ApiKey
from app.models.audit_finding import AuditFinding
from app.models.audit_log import SecurityAuditLog
from app.models.phishing_feature import PhishingFeature
from app.models.report import Report
from app.models.scan import PhishingVerdict, Scan, ScanStatus, ScanType
from app.models.target import Target
from app.models.user import User
from app.models.webhook import WebhookEndpoint

__all__ = [
    "ApiKey",
    "AuditFinding",
    "PhishingFeature",
    "Report",
    "Scan",
    "ScanStatus",
    "ScanType",
    "PhishingVerdict",
    "SecurityAuditLog",
    "Target",
    "User",
    "WebhookEndpoint",
]
