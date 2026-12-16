import { FeatureCard } from "./FeatureCard";
import { calculateEntropy } from "@/lib/utils/validators";
import { formatDomainAge } from "@/lib/utils/format";
import type { PhishingFeatures } from "@/lib/schemas/phishing.schema";

interface FeatureGridProps {
  features: PhishingFeatures;
}

type Sentiment = "positive" | "negative" | "neutral";

export function FeatureGrid({ features }: FeatureGridProps) {
  const sslSentiment: Sentiment = features.ssl_valid ? "positive" : "negative";
  const domainAgeSentiment: Sentiment =
    features.domain_age_days < 0
      ? "neutral"
      : features.domain_age_days < 30
        ? "negative"
        : features.domain_age_days < 180
          ? "neutral"
          : "positive";

  const entropy = features.url_entropy || calculateEntropy(String(features.url_length));
  const entropySentiment: Sentiment =
    entropy > 4.2 ? "negative" : entropy > 3.8 ? "neutral" : "positive";

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <FeatureCard
        label="Domain Age"
        value={formatDomainAge(features.domain_age_days)}
        description={
          features.domain_age_days < 0
            ? "Registration data unavailable"
            : features.domain_age_days < 30
              ? "Very recently registered"
              : "Registration confirmed"
        }
        sentiment={domainAgeSentiment}
      />

      <FeatureCard
        label="SSL Certificate"
        value={features.ssl_valid ? "Valid" : "Invalid"}
        description={
          features.ssl_self_signed
            ? "Self-signed certificate"
            : features.ssl_days_to_expiry > 0
              ? `Expires in ${features.ssl_days_to_expiry} days`
              : "Certificate has expired"
        }
        sentiment={sslSentiment}
      />

      <FeatureCard
        label="URL Length"
        value={`${features.url_length} chars`}
        description={
          features.url_length > 100
            ? "Unusually long"
            : features.url_length > 75
              ? "Above average"
              : "Normal length"
        }
        sentiment={
          features.url_length > 100
            ? "negative"
            : features.url_length > 75
              ? "neutral"
              : "positive"
        }
      />

      <FeatureCard
        label="Subdomains"
        value={features.num_dots}
        description={
          features.num_dots > 4
            ? "Deeply nested"
            : features.num_dots > 2
              ? "Moderate depth"
              : "Shallow"
        }
        sentiment={
          features.num_dots > 4
            ? "negative"
            : features.num_dots > 2
              ? "neutral"
              : "positive"
        }
      />

      <FeatureCard
        label="Host Type"
        value={features.has_ip_host ? "IP Address" : "Domain Name"}
        description={
          features.has_ip_host
            ? "Direct IP is a red flag"
            : "Uses a hostname"
        }
        sentiment={features.has_ip_host ? "negative" : "positive"}
      />

      <FeatureCard
        label="HTTPS"
        value={features.is_https}
        description={
          features.is_https
            ? "Secure transport"
            : "Unencrypted connection"
        }
        sentiment={features.is_https ? "positive" : "negative"}
      />

      <FeatureCard
        label="Special Chars"
        value={
          features.num_hyphens + features.num_underscores + features.num_slashes
        }
        description={
          features.has_at_symbol
            ? "Contains @ symbol"
            : "Count of - _ /"
        }
        sentiment={
          features.has_at_symbol
            ? "negative"
            : features.num_hyphens > 3
              ? "negative"
              : "neutral"
        }
      />

      <FeatureCard
        label="URL Entropy"
        value={entropy.toFixed(2)}
        description={
          entropy > 4.2
            ? "High randomness"
            : entropy > 3.8
              ? "Moderate randomness"
              : "Low randomness"
        }
        sentiment={entropySentiment}
      />

      <FeatureCard
        label="Punycode"
        value={features.punycode_detected}
        description={
          features.punycode_detected
            ? "Homoglyph attack risk"
            : "No unicode spoofing"
        }
        sentiment={features.punycode_detected ? "negative" : "positive"}
      />
    </div>
  );
}