module.exports = {
  ci: {
    collect: {
      url: [
        "https://ladoorganics.in/",
        "https://ladoorganics.in/store",
        "https://ladoorganics.in/our-story",
      ],
      numberOfRuns: 3,
      settings: {
        preset: "desktop",
        throttlingMethod: "simulate",
        onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      },
    },
    assert: {
      // Explicit category gates only: accessibility and SEO block; performance
      // and best-practices warn while the production baseline is established.
      // Avoid the recommended preset's per-audit defaults, which make
      // non-applicable and diagnostic audits fail independently of these gates.
      assertions: {
        "categories:accessibility": ["error", { minScore: 0.90 }],
        "categories:best-practices": ["warn", { minScore: 0.85 }],
        "categories:seo": ["error", { minScore: 0.90 }],
        "categories:performance": ["warn", { minScore: 0.65 }],
      },
    },
    upload: {
      target: "filesystem",
      outputDir: "./.lighthouseci",
      reportFilenamePattern: "%%PATHNAME%%-%%DATETIME%%-report.%%EXTENSION%%",
    },
  },
};
