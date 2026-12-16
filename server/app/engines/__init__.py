"""
Engines package.

Engines are imported lazily by their callers — importing them here would
force-load heavy ML/network dependencies at app startup even for routes
that don't need them.
"""

__all__: list[str] = []