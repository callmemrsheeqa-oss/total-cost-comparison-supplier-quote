# Total Cost Comparison & Supplier Quote

A single-page procurement website for comparing any number of supplier offers for one product in PKR. Open index.html or serve the repository root with any static web host. GitHub Pages can publish directly from main / (root).

Enter the requested quantity, then enter each supplier’s name, units per pack, price per pack and one-time delivery fee directly. Enter 0 for free delivery. Add or remove suppliers as needed and select Compare quotes. A complete pack is purchased even when it contains more units than requested. Unknown charges keep offers pending. Conditional discounts, taxes and complex delivery terms require a confirmed all-inclusive price and delivery fee.

The Question Bank includes 10 illustrative procurement scenarios. Load a question to fill the form; otherwise all fields start blank with placeholder suggestions. Clear form resets the workspace.

All totals are calculated locally. After comparing at least two complete offers, select English or Roman Urdu and choose **Explain this comparison**. Only then are numeric quote fields sent to the Vercel endpoint. Item and supplier names stay in the browser. Edits cancel any pending explanation.

The endpoint recomputes the breakdown using the same core.js and uses a server-side Qwen1.5-0.5B-Chat model with constrained decoding. JavaScript supplies the ranking, totals and savings. The model composes a brief rationale from fact-supported clauses in the requested language. A cold instance needs to download model weights; a failed request shows a separately labelled calculation summary and a retry button.

GitHub Pages serves main at the repository root. The Vercel project caspam-quote-explainer serves /api/explain. Set QUOTE_INTERNAL_SECRET as a sensitive production variable shared by the Node and Python functions for their internal signed calls. An optional AI_GATEWAY_API_KEY selects Vercel AI Gateway instead. Neither credential belongs in the browser. The Python inference function fetches a pinned open model at runtime. No end-user API key is needed.

Run both test files with Node. The endpoint test uses a test double and does not require model credentials.

Test: node test.cjs

## Procurement workspace

Open Menu / Question Bank to navigate. The original ten examples and six regional purchasing exercises contain **illustrative** stock and ratings. Clear Form starts a manual quote. The scenario budget and deadline are editable. A quote comparison shows the cost of fulfilling demand at quoted prices. Use Purchase Optimization to verify stock feasibility.

### Decision mathematics

All money calculations use PKR paisa. Buy whole packs, round the discounted goods once, apply confirmed percentage tax to the discounted goods (rounded once), then add delivery and other fixed fees once per supplier. Confirm that a quote follows this tax convention. Manually entered legacy quotes use zero optional discount, fees and tax when blank. Imported quotes require explicit confirmation of these amounts. Effective unit cost divides the final bill by required units.

Basic selection uses benefit-oriented min–max normalization. Lower cost, effective cost and delivery days are preferred. Quality, reliability, warranty months and credit days are benefits. TOPSIS uses vector normalization, weighted Euclidean distances and relative closeness. Identical profiles tie; an all-identical TOPSIS comparison gives 0.5. AHP uses reciprocal judgments, geometric means and an approximate consistency ratio (seven-criterion random index 1.32). Slider and AHP allocations use largest-remainder integer percentages. A positive-weight criterion requires evidence. Total cost and effective cost rank identically for a fixed demand; the effective-cost weight starts at zero.

The integer optimizer uses bounded dynamic programming. Pack counts are integers. Each positive pack count activates the supplier and incurs its fixed charges exactly once. Zero or a pack count between confirmed MOQ and stock capacity is allowed. States retain minimum cost by capped demand and number of active suppliers (zero, one, two or more). Nonnegative prices and nondecreasing rounded line costs permit stopping once demand is met, subject to MOQ and the required supplier count. Costs, stock limits, budget and delivery deadline are enforced. The optimality claim covers eligible confirmed offers only. A search limit of 200,000 transitions returns no optimality claim. Unknown stock and MOQ exclude a supplier. A blank budget or deadline imposes no limit. Payment terms use verified credit days for scoring; free-text terms remain available for review.

### Document processing and privacy

Select PDF, PNG, JPEG, XLS, XLSX or CSV. Text PDFs use PDF.js 4.10.38. Scanned pages and images use English Tesseract.js 5.1.1 OCR. Workbooks use SheetJS 0.20.3. Parsing runs locally. The browser fetches these optional libraries, OCR workers and language assets from their distributions. CSV parsing and the bundled Chart.js 4.4.8 work without those downloads. Review the source alongside editable extracted fields. For tabular files use one header row and one supplier/product per row. For individual documents use one quotation for one product. Sample headers: Supplier, Product, Qty, Units per pack, Price per pack, Delivery charge, Discount %, Tax %, Other fees, Available stock, Minimum packs. Tax and discount are percentage fields. Confirm actual percentages before applying. Unconfirmed charges leave an imported quote pending. When quoted quantities differ, enter the buyer's required quantity.

Optional AI interpretation sends up to 1,800 characters of extracted **text** to the existing Vercel project; binary files stay in the browser. The private pinned Qwen model maps source text into constrained JSON. Only verbatim source-supported values are accepted. Local label matches take precedence. The small model reads a bounded excerpt and can misclassify source values; verify against the original. Batch spreadsheet rows use local column mapping. The app does not persist uploads or include text in application logs. Limits: 10 files per batch, 12 MB/file, 12 PDF pages, 20 MP/image and 100 quotation rows per document. Use manual entry if a library, OCR, inference or a file format fails.

### Reports and deployment

Download CSV for quoted figures, ratings, calculated ranking, allocation, explanation and assumptions. Print / Save PDF uses the browser print dialog and includes generated analyses. Open Visual Analytics to explore chart values and sensitivity. Changing an offer clears all derived results.

GitHub Pages publishes the repository root on main. The existing Vercel project deploys api/explain.js, api/extract.js and the private api/local_model.py. Preserve the existing sensitive QUOTE_INTERNAL_SECRET on Vercel. Optional AI_GATEWAY_API_KEY affects explanations only. No new paid account is required. Pages uses the production Vercel domain. When forking, update allowed origins and the endpoint URLs. No build step. Run node test.cjs, node test-explanation.cjs and node test-procurement.cjs before publishing.

Reference projects reviewed for RFQ workflow, editable extraction and multi-criteria evaluation: KesariSingh-git/Supplier-Quote-Comparison-Tool, waleedamaged80-wam/AI-Supplier-Quotation-Comparison-Analysis, daongochan/Supplier_Selection_Decision_Support_System and tiya1433/QuotePilot. New procurement logic is implemented in this repository. Chart.js license is in vendor/chart-license.md.
