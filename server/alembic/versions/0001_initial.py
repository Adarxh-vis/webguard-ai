"""initial schema

Revision ID: 0001_initial
Revises:
Create Date: 2025-01-15 00:00:00.000000

Creates the full WebGuard AI schema:
    - users
    - targets
    - scan_records
    - phishing_features
    - audit_findings
    - reports
    - api_keys
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


# revision identifiers, used by Alembic.
revision: str = "0001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# --------------------------------------------
# Upgrade
# --------------------------------------------
def upgrade() -> None:
    # -------------------------------------
    # users
    # -------------------------------------
    op.create_table(
        "users",
        sa.Column(
            "id",
            sa.String(36),
            primary_key=True,
            server_default=sa.text("(UUID())"),
            nullable=False,
        ),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("1"),
        ),
        sa.Column(
            "is_superuser",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.Column("avatar_url", sa.String(length=512), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("id", name="pk_users"),
        sa.UniqueConstraint("email", name="uq_users_email"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_users_is_active", "users", ["is_active"])

    # -------------------------------------
    # targets
    # -------------------------------------
    op.create_table(
        "targets",
        sa.Column(
            "id",
            sa.String(36),
            primary_key=True,
            server_default=sa.text("(UUID())"),
            nullable=False,
        ),
        sa.Column("domain", sa.String(length=255), nullable=False),
        sa.Column("base_url", sa.String(length=2048), nullable=False),
        sa.Column(
            "scan_count",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("id", name="pk_targets"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_targets_domain", "targets", ["domain"])
    # base_url is too long for a unique index in MySQL — hash it
    op.create_index("uq_targets_base_url", "targets", [sa.text("base_url(768)")], unique=True)

    # -------------------------------------
    # scan_records
    # -------------------------------------
    op.create_table(
        "scan_records",
        sa.Column(
            "id",
            sa.String(36),
            primary_key=True,
            server_default=sa.text("(UUID())"),
            nullable=False,
        ),
        sa.Column("user_id", sa.String(36), nullable=True),
        sa.Column("target_id", sa.String(36), nullable=True),
        sa.Column("target_url", sa.String(length=2048), nullable=False),
        sa.Column("domain", sa.String(length=255), nullable=False),
        sa.Column(
            "scan_type",
            sa.Enum("PHISHING", "AUDIT", "COMPREHENSIVE", name="scan_type_enum"),
            nullable=False,
        ),
        sa.Column(
            "status",
            sa.Enum("QUEUED", "RUNNING", "COMPLETED", "FAILED", name="scan_status_enum"),
            nullable=False,
            server_default=sa.text("'QUEUED'"),
        ),
        sa.Column(
            "safety_score",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("100"),
        ),
        sa.Column(
            "phishing_verdict",
            sa.Enum("LEGITIMATE", "SUSPICIOUS", "PHISHING", name="phishing_verdict_enum"),
            nullable=True,
        ),
        sa.Column("phishing_confidence", sa.Float(), nullable=True),
        sa.Column("summary", sa.JSON(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("id", name="pk_scan_records"),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name="fk_scan_records_user_id_users",
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["target_id"],
            ["targets.id"],
            name="fk_scan_records_target_id_targets",
            ondelete="CASCADE",
        ),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_scans_user_created", "scan_records", ["user_id", "created_at"])
    op.create_index("ix_scans_status", "scan_records", ["status"])
    op.create_index("ix_scans_type_status", "scan_records", ["scan_type", "status"])
    op.create_index("ix_scans_target_created", "scan_records", ["target_id", "created_at"])

    # -------------------------------------
    # phishing_features
    # -------------------------------------
    op.create_table(
        "phishing_features",
        sa.Column(
            "id",
            sa.String(36),
            primary_key=True,
            server_default=sa.text("(UUID())"),
            nullable=False,
        ),
        sa.Column("scan_id", sa.String(36), nullable=False),
        sa.Column("model_version", sa.String(length=50), nullable=False),
        sa.Column("features", sa.JSON(), nullable=False),
        sa.Column("probability", sa.Float(), nullable=False),
        sa.Column("flags", sa.JSON(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("id", name="pk_phishing_features"),
        sa.ForeignKeyConstraint(
            ["scan_id"],
            ["scan_records.id"],
            name="fk_phishing_features_scan_id_scan_records",
            ondelete="CASCADE",
        ),
        sa.UniqueConstraint("scan_id", name="uq_phishing_features_scan_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index(
        "ix_phishing_features_model_version",
        "phishing_features",
        ["model_version"],
    )

    # -------------------------------------
    # audit_findings
    # -------------------------------------
    op.create_table(
        "audit_findings",
        sa.Column(
            "id",
            sa.String(36),
            primary_key=True,
            server_default=sa.text("(UUID())"),
            nullable=False,
        ),
        sa.Column("scan_id", sa.String(36), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column(
            "severity",
            sa.Enum("CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO", name="finding_severity_enum"),
            nullable=False,
        ),
        sa.Column(
            "category",
            sa.Enum(
                "MISSING_SECURITY_HEADER",
                "WEAK_SECURITY_HEADER",
                "INSECURE_COOKIE",
                "CORS_MISCONFIGURATION",
                "SSL_TLS_ISSUE",
                "INFO_DISCLOSURE",
                "INPUT_VALIDATION",
                "CSRF_PROTECTION",
                "AUTHENTICATION",
                "SESSION_MANAGEMENT",
                "MISCELLANEOUS",
                name="finding_category_enum",
            ),
            nullable=False,
        ),
        sa.Column("cwe_id", sa.String(length=50), nullable=True),
        sa.Column("affected_item", sa.Text(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("remediation", sa.Text(), nullable=False),
        sa.Column("raw_evidence", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("id", name="pk_audit_findings"),
        sa.ForeignKeyConstraint(
            ["scan_id"],
            ["scan_records.id"],
            name="fk_audit_findings_scan_id_scan_records",
            ondelete="CASCADE",
        ),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_findings_scan", "audit_findings", ["scan_id"])
    op.create_index("ix_findings_severity", "audit_findings", ["severity"])
    op.create_index("ix_findings_scan_severity", "audit_findings", ["scan_id", "severity"])
    op.create_index("ix_findings_category", "audit_findings", ["category"])

    # -------------------------------------
    # reports
    # -------------------------------------
    op.create_table(
        "reports",
        sa.Column(
            "id",
            sa.String(36),
            primary_key=True,
            server_default=sa.text("(UUID())"),
            nullable=False,
        ),
        sa.Column("scan_id", sa.String(36), nullable=False),
        sa.Column(
            "format",
            sa.Enum("PDF", "JSON", name="report_format_enum"),
            nullable=False,
        ),
        sa.Column(
            "storage_backend",
            sa.Enum("LOCAL", "S3", name="storage_backend_enum"),
            nullable=False,
            server_default=sa.text("'LOCAL'"),
        ),
        sa.Column("storage_key", sa.Text(), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=True),
        sa.Column("content_type", sa.String(length=100), nullable=False),
        sa.Column(
            "status",
            sa.Enum("PENDING", "READY", "FAILED", name="report_status_enum"),
            nullable=False,
            server_default=sa.text("'PENDING'"),
        ),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("id", name="pk_reports"),
        sa.ForeignKeyConstraint(
            ["scan_id"],
            ["scan_records.id"],
            name="fk_reports_scan_id_scan_records",
            ondelete="CASCADE",
        ),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_reports_scan", "reports", ["scan_id"])
    op.create_index("ix_reports_scan_format", "reports", ["scan_id", "format"])
    op.create_index("ix_reports_status", "reports", ["status"])

    # -------------------------------------
    # api_keys
    # -------------------------------------
    op.create_table(
        "api_keys",
        sa.Column(
            "id",
            sa.String(36),
            primary_key=True,
            server_default=sa.text("(UUID())"),
            nullable=False,
        ),
        sa.Column("user_id", sa.String(36), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("prefix", sa.String(length=20), nullable=False),
        sa.Column("key_hash", sa.String(length=128), nullable=False),
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("1"),
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("id", name="pk_api_keys"),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name="fk_api_keys_user_id_users",
            ondelete="CASCADE",
        ),
        sa.UniqueConstraint("key_hash", name="uq_api_keys_key_hash"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_api_keys_user", "api_keys", ["user_id"])
    op.create_index("ix_api_keys_prefix", "api_keys", ["prefix"])


# --------------------------------------------
# Downgrade
# --------------------------------------------
def downgrade() -> None:
    op.drop_index("ix_api_keys_prefix", table_name="api_keys")
    op.drop_index("ix_api_keys_user", table_name="api_keys")
    op.drop_table("api_keys")

    op.drop_index("ix_reports_status", table_name="reports")
    op.drop_index("ix_reports_scan_format", table_name="reports")
    op.drop_index("ix_reports_scan", table_name="reports")
    op.drop_table("reports")

    op.drop_index("ix_findings_category", table_name="audit_findings")
    op.drop_index("ix_findings_scan_severity", table_name="audit_findings")
    op.drop_index("ix_findings_severity", table_name="audit_findings")
    op.drop_index("ix_findings_scan", table_name="audit_findings")
    op.drop_table("audit_findings")

    op.drop_index("ix_phishing_features_model_version", table_name="phishing_features")
    op.drop_table("phishing_features")

    op.drop_index("ix_scans_target_created", table_name="scan_records")
    op.drop_index("ix_scans_type_status", table_name="scan_records")
    op.drop_index("ix_scans_status", table_name="scan_records")
    op.drop_index("ix_scans_user_created", table_name="scan_records")
    op.drop_table("scan_records")

    op.drop_index("uq_targets_base_url", table_name="targets")
    op.drop_index("ix_targets_domain", table_name="targets")
    op.drop_table("targets")

    op.drop_index("ix_users_is_active", table_name="users")
    op.drop_table("users")