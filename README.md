# Total Cost Comparison & Supplier Quote

A single-page procurement website for comparing any number of supplier offers for one product in PKR. Open index.html or serve the repository root with any static web host. GitHub Pages can publish directly from main / (root).

Enter the requested quantity, then enter each supplier’s name, units per pack, price per pack and one-time delivery fee directly. Enter 0 for free delivery. Add or remove suppliers as needed and select Compare quotes. A complete pack is purchased even when it contains more units than requested. Unknown charges keep offers pending. Conditional discounts, taxes and complex delivery terms require a confirmed all-inclusive price and delivery fee.

The Question Bank includes 10 illustrative procurement scenarios. Load a question to fill the form; otherwise all fields start blank with placeholder suggestions. Clear form resets the workspace.

All totals are calculated locally. After comparing at least two complete offers, select English or Roman Urdu and choose **Explain this comparison**. Only then are numeric quote fields sent to the Vercel endpoint. Item and supplier names stay in the browser. Edits cancel any pending explanation.

The endpoint recomputes the breakdown using the same core.js and uses a server-side Qwen1.5-0.5B-Chat model with constrained decoding. JavaScript supplies the ranking, totals and savings. The model composes a brief rationale from fact-supported clauses in the requested language. A cold instance needs to download model weights; a failed request shows a separately labelled calculation summary and a retry button.

GitHub Pages serves main at the repository root. The Vercel project caspam-quote-explainer serves /api/explain. Set QUOTE_INTERNAL_SECRET as a sensitive production variable shared by the Node and Python functions for their internal signed calls. An optional AI_GATEWAY_API_KEY selects Vercel AI Gateway instead. Neither credential belongs in the browser. The Python inference function fetches a pinned open model at runtime. No end-user API key is needed.

Run both test files with Node. The endpoint test uses a test double and does not require model credentials.

Test: node test.cjs
