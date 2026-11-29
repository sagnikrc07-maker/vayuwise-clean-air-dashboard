function vayuColor(varName) {
  return "rgb(var(" + varName + ") / <alpha-value>)";
}
if (typeof tailwind !== "undefined") {
  tailwind.config = {
    darkMode: "class",
    theme: {
      extend: {
        colors: {
          "inverse-surface": vayuColor("--vayu-inverse-surface"),
          "surface-container-low": vayuColor("--vayu-surface-container-low"),
          "surface-container-lowest": vayuColor("--vayu-surface-container-lowest"),
          "on-secondary-fixed-variant": vayuColor("--vayu-on-secondary-fixed-variant"),
          "tertiary-container": vayuColor("--vayu-tertiary-container"),
          "surface-container-highest": vayuColor("--vayu-surface-container-highest"),
          "outline-variant": vayuColor("--vayu-outline-variant"),
          "on-primary-container": vayuColor("--vayu-on-primary-container"),
          "primary-fixed": vayuColor("--vayu-primary-fixed"),
          "primary-fixed-dim": vayuColor("--vayu-primary-fixed-dim"),
          "on-tertiary": vayuColor("--vayu-on-tertiary"),
          "on-error": vayuColor("--vayu-on-error"),
          "background": vayuColor("--vayu-background"),
          "outline": vayuColor("--vayu-outline"),
          "secondary-fixed": vayuColor("--vayu-secondary-fixed"),
          "error-container": vayuColor("--vayu-error-container"),
          "inverse-primary": vayuColor("--vayu-inverse-primary"),
          "tertiary-fixed": vayuColor("--vayu-tertiary-fixed"),
          "on-secondary-fixed": vayuColor("--vayu-on-secondary-fixed"),
          "on-error-container": vayuColor("--vayu-on-error-container"),
          "surface-container": vayuColor("--vayu-surface-container"),
          "on-tertiary-container": vayuColor("--vayu-on-tertiary-container"),
          "on-tertiary-fixed": vayuColor("--vayu-on-tertiary-fixed"),
          "tertiary": vayuColor("--vayu-tertiary"),
          "on-surface": vayuColor("--vayu-on-surface"),
          "on-primary-fixed": vayuColor("--vayu-on-primary-fixed"),
          "on-background": vayuColor("--vayu-on-background"),
          "secondary-container": vayuColor("--vayu-secondary-container"),
          "on-primary-fixed-variant": vayuColor("--vayu-on-primary-fixed-variant"),
          "secondary-fixed-dim": vayuColor("--vayu-secondary-fixed-dim"),
          "surface-dim": vayuColor("--vayu-surface-dim"),
          "surface-bright": vayuColor("--vayu-surface-bright"),
          "on-primary": vayuColor("--vayu-on-primary"),
          "surface-variant": vayuColor("--vayu-surface-variant"),
          "inverse-on-surface": vayuColor("--vayu-inverse-on-surface"),
          "error": vayuColor("--vayu-error"),
          "tertiary-fixed-dim": vayuColor("--vayu-tertiary-fixed-dim"),
          "surface": vayuColor("--vayu-surface"),
          "surface-container-high": vayuColor("--vayu-surface-container-high"),
          "surface-tint": vayuColor("--vayu-surface-tint"),
          "primary": vayuColor("--vayu-primary"),
          "primary-container": vayuColor("--vayu-primary-container"),
          "on-tertiary-fixed-variant": vayuColor("--vayu-on-tertiary-fixed-variant"),
          "on-surface-variant": vayuColor("--vayu-on-surface-variant"),
          "on-secondary": vayuColor("--vayu-on-secondary"),
          "secondary": vayuColor("--vayu-secondary"),
          "on-secondary-container": vayuColor("--vayu-on-secondary-container")
        },
        borderRadius: {
          DEFAULT: "0.25rem",
          lg: "0.5rem",
          xl: "0.75rem",
          full: "9999px"
        },
        spacing: {
          "gutter": "1.5rem",
          "margin": "1.5rem",
          "space-md": "1rem",
          "space-lg": "1.5rem",
          "gutter-sm": "1rem",
          "space-xl": "2.5rem",
          "margin-sm": "1rem",
          "space-xs": "0.25rem",
          "margin-lg": "3rem",
          "gutter-lg": "2rem",
          "space-sm": "0.5rem"
        },
        fontFamily: {
          "sans": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "system-ui", "sans-serif"],
          "body-md": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "display-hero": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "headline-sm": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "metric-large-mobile": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "display-hero-mobile": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "metric-sub": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "body-sm": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "label-sm": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "label-md": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "headline-lg": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "body-lg": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "metric-large": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "headline-lg-mobile": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"],
          "headline-md": ["'Plus Jakarta Sans'", "Nunito", "ui-sans-serif", "sans-serif"]
        },
        fontSize: {
          "display-hero": ["4.25rem", { lineHeight: "4.5rem", letterSpacing: "-0.025em", fontWeight: "800" }],
          "display-hero-mobile": ["2.75rem", { lineHeight: "3rem", letterSpacing: "-0.02em", fontWeight: "800" }],
          "metric-large": ["3.5rem", { lineHeight: "3.65rem", letterSpacing: "-0.025em", fontWeight: "800" }],
          "metric-large-mobile": ["2.35rem", { lineHeight: "2.5rem", letterSpacing: "-0.02em", fontWeight: "800" }],
          "metric-sub": ["1.2rem", { lineHeight: "1.45rem", letterSpacing: "-0.01em", fontWeight: "700" }],
          "headline-lg": ["2.05rem", { lineHeight: "2.5rem", letterSpacing: "-0.015em", fontWeight: "700" }],
          "headline-lg-mobile": ["1.55rem", { lineHeight: "1.95rem", letterSpacing: "-0.01em", fontWeight: "700" }],
          "headline-md": ["1.375rem", { lineHeight: "1.75rem", letterSpacing: "-0.01em", fontWeight: "700" }],
          "headline-sm": ["1.05rem", { lineHeight: "1.4rem", letterSpacing: "-0.005em", fontWeight: "700" }],
          "body-lg": ["1.05rem", { lineHeight: "1.65rem", letterSpacing: "0.005em", fontWeight: "400" }],
          "body-md": ["0.9375rem", { lineHeight: "1.45rem", letterSpacing: "0.005em", fontWeight: "400" }],
          "body-sm": ["0.835rem", { lineHeight: "1.28rem", letterSpacing: "0.008em", fontWeight: "400" }],
          "label-md": ["0.84rem", { lineHeight: "1.1rem", letterSpacing: "0.01em", fontWeight: "600" }],
          "label-sm": ["0.72rem", { lineHeight: "0.95rem", letterSpacing: "0.03em", fontWeight: "600" }]
        }
      }
    }
  };
}
