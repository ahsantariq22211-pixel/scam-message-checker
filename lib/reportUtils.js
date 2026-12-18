export function formatDateTime(dateValue) {
  if (!dateValue) return "—";
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(dateValue));
  } catch {
    return "—";
  }
}

export function formatShortDate(dateValue) {
  if (!dateValue) return "—";
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(dateValue));
  } catch {
    return "—";
  }
}

export function formatRelativeTime(dateValue) {
  if (!dateValue) return "No activity yet";
  try {
    const diffMs = Date.now() - new Date(dateValue).getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d ago`;
    return formatShortDate(dateValue);
  } catch {
    return "—";
  }
}

export function getScoreColorClasses(score) {
  if (score >= 70) {
    return {
      bar: "bg-gradient-to-r from-red-500 to-rose-600",
      text: "text-red-600 dark:text-red-400",
    };
  }
  if (score >= 35) {
    return {
      bar: "bg-gradient-to-r from-amber-400 to-orange-500",
      text: "text-amber-600 dark:text-amber-400",
    };
  }
  return {
    bar: "bg-gradient-to-r from-emerald-500 to-green-600",
    text: "text-emerald-600 dark:text-emerald-400",
  };
}

export function formatAnalysisReportText(check) {
  const score =
    typeof check.riskScore === "number"
      ? check.riskScore
      : check.riskLevel === "high"
        ? 88
        : check.riskLevel === "medium"
          ? 55
          : 15;
  const reasonsList = (check.reasons || [])
    .map((r, i) => `  ${i + 1}. ${r}`)
    .join("\n");

  return [
    "=== FraudRadar Scam Analysis Report ===",
    `Date: ${formatDateTime(check.createdAt)}`,
    `Risk Level: ${(check.riskLevel || "unknown").toUpperCase()}`,
    `Risk Score: ${score}%`,
    `Language: ${check.language === "roman-urdu" ? "Roman Urdu" : "English"}`,
    "",
    "--- Analyzed Message ---",
    check.message || "",
    "",
    "--- Warning Signs / Reasons ---",
    reasonsList || "  None listed",
    "",
    "--- Recommended Advice ---",
    check.advice || "",
    "=======================================",
  ].join("\n");
}

export function downloadAnalysisFile(check, format = "txt") {
  const idPart = (check._id || Date.now()).toString().slice(-6);
  let content;
  let mimeType;
  let extension;

  if (format === "json") {
    content = JSON.stringify(
      {
        brand: "FraudRadar",
        exportedAt: new Date().toISOString(),
        id: check._id,
        checkedAt: check.createdAt,
        riskLevel: check.riskLevel,
        riskScore: check.riskScore,
        language: check.language || "en",
        message: check.message,
        reasons: check.reasons || [],
        advice: check.advice,
      },
      null,
      2
    );
    mimeType = "application/json;charset=utf-8";
    extension = "json";
  } else {
    content = formatAnalysisReportText(check);
    mimeType = "text/plain;charset=utf-8";
    extension = "txt";
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `fraudradar-report-${idPart}.${extension}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
