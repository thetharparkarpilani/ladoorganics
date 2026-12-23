const origin = (process.env.LADO_LIGHTHOUSE_ORIGIN || "https://ladoorganics.in").replace(/\/$/, "");

module.exports = {
  ci: {
    collect: {
      url: [`${origin}/`, `${origin}/store`, `${origin}/our-story`],
      numberOfRuns: process.env.GITHUB_EVENT_NAME === "pull_request" ? 1 : 3,
      settings: {
        preset: "desktop",
        throttlingMethod: "simulate",
        onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      },
    },
    assert: {
      // Accessibility audit-level gates run against the merged pull-request build; SEO is blocking. Performance remains a warning-only
      // baseline while image delivery and bundle size are improved incrementally.
      assertions: {
        "categories:accessibility": ["error", { minScore: 0.90 }],
        "categories:best-practices": ["warn", { minScore: 0.85 }],
        "categories:seo": ["error", { minScore: 0.90 }],
        "categories:performance": ["warn", { minScore: 0.65 }],
        "aria-allowed-role": ["error", { minScore: 0.9 }],
        "color-contrast": ["error", { minScore: 0.9 }],
        "heading-order": ["error", { minScore: 0.9 }],
        "label": ["error", { minScore: 0.9 }],
        "label-content-name-mismatch": ["error", { minScore: 0.9 }],
      },
    },
    upload: {
      target: "filesystem",
      outputDir: "./.lighthouseci",
      reportFilenamePattern: "%%PATHNAME%%-%%DATETIME%%-report.%%EXTENSION%%",
    },
  },
};
