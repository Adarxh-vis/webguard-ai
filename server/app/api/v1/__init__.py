"""
API v1 package.

Intentionally minimal — sub-routers are imported directly by `router.py`.
Importing them here would trigger circular imports through `app.main`.
"""

__all__: list[str] = []