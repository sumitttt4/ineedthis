"use client";

import { useMemo, useState } from "react";
import Button from "@/components/_ui/button";
import { CopyButton, Field, Segmented, StatCard, downloadBlob, fieldCls, monoCls } from "./panel-shared";

const CURRENCIES = [
  { code: "USD", symbol: "$", pdfPrefix: "USD " },
  { code: "INR", symbol: "₹", pdfPrefix: "INR " },
  { code: "EUR", symbol: "€", pdfPrefix: "EUR " },
  { code: "GBP", symbol: "£", pdfPrefix: "GBP " },
  { code: "CAD", symbol: "CA$", pdfPrefix: "CAD " },
  { code: "AUD", symbol: "A$", pdfPrefix: "AUD " },
] as const;

function money(n: number, symbol: string) {
  return `${symbol}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Strip characters outside WinAnsi so pdf-lib standard Helvetica never throws. */
function pdfSafe(s: string) {
  return s.replace(/₹/g, "INR ").replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

/* ------------------------------------------------------------------ */
/* Number to words helper (International + Indian)                     */
/* ------------------------------------------------------------------ */

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function under1000(n: number): string {
  if (n === 0) return "";
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? " " + ONES[n % 10] : ""}`;
  return `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? " " + under1000(n % 100) : ""}`;
}

function intToWords(num: number, system: "intl" | "indian"): string {
  if (!Number.isFinite(num)) return "";
  if (num === 0) return "Zero";
  const neg = num < 0;
  let n = Math.floor(Math.abs(num));
  const parts: string[] = [];

  if (system === "indian") {
    const units: Array<[number, string]> = [
      [1e7, "Crore"],
      [1e5, "Lakh"],
      [1e3, "Thousand"],
      [1, ""],
    ];
    for (const [div, name] of units) {
      const q = Math.floor(n / div);
      if (q > 0) {
        parts.push(`${under1000(q)}${name ? " " + name : ""}`);
        n %= div;
      }
    }
  } else {
    const units = ["", "Thousand", "Million", "Billion", "Trillion"];
    let i = 0;
    while (n > 0 && i < units.length) {
      const chunk = n % 1000;
      if (chunk > 0) parts.unshift(`${under1000(chunk)}${units[i] ? " " + units[i] : ""}`);
      n = Math.floor(n / 1000);
      i++;
    }
  }
  return `${neg ? "Minus " : ""}${parts.join(" ")}`.trim();
}

/* ------------------------------------------------------------------ */
/* 1. Invoice Generator (PDF)                                          */
/* ------------------------------------------------------------------ */

type LineItem = { desc: string; qty: number; rate: number };

function InvoiceGenerator() {
  const today = new Date().toISOString().slice(0, 10);
  const [invNo, setInvNo] = useState("INV-2026-001");
  const [date, setDate] = useState(today);
  const [dueDate, setDueDate] = useState(today);
  const [currency, setCurrency] = useState<(typeof CURRENCIES)[number]["code"]>("USD");
  const [fromName, setFromName] = useState("Acme Studio LLC");
  const [fromDetails, setFromDetails] = useState("hello@acmestudio.co\nNew York, NY");
  const [toName, setToName] = useState("Client Corp");
  const [toDetails, setToDetails] = useState("billing@clientcorp.com\nSan Francisco, CA");
  const [taxPct, setTaxPct] = useState(10);
  const [discountPct, setDiscountPct] = useState(0);
  const [notes, setNotes] = useState("Thank you for your business. Payment due within 14 days.");
  const [items, setItems] = useState<LineItem[]>([
    { desc: "Product Design & Frontend Architecture", qty: 1, rate: 1800 },
    { desc: "Performance Audit & Optimization", qty: 4, rate: 150 },
  ]);
  const [busy, setBusy] = useState(false);

  const cur = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
  const subtotal = items.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0);
  const discount = subtotal * (discountPct / 100);
  const taxable = Math.max(0, subtotal - discount);
  const tax = taxable * (taxPct / 100);
  const total = taxable + tax;

  const downloadPdf = async () => {
    setBusy(true);
    try {
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      const page = doc.addPage([595.28, 841.89]);
      const regular = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const { width, height } = page.getSize();
      const m = 48;
      let y = height - m;

      page.drawText("INVOICE", { x: m, y: y - 10, size: 24, font: bold, color: rgb(0.12, 0.25, 0.72) });
      page.drawText(pdfSafe(`# ${invNo}`), { x: width - m - 160, y: y - 4, size: 12, font: bold, color: rgb(0.15, 0.17, 0.22) });
      page.drawText(pdfSafe(`Date: ${date}`), { x: width - m - 160, y: y - 20, size: 10, font: regular, color: rgb(0.4, 0.43, 0.49) });
      page.drawText(pdfSafe(`Due: ${dueDate}`), { x: width - m - 160, y: y - 34, size: 10, font: regular, color: rgb(0.4, 0.43, 0.49) });
      y -= 64;

      // From & Bill To
      page.drawText("FROM", { x: m, y, size: 9, font: bold, color: rgb(0.45, 0.48, 0.54) });
      page.drawText("BILL TO", { x: width / 2 + 12, y, size: 9, font: bold, color: rgb(0.45, 0.48, 0.54) });
      y -= 16;
      page.drawText(pdfSafe(fromName), { x: m, y, size: 12, font: bold, color: rgb(0.1, 0.12, 0.16) });
      page.drawText(pdfSafe(toName), { x: width / 2 + 12, y, size: 12, font: bold, color: rgb(0.1, 0.12, 0.16) });

      const fromLines = fromDetails.split("\n").slice(0, 4);
      const toLines = toDetails.split("\n").slice(0, 4);
      for (let i = 0; i < Math.max(fromLines.length, toLines.length); i++) {
        y -= 14;
        if (fromLines[i]) page.drawText(pdfSafe(fromLines[i]), { x: m, y, size: 10, font: regular, color: rgb(0.35, 0.38, 0.44) });
        if (toLines[i]) page.drawText(pdfSafe(toLines[i]), { x: width / 2 + 12, y, size: 10, font: regular, color: rgb(0.35, 0.38, 0.44) });
      }
      y -= 32;

      // Table Header
      page.drawRectangle({ x: m, y: y - 8, width: width - m * 2, height: 24, color: rgb(0.95, 0.96, 0.98) });
      page.drawText("DESCRIPTION", { x: m + 8, y, size: 9, font: bold, color: rgb(0.3, 0.34, 0.4) });
      page.drawText("QTY", { x: width - m - 190, y, size: 9, font: bold, color: rgb(0.3, 0.34, 0.4) });
      page.drawText("RATE", { x: width - m - 135, y, size: 9, font: bold, color: rgb(0.3, 0.34, 0.4) });
      page.drawText("AMOUNT", { x: width - m - 70, y, size: 9, font: bold, color: rgb(0.3, 0.34, 0.4) });
      y -= 26;

      for (const it of items) {
        if (y < 140) break;
        const amt = (Number(it.qty) || 0) * (Number(it.rate) || 0);
        page.drawText(pdfSafe(it.desc).slice(0, 56), { x: m + 8, y, size: 10, font: regular, color: rgb(0.12, 0.14, 0.18) });
        page.drawText(String(it.qty), { x: width - m - 190, y, size: 10, font: regular, color: rgb(0.12, 0.14, 0.18) });
        page.drawText(pdfSafe(`${cur.pdfPrefix}${Number(it.rate).toFixed(2)}`), { x: width - m - 135, y, size: 10, font: regular, color: rgb(0.12, 0.14, 0.18) });
        page.drawText(pdfSafe(`${cur.pdfPrefix}${amt.toFixed(2)}`), { x: width - m - 70, y, size: 10, font: bold, color: rgb(0.12, 0.14, 0.18) });
        y -= 22;
      }

      y -= 10;
      page.drawLine({ start: { x: width - m - 210, y }, end: { x: width - m, y }, thickness: 1, color: rgb(0.85, 0.87, 0.9) });
      y -= 18;
      const summaryRows: Array<[string, string, boolean]> = [
        ["Subtotal", `${cur.pdfPrefix}${subtotal.toFixed(2)}`, false],
        ...(discountPct > 0 ? ([[`Discount (${discountPct}%)`, `-${cur.pdfPrefix}${discount.toFixed(2)}`, false]] as Array<[string, string, boolean]>) : []),
        ...(taxPct > 0 ? ([[`Tax (${taxPct}%)`, `${cur.pdfPrefix}${tax.toFixed(2)}`, false]] as Array<[string, string, boolean]>) : []),
        ["TOTAL", `${cur.pdfPrefix}${total.toFixed(2)}`, true],
      ];
      for (const [k, v, isBold] of summaryRows) {
        page.drawText(k, { x: width - m - 200, y, size: isBold ? 12 : 10, font: isBold ? bold : regular, color: isBold ? rgb(0.12, 0.25, 0.72) : rgb(0.35, 0.38, 0.44) });
        page.drawText(v, { x: width - m - 85, y, size: isBold ? 12 : 10, font: isBold ? bold : regular, color: rgb(0.1, 0.12, 0.16) });
        y -= isBold ? 24 : 18;
      }

      if (notes.trim()) {
        y = Math.max(90, y - 24);
        page.drawText("NOTES", { x: m, y, size: 9, font: bold, color: rgb(0.45, 0.48, 0.54) });
        y -= 14;
        for (const ln of notes.split("\n").slice(0, 4)) {
          page.drawText(pdfSafe(ln).slice(0, 95), { x: m, y, size: 9.5, font: regular, color: rgb(0.35, 0.38, 0.44) });
          y -= 13;
        }
      }

      const bytes = await doc.save();
      downloadBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), `${invNo.replace(/[^\w-]+/g, "_") || "invoice"}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Invoice #">
          <input value={invNo} onChange={(e) => setInvNo(e.target.value)} className={fieldCls} />
        </Field>
        <Field label="Currency">
          <select value={currency} onChange={(e) => setCurrency(e.target.value as typeof currency)} className={fieldCls}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Invoice date">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={fieldCls} />
        </Field>
        <Field label="Due date">
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={fieldCls} />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <Field label="From (your name / business)">
            <input value={fromName} onChange={(e) => setFromName(e.target.value)} className={fieldCls} />
          </Field>
          <Field label="Address / email / GSTIN">
            <textarea rows={2} value={fromDetails} onChange={(e) => setFromDetails(e.target.value)} className={fieldCls} />
          </Field>
        </div>
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <Field label="Bill to (client name)">
            <input value={toName} onChange={(e) => setToName(e.target.value)} className={fieldCls} />
          </Field>
          <Field label="Client details">
            <textarea rows={2} value={toDetails} onChange={(e) => setToDetails(e.target.value)} className={fieldCls} />
          </Field>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-muted-foreground">Line items</span>
          <Button size="xs" variant="secondary" onClick={() => setItems((prev) => [...prev, { desc: "", qty: 1, rate: 0 }])}>
            + Add item
          </Button>
        </div>
        {items.map((it, idx) => (
          <div key={idx} className="grid grid-cols-6 items-center gap-2 sm:grid-cols-12">
            <input
              placeholder="Item description"
              value={it.desc}
              onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, desc: e.target.value } : x)))}
              className={`${fieldCls} col-span-6 min-w-0`}
            />
            <input
              type="number"
              min={0}
              value={it.qty}
              onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, qty: Number(e.target.value) } : x)))}
              className={`${fieldCls} col-span-2 min-w-0 px-2 tabular-nums`}
              aria-label="Quantity"
            />
            <input
              type="number"
              min={0}
              value={it.rate}
              onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, rate: Number(e.target.value) } : x)))}
              className={`${fieldCls} col-span-3 min-w-0 px-2 tabular-nums`}
              aria-label="Rate"
            />
            <Button
              size="xs"
              variant="ghost"
              disabled={items.length <= 1}
              onClick={() => setItems((p) => p.filter((_, i) => i !== idx))}
              className="col-span-1 justify-self-center"
            >
              ×
            </Button>
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Discount (%)">
          <input type="number" min={0} max={100} value={discountPct} onChange={(e) => setDiscountPct(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <Field label="Tax / GST (%)">
          <input type="number" min={0} max={100} value={taxPct} onChange={(e) => setTaxPct(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <StatCard label="Total Due" value={money(total, cur.symbol)} sub={`Subtotal ${money(subtotal, cur.symbol)}`} />
      </div>

      <Field label="Notes / payment instructions">
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={fieldCls} />
      </Field>

      <div className="flex justify-end">
        <Button size="sm" variant="primary" disabled={busy} onClick={downloadPdf}>
          {busy ? "Generating PDF…" : "Download Invoice PDF"}
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Payment Receipt Generator (PDF)                                  */
/* ------------------------------------------------------------------ */

function ReceiptGenerator() {
  const [receiptNo, setReceiptNo] = useState("REC-1042");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [currency, setCurrency] = useState<(typeof CURRENCIES)[number]["code"]>("USD");
  const [receivedFrom, setReceivedFrom] = useState("Jordan Lee");
  const [paidTo, setPaidTo] = useState("Northstar Services");
  const [purpose, setPurpose] = useState("Monthly Retainer — Website Maintenance");
  const [method, setMethod] = useState("Bank Transfer / UPI");
  const [amount, setAmount] = useState(450);

  const cur = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
  const words = intToWords(Math.round(amount), currency === "INR" ? "indian" : "intl");

  const downloadPdf = async () => {
    const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
    const doc = await PDFDocument.create();
    const page = doc.addPage([595.28, 420]);
    const reg = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const m = 44;
    let y = 370;

    page.drawText("PAYMENT RECEIPT", { x: m, y, size: 20, font: bold, color: rgb(0.08, 0.45, 0.28) });
    page.drawText(pdfSafe(`Receipt #: ${receiptNo}   |   Date: ${date}`), { x: m, y: y - 22, size: 10, font: reg, color: rgb(0.4, 0.43, 0.49) });
    y -= 56;

    const rows: Array<[string, string]> = [
      ["Received From", receivedFrom],
      ["Paid To", paidTo],
      ["Amount Paid", `${cur.pdfPrefix}${amount.toFixed(2)}`],
      ["Amount in Words", `${words} Only`],
      ["For / Purpose", purpose],
      ["Payment Method", method],
    ];
    for (const [k, v] of rows) {
      page.drawText(k, { x: m, y, size: 10, font: bold, color: rgb(0.35, 0.38, 0.44) });
      page.drawText(pdfSafe(v).slice(0, 68), { x: m + 130, y, size: 11, font: k === "Amount Paid" ? bold : reg, color: rgb(0.1, 0.12, 0.16) });
      y -= 28;
    }

    const bytes = await doc.save();
    downloadBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), `${receiptNo.replace(/[^\w-]+/g, "_") || "receipt"}.pdf`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Receipt #">
          <input value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} className={fieldCls} />
        </Field>
        <Field label="Date">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={fieldCls} />
        </Field>
        <Field label="Currency">
          <select value={currency} onChange={(e) => setCurrency(e.target.value as typeof currency)} className={fieldCls}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Received from">
          <input value={receivedFrom} onChange={(e) => setReceivedFrom(e.target.value)} className={fieldCls} />
        </Field>
        <Field label="Paid to">
          <input value={paidTo} onChange={(e) => setPaidTo(e.target.value)} className={fieldCls} />
        </Field>
        <Field label={`Amount (${cur.symbol})`}>
          <input type="number" min={0} value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <Field label="Payment method">
          <input value={method} onChange={(e) => setMethod(e.target.value)} className={fieldCls} />
        </Field>
      </div>

      <Field label="For / description">
        <input value={purpose} onChange={(e) => setPurpose(e.target.value)} className={fieldCls} />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary/30 p-3.5">
        <div>
          <p className="text-[11px] font-medium uppercase text-muted-foreground">Amount in words</p>
          <p className="text-[14px] font-semibold text-foreground">
            {words} {cur.code} Only ({money(amount, cur.symbol)})
          </p>
        </div>
        <Button size="sm" variant="primary" onClick={downloadPdf}>
          Download Receipt PDF
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Profit Margin & Markup Calculator                                */
/* ------------------------------------------------------------------ */

function MarginMarkupCalculator() {
  const [cost, setCost] = useState(60);
  const [revenue, setRevenue] = useState(100);
  const profit = revenue - cost;
  const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
  const markup = cost > 0 ? (profit / cost) * 100 : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Cost price">
          <input type="number" value={cost} onChange={(e) => setCost(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <Field label="Selling price (revenue)">
          <input type="number" value={revenue} onChange={(e) => setRevenue(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard label="Gross Profit" value={profit.toFixed(2)} />
        <StatCard label="Profit Margin" value={`${margin.toFixed(2)}%`} sub="Profit / Revenue" />
        <StatCard label="Markup" value={`${markup.toFixed(2)}%`} sub="Profit / Cost" />
        <StatCard label="Multiplier" value={`${cost > 0 ? (revenue / cost).toFixed(2) : "0"}×`} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. GST / VAT Tax Calculator                                         */
/* ------------------------------------------------------------------ */

function GstVatCalculator() {
  const [amount, setAmount] = useState(1000);
  const [rate, setRate] = useState(18);
  const [mode, setMode] = useState<"add" | "remove">("add");

  const net = mode === "add" ? amount : amount / (1 + rate / 100);
  const tax = mode === "add" ? amount * (rate / 100) : amount - net;
  const gross = mode === "add" ? amount + tax : amount;

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="Tax mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: "add", label: "Add Tax (Exclusive → Inclusive)" },
          { value: "remove", label: "Remove Tax (Inclusive → Exclusive)" },
        ]}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={mode === "add" ? "Pre-tax amount" : "Tax-inclusive amount"}>
          <input type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <Field label="Tax rate (%)">
          <input type="number" min={0} max={100} step={0.5} value={rate} onChange={(e) => setRate(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[5, 10, 12, 15, 18, 20, 28].map((r) => (
          <Button key={r} size="xs" variant={rate === r ? "primary" : "secondary"} onClick={() => setRate(r)}>
            {r}%
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard label="Net Amount" value={net.toFixed(2)} />
        <StatCard label={`Total Tax (${rate}%)`} value={tax.toFixed(2)} />
        <StatCard label="CGST + SGST (half each)" value={`${(tax / 2).toFixed(2)} × 2`} />
        <StatCard label="Gross Total" value={gross.toFixed(2)} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Loan & EMI Calculator                                            */
/* ------------------------------------------------------------------ */

function EmiLoanCalculator() {
  const [principal, setPrincipal] = useState(500000);
  const [annualRate, setAnnualRate] = useState(8.5);
  const [years, setYears] = useState(5);

  const calc = useMemo(() => {
    const n = Math.max(1, Math.round(years * 12));
    const r = annualRate / 12 / 100;
    const emi = r === 0 ? principal / n : (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const totalPayable = emi * n;
    const totalInterest = totalPayable - principal;
    let bal = principal;
    const yearly: Array<{ year: number; principalPaid: number; interestPaid: number; balance: number }> = [];
    for (let y = 1; y <= Math.ceil(years); y++) {
      let yp = 0, yi = 0;
      const months = Math.min(12, n - (y - 1) * 12);
      for (let m = 0; m < months; m++) {
        const interest = bal * r;
        const princ = Math.min(bal, emi - interest);
        bal = Math.max(0, bal - princ);
        yp += princ;
        yi += interest;
      }
      yearly.push({ year: y, principalPaid: yp, interestPaid: yi, balance: bal });
    }
    return { emi, totalPayable, totalInterest, yearly };
  }, [principal, annualRate, years]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Loan amount">
          <input type="number" min={0} value={principal} onChange={(e) => setPrincipal(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <Field label="Annual interest rate (%)">
          <input type="number" min={0} max={50} step={0.1} value={annualRate} onChange={(e) => setAnnualRate(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <Field label="Tenure (years)">
          <input type="number" min={1} max={40} value={years} onChange={(e) => setYears(Math.max(1, Number(e.target.value) || 1))} className={fieldCls} />
        </Field>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-3">
        <StatCard label="Monthly EMI" value={calc.emi.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
        <StatCard label="Total Interest" value={calc.totalInterest.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
        <StatCard label="Total Payable" value={calc.totalPayable.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
      </div>
      <div className="max-h-60 overflow-auto rounded-xl border border-border">
        <table className="w-full text-left text-[12.5px]">
          <thead className="bg-secondary/60 text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Year</th>
              <th className="px-3 py-2 font-medium">Principal Paid</th>
              <th className="px-3 py-2 font-medium">Interest Paid</th>
              <th className="px-3 py-2 font-medium">Closing Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border tabular-nums">
            {calc.yearly.map((row) => (
              <tr key={row.year}>
                <td className="px-3 py-1.5 font-medium">{row.year}</td>
                <td className="px-3 py-1.5">{row.principalPaid.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                <td className="px-3 py-1.5">{row.interestPaid.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                <td className="px-3 py-1.5">{row.balance.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Compound Interest & SIP Calculator                               */
/* ------------------------------------------------------------------ */

function CompoundInterestCalculator() {
  const [initial, setInitial] = useState(10000);
  const [monthly, setMonthly] = useState(500);
  const [rate, setRate] = useState(12);
  const [years, setYears] = useState(10);

  const calc = useMemo(() => {
    const r = rate / 100 / 12;
    let bal = initial;
    let invested = initial;
    const rows: Array<{ year: number; invested: number; value: number; gain: number }> = [];
    for (let y = 1; y <= Math.min(50, Math.max(1, years)); y++) {
      for (let m = 0; m < 12; m++) {
        bal = (bal + monthly) * (1 + r);
        invested += monthly;
      }
      rows.push({ year: y, invested, value: bal, gain: bal - invested });
    }
    const last = rows[rows.length - 1] ?? { invested: initial, value: initial, gain: 0 };
    return { ...last, rows };
  }, [initial, monthly, rate, years]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Starting amount">
          <input type="number" min={0} value={initial} onChange={(e) => setInitial(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <Field label="Monthly contribution (SIP)">
          <input type="number" min={0} value={monthly} onChange={(e) => setMonthly(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <Field label="Annual return (%)">
          <input type="number" min={0} max={50} step={0.5} value={rate} onChange={(e) => setRate(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <Field label="Years">
          <input type="number" min={1} max={50} value={years} onChange={(e) => setYears(Math.max(1, Number(e.target.value) || 1))} className={fieldCls} />
        </Field>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-3">
        <StatCard label="Total Invested" value={calc.invested.toLocaleString(undefined, { maximumFractionDigits: 0 })} />
        <StatCard label="Estimated Returns" value={calc.gain.toLocaleString(undefined, { maximumFractionDigits: 0 })} />
        <StatCard label="Future Value" value={calc.value.toLocaleString(undefined, { maximumFractionDigits: 0 })} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7. Percentage Calculator                                            */
/* ------------------------------------------------------------------ */

function PercentageCalculator() {
  const [p1, setP1] = useState(15);
  const [v1, setV1] = useState(240);
  const [a2, setA2] = useState(45);
  const [b2, setB2] = useState(180);
  const [from3, setFrom3] = useState(120);
  const [to3, setTo3] = useState(156);

  const r1 = (p1 / 100) * v1;
  const r2 = b2 !== 0 ? (a2 / b2) * 100 : 0;
  const r3 = from3 !== 0 ? ((to3 - from3) / Math.abs(from3)) * 100 : 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-3.5 text-[13px]">
        <span>What is</span>
        <input type="number" value={p1} onChange={(e) => setP1(Number(e.target.value) || 0)} className="w-20 rounded-md border border-input bg-card px-2 py-1 tabular-nums" />
        <span>% of</span>
        <input type="number" value={v1} onChange={(e) => setV1(Number(e.target.value) || 0)} className="w-24 rounded-md border border-input bg-card px-2 py-1 tabular-nums" />
        <span>=</span>
        <strong className="ml-auto font-mono text-[16px] text-primary">{Number(r1.toFixed(4))}</strong>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-3.5 text-[13px]">
        <input type="number" value={a2} onChange={(e) => setA2(Number(e.target.value) || 0)} className="w-24 rounded-md border border-input bg-card px-2 py-1 tabular-nums" />
        <span>is what % of</span>
        <input type="number" value={b2} onChange={(e) => setB2(Number(e.target.value) || 0)} className="w-24 rounded-md border border-input bg-card px-2 py-1 tabular-nums" />
        <span>=</span>
        <strong className="ml-auto font-mono text-[16px] text-primary">{Number(r2.toFixed(2))}%</strong>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-3.5 text-[13px]">
        <span>% change from</span>
        <input type="number" value={from3} onChange={(e) => setFrom3(Number(e.target.value) || 0)} className="w-24 rounded-md border border-input bg-card px-2 py-1 tabular-nums" />
        <span>to</span>
        <input type="number" value={to3} onChange={(e) => setTo3(Number(e.target.value) || 0)} className="w-24 rounded-md border border-input bg-card px-2 py-1 tabular-nums" />
        <span>=</span>
        <strong className={`ml-auto font-mono text-[16px] ${r3 >= 0 ? "text-success" : "text-destructive"}`}>
          {r3 >= 0 ? "+" : ""}
          {Number(r3.toFixed(2))}%
        </strong>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 8. Amount in Words Converter                                        */
/* ------------------------------------------------------------------ */

function AmountInWords() {
  const [raw, setRaw] = useState("125450.75");
  const [system, setSystem] = useState<"intl" | "indian">("indian");
  const [currency, setCurrency] = useState<"none" | "INR" | "USD" | "EUR" | "GBP">("INR");

  const result = useMemo(() => {
    const cleaned = raw.replace(/,/g, "").trim();
    const num = Number(cleaned);
    if (!cleaned || !Number.isFinite(num)) return "";
    const whole = Math.trunc(num);
    const dec = Math.round((Math.abs(num) - Math.abs(whole)) * 100);
    const wholeWords = intToWords(whole, system);
    if (currency === "none") {
      return dec > 0 ? `${wholeWords} Point ${String(dec).split("").map((d) => ONES[Number(d)] || "Zero").join(" ")}` : wholeWords;
    }
    const labels: Record<string, [string, string]> = {
      INR: ["Rupees", "Paise"],
      USD: ["Dollars", "Cents"],
      EUR: ["Euros", "Cents"],
      GBP: ["Pounds", "Pence"],
    };
    const [maj, min] = labels[currency];
    return dec > 0 ? `${wholeWords} ${maj} and ${intToWords(dec, system)} ${min} Only` : `${wholeWords} ${maj} Only`;
  }, [raw, system, currency]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Numbering system"
          value={system}
          onChange={setSystem}
          options={[
            { value: "indian", label: "Indian (Lakhs / Crores)" },
            { value: "intl", label: "International (Millions / Billions)" },
          ]}
        />
        <Segmented
          label="Currency wording"
          value={currency}
          onChange={setCurrency}
          options={[
            { value: "none", label: "Plain number" },
            { value: "INR", label: "INR ₹" },
            { value: "USD", label: "USD $" },
            { value: "EUR", label: "EUR €" },
            { value: "GBP", label: "GBP £" },
          ]}
        />
      </div>
      <Field label="Enter number">
        <input value={raw} onChange={(e) => setRaw(e.target.value)} className={monoCls} placeholder="e.g. 125450.75" />
      </Field>
      <Field label="In words" aside={<CopyButton text={result} />}>
        <div className="min-h-[4rem] rounded-xl border border-border bg-background p-3.5 text-[15px] font-medium text-foreground">
          {result || "Enter a valid number above."}
        </div>
      </Field>
    </div>
  );
}

export const BUSINESS_PANEL_TOOLS = {
  "invoice-generator": InvoiceGenerator,
  "receipt-generator": ReceiptGenerator,
  "margin-markup-calculator": MarginMarkupCalculator,
  "gst-vat-calculator": GstVatCalculator,
  "emi-loan-calculator": EmiLoanCalculator,
  "compound-interest-calculator": CompoundInterestCalculator,
  "percentage-calculator": PercentageCalculator,
  "amount-in-words": AmountInWords,
};
