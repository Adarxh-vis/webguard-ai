import type { Finding } from "@/lib/schemas/finding.schema";

export interface CodeSnippet {
  language: string;
  label: string;
  code: string;
}

export function getRemediationSnippets(finding: Finding): CodeSnippet[] {
  const item = (finding.affected_item || "").toLowerCase();
  const title = (finding.title || "").toLowerCase();
  const cat = (finding.category || "").toLowerCase();

  // HSTS
  if (item.includes("strict-transport-security") || title.includes("hsts") || title.includes("strict-transport-security")) {
    return [
      {
        language: "nginx",
        label: "Nginx",
        code: `# Inside your server { ... } block\nadd_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;`,
      },
      {
        language: "apache",
        label: "Apache (.htaccess)",
        code: `# Ensure mod_headers is enabled\n<IfModule mod_headers.c>\n    Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"\n</IfModule>`,
      },
      {
        language: "javascript",
        label: "Node / Express (Helmet)",
        code: `const helmet = require("helmet");\napp.use(helmet.hsts({\n  maxAge: 31536000,\n  includeSubDomains: true,\n  preload: true,\n}));`,
      },
      {
        language: "python",
        label: "FastAPI / Starlette",
        code: `@app.middleware("http")\nasync def add_security_headers(request, call_next):\n    response = await call_next(request)\n    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload"\n    return response`,
      },
    ];
  }

  // Content-Security-Policy
  if (item.includes("content-security-policy") || title.includes("csp") || title.includes("content-security-policy")) {
    return [
      {
        language: "nginx",
        label: "Nginx",
        code: `add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; object-src 'none'; base-uri 'self';" always;`,
      },
      {
        language: "apache",
        label: "Apache (.htaccess)",
        code: `<IfModule mod_headers.c>\n    Header always set Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none';"\n</IfModule>`,
      },
      {
        language: "javascript",
        label: "Node / Express (Helmet)",
        code: `const helmet = require("helmet");\napp.use(helmet.contentSecurityPolicy({\n  directives: {\n    defaultSrc: ["'self'"],\n    scriptSrc: ["'self'"],\n    objectSrc: ["'none'"],\n  },\n}));`,
      },
      {
        language: "python",
        label: "FastAPI / Starlette",
        code: `response.headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; object-src 'none';"`,
      },
    ];
  }

  // X-Frame-Options
  if (item.includes("x-frame-options") || title.includes("frame-options") || title.includes("clickjacking")) {
    return [
      {
        language: "nginx",
        label: "Nginx",
        code: `add_header X-Frame-Options "DENY" always;\n# Or for same-origin iframing:\n# add_header X-Frame-Options "SAMEORIGIN" always;`,
      },
      {
        language: "apache",
        label: "Apache (.htaccess)",
        code: `<IfModule mod_headers.c>\n    Header always set X-Frame-Options "DENY"\n</IfModule>`,
      },
      {
        language: "javascript",
        label: "Node / Express (Helmet)",
        code: `const helmet = require("helmet");\napp.use(helmet.frameguard({ action: "deny" }));`,
      },
      {
        language: "python",
        label: "FastAPI / Starlette",
        code: `response.headers["X-Frame-Options"] = "DENY"`,
      },
    ];
  }

  // X-Content-Type-Options
  if (item.includes("x-content-type-options") || title.includes("nosniff") || title.includes("content-type-options")) {
    return [
      {
        language: "nginx",
        label: "Nginx",
        code: `add_header X-Content-Type-Options "nosniff" always;`,
      },
      {
        language: "apache",
        label: "Apache (.htaccess)",
        code: `<IfModule mod_headers.c>\n    Header always set X-Content-Type-Options "nosniff"\n</IfModule>`,
      },
      {
        language: "javascript",
        label: "Node / Express (Helmet)",
        code: `const helmet = require("helmet");\napp.use(helmet.noSniff());`,
      },
      {
        language: "python",
        label: "FastAPI / Starlette",
        code: `response.headers["X-Content-Type-Options"] = "nosniff"`,
      },
    ];
  }

  // Referrer-Policy
  if (item.includes("referrer-policy") || title.includes("referrer-policy")) {
    return [
      {
        language: "nginx",
        label: "Nginx",
        code: `add_header Referrer-Policy "strict-origin-when-cross-origin" always;`,
      },
      {
        language: "apache",
        label: "Apache (.htaccess)",
        code: `<IfModule mod_headers.c>\n    Header always set Referrer-Policy "strict-origin-when-cross-origin"\n</IfModule>`,
      },
      {
        language: "javascript",
        label: "Node / Express (Helmet)",
        code: `const helmet = require("helmet");\napp.use(helmet.referrerPolicy({ policy: "strict-origin-when-cross-origin" }));`,
      },
      {
        language: "python",
        label: "FastAPI / Starlette",
        code: `response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"`,
      },
    ];
  }

  // Permissions-Policy
  if (item.includes("permissions-policy") || title.includes("permissions-policy")) {
    return [
      {
        language: "nginx",
        label: "Nginx",
        code: `add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;`,
      },
      {
        language: "apache",
        label: "Apache (.htaccess)",
        code: `<IfModule mod_headers.c>\n    Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"\n</IfModule>`,
      },
      {
        language: "javascript",
        label: "Node / Express",
        code: `app.use((req, res, next) => {\n  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");\n  next();\n});`,
      },
      {
        language: "python",
        label: "FastAPI / Starlette",
        code: `response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"`,
      },
    ];
  }

  // Technology Disclosure (Server, X-Powered-By)
  if (item.includes("server") || item.includes("x-powered-by") || title.includes("technology disclosure")) {
    return [
      {
        language: "nginx",
        label: "Nginx",
        code: `# In http { ... } block\nserver_tokens off;`,
      },
      {
        language: "apache",
        label: "Apache (httpd.conf)",
        code: `ServerSignature Off\nServerTokens Prod`,
      },
      {
        language: "javascript",
        label: "Node / Express",
        code: `app.disable("x-powered-by");\n// Or with helmet:\nconst helmet = require("helmet");\napp.use(helmet.hidePoweredBy());`,
      },
      {
        language: "python",
        label: "FastAPI / Starlette",
        code: `from fastapi import FastAPI\n# FastApi does not send Server headers by default.\n# Ensure reverse-proxy (Nginx/Traefik) suppresses backend headers.`,
      },
    ];
  }

  // Insecure Cookie
  if (cat.includes("cookie") || item.includes("cookie") || title.includes("cookie")) {
    return [
      {
        language: "javascript",
        label: "Node / Express",
        code: `res.cookie("session_id", value, {\n  secure: true,        // Force HTTPS\n  httpOnly: true,      // Prevent XSS access\n  sameSite: "strict",  // Prevent CSRF\n});`,
      },
      {
        language: "python",
        label: "FastAPI / Python",
        code: `response.set_cookie(\n    key="session_id",\n    value=token,\n    httponly=True,\n    secure=True,\n    samesite="strict",\n)`,
      },
      {
        language: "nginx",
        label: "Nginx (Proxy Cookie Flags)",
        code: `proxy_cookie_flags ~ secure httponly samesite=strict;`,
      },
    ];
  }

  // CORS Misconfiguration
  if (cat.includes("cors") || item.includes("cors") || title.includes("cors")) {
    return [
      {
        language: "python",
        label: "FastAPI / Python",
        code: `from fastapi.middleware.cors import CORSMiddleware\n\napp.add_middleware(\n    CORSMiddleware,\n    allow_origins=["https://your-domain.com"], # Never use *\n    allow_credentials=True,\n    allow_methods=["GET", "POST", "PUT", "DELETE"],\n    allow_headers=["*"],\n)`,
      },
      {
        language: "javascript",
        label: "Node / Express",
        code: `const cors = require("cors");\napp.use(cors({\n  origin: ["https://your-domain.com"], // Whitelist specific domains\n  credentials: true,\n}));`,
      },
      {
        language: "nginx",
        label: "Nginx",
        code: `# Verify origin against whitelist\nif ($http_origin ~* "^https://(app\\.example\\.com)$") {\n    add_header Access-Control-Allow-Origin "$http_origin" always;\n    add_header Access-Control-Allow-Credentials "true" always;\n}`,
      },
    ];
  }

  // Fallback default
  return [
    {
      language: "text",
      label: "Guidance",
      code: finding.remediation,
    },
  ];
}
