"""
Report generation service.

Renders a completed scan into a PDF or JSON payload. Stores artifacts on
the configured backend (local filesystem or S3) and returns a signed URL
or streamed buffer.

For simplicity and offline usage, we render PDFs in-memory with ReportLab
and stream them directly to the client. Storage-backed generation is a
future extension (`generate()` returns a storage key).
"""

from __future__ import annotations

import io
import json
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.engines.vuln.scoring import grade_for
from app.logging import get_logger
from app.models.audit_finding import AuditFinding
from app.models.scan import Scan

log = get_logger(__name__)


# Color palette (hex, matching frontend)
SEVERITY_COLORS: dict[str, str] = {
    "CRITICAL": "#dc2626",
    "HIGH": "#ea580c",
    "MEDIUM": "#d97706",
    "LOW": "#0284c7",
    "INFO": "#64748b",
}


# Service
class ReportService:
    """Renders a scan into a PDF or JSON buffer."""

    def __init__(self, output_dir: str | None = None) -> None:
        self.output_dir = output_dir or settings.REPORT_OUTPUT_DIR

    # Public API
    async def build_json(
        self, db: AsyncSession, scan: Scan
    ) -> dict[str, Any]:
        """Assemble a JSON-serializable report payload."""
        findings = await self._load_findings(db, scan.id)

        phishing_data: dict[str, Any] | None = None
        if scan.scan_type.value == "PHISHING":
            from app.models.phishing_feature import PhishingFeature

            pf_result = await db.execute(
                select(PhishingFeature).where(PhishingFeature.scan_id == scan.id)
            )
            pf = pf_result.scalar_one_or_none()
            if pf is not None:
                phishing_data = {
                    "model_version": pf.model_version,
                    "probability": pf.probability,
                    "features": pf.features,
                    "flags": pf.flags or [],
                }

        return {
            "meta": {
                "generated_at": datetime.now(tz=timezone.utc).isoformat(),
                "generator": "WebGuard AI",
                "version": settings.APP_VERSION,
                "environment": settings.ENVIRONMENT,
            },
            "scan": {
                "id": str(scan.id),
                "target_url": scan.target_url,
                "domain": scan.domain,
                "scan_type": scan.scan_type.value,
                "status": scan.status.value,
                "safety_score": scan.safety_score,
                "grade": grade_for(scan.safety_score)[0],
                "phishing_verdict": scan.phishing_verdict.value
                if scan.phishing_verdict
                else None,
                "phishing_confidence": scan.phishing_confidence,
                "summary": scan.summary,
                "error_message": scan.error_message,
                "created_at": scan.created_at.isoformat(),
                "started_at": scan.started_at.isoformat()
                if scan.started_at
                else None,
                "completed_at": scan.completed_at.isoformat()
                if scan.completed_at
                else None,
            },
            "phishing_data": phishing_data,
            "findings": [
                {
                    "id": str(f.id),
                    "title": f.title,
                    "severity": f.severity.value,
                    "category": f.category.value,
                    "cwe_id": f.cwe_id,
                    "affected_item": f.affected_item,
                    "description": f.description,
                    "remediation": f.remediation,
                    "raw_evidence": f.raw_evidence,
                    "created_at": f.created_at.isoformat(),
                }
                for f in findings
            ],
        }

    def render_pdf_from_payload(
        self, payload: dict[str, Any]
    ) -> io.BytesIO:
        """Render a PDF from the JSON payload built by `build_json`."""
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=LETTER,
            leftMargin=0.75 * inch,
            rightMargin=0.75 * inch,
            topMargin=0.75 * inch,
            bottomMargin=0.75 * inch,
            title=f"WebGuard AI Report — {payload['scan']['domain']}",
            author="WebGuard AI",
        )

        styles = self._build_styles()

        scan = payload["scan"]
        if scan.get("scan_type") == "PHISHING":
            return self._render_phishing_pdf(payload, styles, doc, buffer)

        story: list[Any] = []
        findings = payload["findings"]

        # Title block
        story.append(Paragraph("WebGuard AI — Audit Report", styles["H1"]))
        story.append(
            Paragraph(
                f"Generated {payload['meta']['generated_at']}",
                styles["Meta"],
            )
        )
        story.append(Spacer(1, 0.2 * inch))

        # Summary box
        story.append(self._render_summary_table(scan, styles))
        story.append(Spacer(1, 0.3 * inch))

        # Findings
        if findings:
            story.append(Paragraph("Findings", styles["H2"]))
            story.append(Spacer(1, 0.1 * inch))

            # Group by severity in priority order
            order = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"]
            for sev in order:
                bucket = [f for f in findings if f["severity"] == sev]
                if not bucket:
                    continue

                story.append(
                    Paragraph(
                        f'<font color="{SEVERITY_COLORS[sev]}">'
                        f"{sev} ({len(bucket)})</font>",
                        styles["H3"],
                    )
                )

                for finding in bucket:
                    story.append(self._render_finding(finding, styles))
                    story.append(Spacer(1, 0.08 * inch))

                story.append(Spacer(1, 0.15 * inch))
        else:
            story.append(Paragraph("No findings detected.", styles["Body"]))
            story.append(
                Paragraph(
                    "This target passed all checks performed by the "
                    "WebGuard AI audit engine.",
                    styles["Meta"],
                )
            )

        # Footer note
        story.append(Spacer(1, 0.4 * inch))
        story.append(PageBreak())
        story.append(Paragraph("About this report", styles["H3"]))
        story.append(
            Paragraph(
                "This audit was performed non-destructively and reflects the "
                "state of the target at the time of scanning. Findings should "
                "be reviewed by qualified security personnel before acting. "
                "Only scan targets you own or have explicit authorization to "
                "test.",
                styles["Meta"],
            )
        )

        doc.build(story)
        buffer.seek(0)
        return buffer

    def _render_phishing_pdf(
        self,
        payload: dict[str, Any],
        styles: dict[str, ParagraphStyle],
        doc: SimpleDocTemplate,
        buffer: io.BytesIO,
    ) -> io.BytesIO:
        """Render a dedicated Phishing Inspection report into PDF."""
        story: list[Any] = []
        scan = payload["scan"]
        phishing = payload.get("phishing_data") or {}
        verdict = scan.get("phishing_verdict") or "UNKNOWN"
        verdict_colors = {
            "LEGITIMATE": "#16a34a",
            "SUSPICIOUS": "#d97706",
            "PHISHING": "#dc2626",
        }
        v_color = verdict_colors.get(verdict, "#64748b")

        # Title block
        story.append(Paragraph("WebGuard AI — Phishing Inspection Report", styles["H1"]))
        story.append(
            Paragraph(
                f"Generated {payload['meta']['generated_at']}",
                styles["Meta"],
            )
        )
        story.append(Spacer(1, 0.2 * inch))

        # Summary box
        conf_val = scan.get("phishing_confidence")
        confidence_str = f"{float(conf_val) * 100:.1f}%" if conf_val is not None else "N/A"
        rows = [
            [
                Paragraph("<b>Target URL</b>", styles["Body"]),
                Paragraph(scan["target_url"], styles["Mono"]),
            ],
            [
                Paragraph("<b>Domain</b>", styles["Body"]),
                Paragraph(scan["domain"], styles["Body"]),
            ],
            [
                Paragraph("<b>Verdict</b>", styles["Body"]),
                Paragraph(f'<b><font color="{v_color}">{verdict}</font></b>', styles["Body"]),
            ],
            [
                Paragraph("<b>Safety Score</b>", styles["Body"]),
                Paragraph(f"<b>{scan['safety_score']} / 100</b>", styles["Body"]),
            ],
            [
                Paragraph("<b>ML Confidence</b>", styles["Body"]),
                Paragraph(confidence_str, styles["Body"]),
            ],
            [
                Paragraph("<b>Analyzed At</b>", styles["Body"]),
                Paragraph(scan.get("completed_at") or scan.get("created_at") or "—", styles["Body"]),
            ],
        ]
        # Check for brand impersonation flag
        brand_flag = next((f for f in (phishing.get("flags") or []) if f.get("code") == "brand_impersonation"), None)
        if brand_flag:
            rows.insert(3, [
                Paragraph("<b>Targeted Brand</b>", styles["Body"]),
                Paragraph(f'<b><font color="#dc2626">{brand_flag.get("label")}</font></b>', styles["Body"]),
            ])

        table = Table(rows, colWidths=[1.8 * inch, 4.7 * inch])
        table.setStyle(
            TableStyle([
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f1f5f9")),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#e2e8f0")),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ])
        )
        story.append(table)
        story.append(Spacer(1, 0.25 * inch))

        # Heuristic Flags
        flags = phishing.get("flags") or []
        story.append(Paragraph(f"Heuristic Risk Flags ({len(flags)})", styles["H2"]))
        story.append(Spacer(1, 0.08 * inch))

        if flags:
            for flag in flags:
                sev = flag.get("severity", "MEDIUM")
                f_color = SEVERITY_COLORS.get(sev, "#64748b")
                header = Paragraph(f'<font color="{f_color}"><b>[{sev}] {flag.get("label", flag.get("code", "Flag"))}</b></font>', styles["Body"])
                items = [header]
                if flag.get("description"):
                    items.append(Spacer(1, 0.04 * inch))
                    items.append(Paragraph(flag["description"], styles["Body"]))
                flag_table = Table([[items]], colWidths=[6.5 * inch])
                flag_table.setStyle(TableStyle([
                    ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#fafafa")),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]))
                story.append(flag_table)
                story.append(Spacer(1, 0.08 * inch))
        else:
            story.append(Paragraph("No suspicious heuristic flags triggered. The URL does not exhibit common deceptive URL patterns.", styles["Body"]))
            story.append(Spacer(1, 0.15 * inch))

        # Features & Intelligence
        features = phishing.get("features") or {}
        if features:
            story.append(Spacer(1, 0.15 * inch))
            story.append(Paragraph("Domain & Threat Intelligence", styles["H2"]))
            story.append(Spacer(1, 0.08 * inch))

            feat_rows = [
                [
                    Paragraph("<b>Domain Age</b>", styles["Body"]),
                    Paragraph(f"{features.get('domain_age_days', 'Unknown')} days", styles["Body"]),
                    Paragraph("<b>SSL Validity</b>", styles["Body"]),
                    Paragraph("Valid" if features.get("ssl_valid") else "Invalid / None", styles["Body"]),
                ],
                [
                    Paragraph("<b>SSL Expiry</b>", styles["Body"]),
                    Paragraph(f"{features.get('ssl_days_to_expiry', 'Unknown')} days", styles["Body"]),
                    Paragraph("<b>Self-Signed SSL</b>", styles["Body"]),
                    Paragraph("Yes" if features.get("ssl_self_signed") else "No", styles["Body"]),
                ],
                [
                    Paragraph("<b>URL Entropy</b>", styles["Body"]),
                    Paragraph(f"{features.get('url_entropy', 'N/A')}", styles["Body"]),
                    Paragraph("<b>Punycode Detected</b>", styles["Body"]),
                    Paragraph("Yes" if features.get("punycode_detected") else "No", styles["Body"]),
                ],
                [
                    Paragraph("<b>IP Hostname</b>", styles["Body"]),
                    Paragraph("Yes" if features.get("has_ip_host") else "No", styles["Body"]),
                    Paragraph("<b>Redirect Patterns</b>", styles["Body"]),
                    Paragraph("Detected" if features.get("has_double_slash_redirect") else "None", styles["Body"]),
                ],
            ]
            f_table = Table(feat_rows, colWidths=[1.6 * inch, 1.65 * inch, 1.6 * inch, 1.65 * inch])
            f_table.setStyle(TableStyle([
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f8fafc")),
                ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#f8fafc")),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#e2e8f0")),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]))
            story.append(f_table)

        # Footer note
        story.append(Spacer(1, 0.4 * inch))
        story.append(Paragraph("About this report", styles["H3"]))
        story.append(
            Paragraph(
                "This phishing analysis is based on machine learning probability models and real-time "
                "heuristics. Always exercise caution before submitting credentials or sensitive information "
                "to unverified domains.",
                styles["Meta"],
            )
        )

        doc.build(story)
        buffer.seek(0)
        return buffer

    async def render(
        self,
        db: AsyncSession,
        scan: Scan,
        fmt: str = "pdf",
    ) -> tuple[io.BytesIO, str, str]:
        """
        Return `(buffer, filename, content_type)` ready to stream.
        """
        payload = await self.build_json(db, scan)

        short_id = str(scan.id)[:8]
        domain = scan.domain.replace("/", "_")

        if fmt == "json":
            data = json.dumps(payload, indent=2, default=str).encode("utf-8")
            buffer = io.BytesIO(data)
            filename = f"webguard-audit-{domain}-{short_id}.json"
            content_type = "application/json"
        elif fmt == "sarif":
            sarif = self.build_sarif_from_payload(payload)
            data = json.dumps(sarif, indent=2, default=str).encode("utf-8")
            buffer = io.BytesIO(data)
            filename = f"webguard-audit-{domain}-{short_id}.sarif"
            content_type = "application/sarif+json"
        else:
            buffer = self.render_pdf_from_payload(payload)
            filename = f"webguard-audit-{domain}-{short_id}.pdf"
            content_type = "application/pdf"

        log.info(
            "report_rendered",
            scan_id=str(scan.id),
            format=fmt,
            filename=filename,
        )
        return buffer, filename, content_type

    def build_sarif_from_payload(self, payload: dict[str, Any]) -> dict[str, Any]:
        """Build SARIF 2.1.0 JSON for GitHub Code Scanning & CI/CD pipelines."""
        level_map = {
            "CRITICAL": "error",
            "HIGH": "error",
            "MEDIUM": "warning",
            "LOW": "note",
            "INFO": "note",
        }
        scan_info = payload["scan"]
        findings = payload.get("findings") or []

        rules: list[dict[str, Any]] = []
        seen_rules: set[str] = set()
        results: list[dict[str, Any]] = []

        for f in findings:
            rule_id = f.get("cwe_id") or f"WG-{f['category']}"
            if rule_id not in seen_rules:
                seen_rules.add(rule_id)
                rules.append(
                    {
                        "id": rule_id,
                        "name": f["title"],
                        "shortDescription": {"text": f["title"]},
                        "fullDescription": {"text": f["description"]},
                        "help": {"text": f["remediation"]},
                        "properties": {"category": f["category"], "severity": f["severity"]},
                    }
                )
            results.append(
                {
                    "ruleId": rule_id,
                    "level": level_map.get(f["severity"], "warning"),
                    "message": {
                        "text": f"{f['title']} — {f['description']} Remediation: {f['remediation']}"
                    },
                    "locations": [
                        {
                            "physicalLocation": {
                                "artifactLocation": {
                                    "uri": f.get("affected_item") or scan_info["target_url"]
                                }
                            }
                        }
                    ],
                }
            )

        return {
            "$schema": "https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json",
            "version": "2.1.0",
            "runs": [
                {
                    "tool": {
                        "driver": {
                            "name": "WebGuard AI",
                            "version": settings.APP_VERSION,
                            "informationUri": "https://webguard.ai",
                            "rules": rules,
                        }
                    },
                    "results": results,
                }
            ],
        }

    # Storage-backed generation (deferred)
    def generate(self, scan_id: str, fmt: str = "pdf") -> str:
        """
        Persist a report to storage and return its key.
        Currently unused — Celery task calls `render()` directly for streaming.
        """
        raise NotImplementedError(
            "Persistent report generation is a future extension"
        )

    # Internal
    async def _load_findings(
        self, db: AsyncSession, scan_id: UUID
    ) -> list[AuditFinding]:
        result = await db.execute(
            select(AuditFinding)
            .where(AuditFinding.scan_id == scan_id)
            .order_by(AuditFinding.created_at)
        )
        return list(result.scalars().all())

    def _build_styles(self) -> dict[str, ParagraphStyle]:  # type: ignore[no-any-return]
        base = getSampleStyleSheet()

        return {
            "H1": ParagraphStyle(
                "H1",
                parent=base["Heading1"],
                fontSize=22,
                leading=26,
                textColor=colors.HexColor("#0f172a"),
                spaceAfter=6,
            ),
            "H2": ParagraphStyle(
                "H2",
                parent=base["Heading2"],
                fontSize=16,
                leading=20,
                textColor=colors.HexColor("#1e293b"),
                spaceBefore=6,
                spaceAfter=6,
            ),
            "H3": ParagraphStyle(
                "H3",
                parent=base["Heading3"],
                fontSize=12,
                leading=16,
                textColor=colors.HexColor("#334155"),
                spaceBefore=6,
                spaceAfter=4,
            ),
            "Body": ParagraphStyle(
                "Body",
                parent=base["BodyText"],
                fontSize=10,
                leading=14,
                textColor=colors.HexColor("#0f172a"),
            ),
            "Meta": ParagraphStyle(
                "Meta",
                parent=base["BodyText"],
                fontSize=9,
                leading=13,
                textColor=colors.HexColor("#64748b"),
            ),
            "Mono": ParagraphStyle(
                "Mono",
                parent=base["Code"],
                fontName="Courier",
                fontSize=8,
                leading=11,
                textColor=colors.HexColor("#334155"),
            ),
        }

    def _render_summary_table(
        self, scan: dict[str, Any], styles: dict[str, ParagraphStyle]
    ) -> Table:
        grade = scan.get("grade", "—")

        rows = [
            [
                Paragraph("<b>Target</b>", styles["Body"]),
                Paragraph(scan["target_url"], styles["Mono"]),
            ],
            [
                Paragraph("<b>Domain</b>", styles["Body"]),
                Paragraph(scan["domain"], styles["Body"]),
            ],
            [
                Paragraph("<b>Scan type</b>", styles["Body"]),
                Paragraph(scan["scan_type"], styles["Body"]),
            ],
            [
                Paragraph("<b>Safety score</b>", styles["Body"]),
                Paragraph(
                    f"<b>{scan['safety_score']} / 100</b> (Grade {grade})",
                    styles["Body"],
                ),
            ],
            [
                Paragraph("<b>Completed</b>", styles["Body"]),
                Paragraph(scan.get("completed_at") or "—", styles["Body"]),
            ],
        ]

        table = Table(rows, colWidths=[1.5 * inch, 5 * inch])
        table.setStyle(
            TableStyle(
                [
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f1f5f9")),
                    ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                    ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#e2e8f0")),
                    ("LEFTPADDING", (0, 0), (-1, -1), 8),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        return table

    def _render_finding(
        self, finding: dict[str, Any], styles: dict[str, ParagraphStyle]
    ) -> Table:
        color = SEVERITY_COLORS.get(finding["severity"], "#64748b")

        header = Paragraph(
            f'<font color="{color}"><b>{finding["title"]}</b></font>',
            styles["Body"],
        )

        meta_parts: list[str] = []
        if finding.get("cwe_id"):
            meta_parts.append(finding["cwe_id"])
        meta_parts.append(finding["category"])
        meta_line = " · ".join(meta_parts)

        affected = Paragraph(
            f'<b>Affected:</b> <font face="Courier">{finding["affected_item"]}</font>',
            styles["Body"],
        )

        description = Paragraph(finding["description"], styles["Body"])

        remediation = Paragraph(
            f'<b>Remediation:</b><br/>{finding["remediation"].replace(chr(10), "<br/>")}',
            styles["Body"],
        )

        block_items: list[Any] = [header]

        if meta_line:
            block_items.append(Paragraph(meta_line, styles["Meta"]))

        block_items.append(Spacer(1, 0.05 * inch))
        block_items.append(affected)
        block_items.append(Spacer(1, 0.05 * inch))
        block_items.append(description)
        block_items.append(Spacer(1, 0.05 * inch))
        block_items.append(remediation)

        if finding.get("raw_evidence"):
            evidence = finding["raw_evidence"][:800].replace("\n", "<br/>")
            block_items.append(Spacer(1, 0.05 * inch))
            block_items.append(Paragraph("<b>Evidence:</b>", styles["Meta"]))
            block_items.append(Paragraph(evidence, styles["Mono"]))

        wrapper = Table([[block_items]], colWidths=[6.5 * inch])
        wrapper.setStyle(
            TableStyle(
                [
                    ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#fafafa")),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                    ("TOPPADDING", (0, 0), (-1, -1), 8),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                ]
            )
        )
        return wrapper


__all__ = ["ReportService"]