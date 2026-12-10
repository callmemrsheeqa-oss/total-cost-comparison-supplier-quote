# Total Cost Comparison & Supplier Quote

A single-page procurement website for comparing any number of supplier offers for one product in PKR. Open dist/index.html or serve dist/ with any static web host.

Enter the requested quantity, paste each offer, select Extract quote details, verify the fields and compare. A complete pack is purchased even when it contains more units than requested. Delivery is a one-time cost. Unknown charges keep offers pending. Conditional discounts, taxes and complex delivery terms require a confirmed all-inclusive price and delivery fee.

Extraction uses the browser's on-device LanguageModel when an English model is already available. Other browsers use local format matching and editable inputs. Sample supported text: “12 notebooks per pack. PKR 1,200 per pack. Delivery: PKR 500 per order.” All calculations run locally. No quotes are stored or sent to a server.

Test: node test.cjs
