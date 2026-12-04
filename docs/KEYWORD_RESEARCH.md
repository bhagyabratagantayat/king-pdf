# LIVE KEYWORD RESEARCH REPORT — KING PDF (`kingpdf.web.app`)

**Research Timestamp:** `2026-12-04`
**Primary Data Sources Verified:**
1. Live Google Search Autocomplete (`suggestqueries.google.com/complete/search?client=firefox&gl=...&hl=en`) sampled across all **5 target markets**: India (`in`), United States (`us`), United Kingdom (`gb`), Canada (`ca`), and Australia (`au`) across 28 core seed queries (140 market queries stored verbatim in `autocomplete_keywords.json`).
2. Public Search Intent Analysis (`search_web`) covering transactional PDF queries across India and global English markets.
3. **Zero Fabricated Metrics Policy:** Paid search volume numbers, Google Ads CPC bids, and third-party SEO Difficulty scores (Google Keyword Planner / Ahrefs / Semrush / Google Search Console) are not connected to API credentials in this workspace and are explicitly marked **`UNKNOWN`** in `docs/keyword_research.csv`.

---

## 1. Key Market Insights Observed Live

### India (`gl=in`) — Primary Launch Market
- **Document File-Size Targets Dominate Autocomplete:** Top live autocomplete completions in India explicitly include KB/MB upload constraints driven by government exam portals (UPSC, SSC, JEE, NEET), passport/visa portals, and banking KYC:
  - `compress pdf to 200kb`, `compress pdf to 500kb`, `compress pdf to 100kb`, `compress pdf to 300kb`, `compress pdf to 1mb`, `compress pdf to 50kb`
  - `jpg to pdf 100 kb`, `jpg to pdf 300 kb`, `jpg to pdf 200kb`, `pdf to jpg converter 100 kb`, `merge pdf 500kb`
- **Local Document Security & Translation Workflows:**
  - `unlock pdf aadhar card` appears directly in India's top 10 autocomplete queries (reinforcing clear instructions in Unlock PDF: password-protected documents require the user's known authorized password; we never offer unauthorized cracking).
  - `sign pdf online with dsc` highlights demand for distinguishing graphic signatures from cryptographic digital signatures.
  - `translate pdf english to hindi`, `translate pdf english to odia`, `translate pdf hindi to english free` highlight Indian multilingual demand.

### United States (`gl=us`), UK (`gl=gb`), Canada (`gl=ca`) & Australia (`gl=au`)
- **Zero-Friction / No-Signup Modifiers:** Across `us`, `gb`, `ca`, and `au`, `"free"`, `"online free"`, `"free no sign up"`, and `"no account"` consistently rank in the top 5 autocomplete completions (`edit pdf online free no sign up`, `sign pdf online free no account`, `jpg to pdf free no sign up`, `fill pdf form online free no sign up`).
- **Platform & Precision Modifiers:** Desktop OS modifiers (`on mac`, `on iphone`, `on android`), quality modifiers (`without losing quality`, `high quality`), and developer workflow terms (`pdf to markdown converter for claude`, `pdf to markdown github`, `pdf to excel table`, `excel to pdf landscape`) reveal clean long-tail differentiation opportunities where bloated incumbents underperform.

---

## 2. Head Terms vs Long-Tail Strategy Separation
| Segment | Example Keywords | Expected Competition | Strategy |
| --- | --- | --- | --- |
| **Head Utility Terms** | `merge pdf`, `compress pdf`, `pdf to word`, `jpg to pdf`, `pdf tools` | High (dominated by established incumbents) | Build fast, indexable canonical tool pages (`/tools/...`) with `SoftwareApplication` + `FAQPage` markup, zero signup walls, and fast LCP (`< 2.5s`) |
| **India Size-Target Long-Tails** | `compress pdf to 100kb`, `compress pdf to 200kb`, `jpg to pdf 100 kb` | Low-Medium | Implement real adaptive KB-targeting in `compress-pdf`, surface preset helpers & honest size-floor explanations cleanly without thin doorway pages |
| **Privacy / Technical / Developer Long-Tails** | `redact pdf online free`, `sign pdf cryptographic`, `pdf to markdown`, `pdf to pdfa`, `edit pdf online free no sign up` | Low-Medium | Emphasize real technical differentiators (true content-stream redaction, PKCS#12 PAdES checks, guest access, zero forced registration) across tools & original guides |

---

## 3. Full Keyword Matrix Reference
See [`docs/keyword_research.csv`](file:///D:/TEST%20PROJECT/PDF%20SOFTWARE/docs/keyword_research.csv) for all 116+ mapped entries covering Groups **A through L** (`Keyword`, `Search Intent`, `Country`, `Estimated Monthly Search Volume`, `SEO Difficulty`, `Competition`, `CPC`, `Primary/Secondary`, `Target Landing Page`, `Priority`).
