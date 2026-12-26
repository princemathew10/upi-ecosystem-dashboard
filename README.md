# India UPI Ecosystem Analytics Dashboard (Oct 2025 – Nov 2026)

**[Live Interactive Dashboard → princemathew10.github.io/upi-ecosystem-dashboard](https://princemathew10.github.io/upi-ecosystem-dashboard/)**

An interactive, portfolio-grade analytics dashboard examining 14 months of **NPCI UPI Ecosystem Statistics** across **110 apps**, **57 remitter banks**, and **34 merchant categories (MCC)**. Built to showcase end-to-end **Data Analytics & AI-Augmented Engineering** skills — from star-schema normalization and statistical modeling to interactive executive visualization.

---

## Key Insights at a Glance

| Metric | Oct 2025 | Nov 2026 | Change | Takeaway |
| :--- | :---: | :---: | :---: | :--- |
| **Monthly Volume** | 20.23B | **24.51B** | **+22.2% YoY** | Peaked at **25.31B** in Oct 2026 |
| **Monthly Value** | ₹26.95L Cr | **₹31.06L Cr** | **+19.5% YoY** | Steady growth with slight ticket compression |
| **Avg Ticket Size** | ₹1,332 | **₹1,268** | **-₹64** | Deeper micro-payment & daily retail penetration |
| **Top-2 App Share** | 81.9% | **77.0%** | **-4.9 pp** | PhonePe + Google Pay duopoly steadily eroding |
| **HHI Concentration** | 3,485 | **3,158** | **-327 pts** | 14 consecutive months of de-concentration |
| **Business Decline (BD)** | 7.62% | **11.13%** | **+351 bps** | **97.6%** of all failures are BD, not Tech (0.27%) |

### Notable Findings
1. **Structural De-Concentration:** The Herfindahl-Hirschman Index (HHI) dropped every single month from **3,485 → 3,158**. Breakout challengers led YoY growth: **Slice SFB (+221.9%)**, **WhatsApp (+148.6%)**, **Navi (+123.7%, now 5.54% share)**, and **BHIM (+90.8%)**.
2. **The Hidden Reliability Story:** Core UPI infrastructure remains remarkably stable (Technical Decline at **0.27%** in Nov 2026). Meanwhile, **Business Declines** (insufficient funds, wrong PIN, daily limit hits) jumped **+351 bps** — concentrated heavily in payments banks (e.g., Airtel Payments Bank 22.5% BD, India Post Payments Bank 17.5% BD), while **ICICI Bank** leads at **95.3%** approval.
3. **Volume vs. Value Dichotomy (MCC):** Daily habits dominate volume (**Groceries 25.7% @ ₹235 ticket**, **Fast Food 9.7% @ ₹130**), whereas financial flows dominate value (**Securities Brokers: 6.4% value share from just 0.55% volume @ ₹7,211 ticket**; **Debt Collection: 9.5% value share @ ₹3,499 ticket**).
4. **High-Ticket Outliers:** **CRED** was the sole declining top-15 app (-7.0% YoY) yet maintains the highest average ticket size (**₹4,223**), vs. **FamApp by Trio** at **₹138** (teen/micro-payment niche).

---

## Dashboard Features

- **5 Analytical Views:**
  - **Overview:** Executive KPI cards, dual-axis Volume & Value chart, HHI + Top-2 share trend, Average Ticket trend, Decline Mix, and key insights.
  - **Apps & Competition:** Stacked market-share trajectory, Oct 2025 → Selected Month share-shift bar chart, Volume vs Ticket Size bubble matrix, and searchable/sortable leaderboard.
  - **Merchant Categories (MCC):** Toggle to exclude `Others (OTHR)`, top volume vs value charts, log-scale Volume vs Ticket matrix, and searchable MCC table.
  - **Remitter Banks:** Business vs Technical decline breakdown, Scale vs Approval scatter plot, and sortable reliability scorecard with performance tiers.
  - **Data Quality & Insights:** Star-schema ERD, live ETL audit log (`dq_log.csv`), strategic recommendations memo, and AI-fluency workflow summary.
- **Global Snapshot Selector:** Switch across all 14 months dynamically.
- **Dark & Light Themes:** Curated editorial palette with tabular monospace KPIs (`JetBrains Mono` + `Plus Jakarta Sans`).
- **One-Click CSV Export:** Download the active table/snapshot directly from the browser.

---

## Project Structure

```text
upi-ecosystem-dashboard/
├── index.html              # Semantic dashboard shell (5 interactive tabs)
├── css/
│   └── styles.css          # Editorial design system (light/dark themes, responsive grid)
├── js/
│   ├── dashboard_data.js   # Pre-aggregated 14-month star-schema bundle (zero CORS issues)
│   └── app.js              # Chart.js visualizations, sorting, filtering, CSV export
├── build_data.py           # Reproducible Python ETL script (CSV → JSON/JS bundle)
├── data/
│   ├── dim_app.csv         # 110 UPI apps & bank apps
│   ├── dim_bank.csv        # 57 remitter banks
│   ├── dim_mcc.csv         # 34 merchant categories
│   ├── dim_month.csv       # 14 months (Oct 2025 – Nov 2026)
│   ├── fact_apps.csv       # 1,293 monthly app records
│   ├── fact_mcc.csv        # 420 monthly MCC records
│   ├── fact_remitter.csv   # 700 monthly bank reliability records
│   ├── dq_log.csv          # Audited data cleaning log (14 summary rows removed)
│   └── upi_analysis.ipynb  # Exploratory analysis notebook
└── README.md
```

---

## Publish to GitHub Pages in 60 Seconds

1. Create a new public repository on GitHub (e.g., `upi-ecosystem-dashboard`).
2. Push this folder to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "feat: add interactive India UPI ecosystem analytics dashboard"
   git branch -M main
   git remote add origin https://github.com/<your-username>/upi-ecosystem-dashboard.git
   git push -u origin main
   ```
3. Go to **Settings → Pages → Build and deployment → Source: Deploy from a branch (`main` / `/root`)**.
4. Your live dashboard will be available at `https://<your-username>.github.io/upi-ecosystem-dashboard/`.

### Rebuild Data Locally
```bash
python3 build_data.py
```

---

## Data Source & Quality Notes
- Source: **NPCI UPI Ecosystem Statistics** (cleaned star-schema extract covering Oct 2025 – Nov 2026).
- Referential integrity: **0 unmapped keys** across all fact tables (`fact_apps`, `fact_mcc`, `fact_remitter`).
- Audit trail: 14 non-data summary rows removed from monthly MCC extracts (1 per month), logged in `data/dq_log.csv`.
