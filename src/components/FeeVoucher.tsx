"use client";

import { amountInWordsPKR } from "@/lib/amount-in-words";

const pkr = (n: number) => `PKR ${Number(n || 0).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export interface FeeVoucherData {
  schoolName: string;
  schoolAddress?: string;
  schoolPhone?: string;
  schoolLogoUrl?: string;
  challanNumber: string;
  issueDate: string | Date;
  dueDate?: string | Date;
  studentName: string;
  fatherName?: string;
  className?: string;
  sectionName?: string;
  academicSession?: string;
  lines: Array<{ label: string; amountPKR: number; discountPKR?: number; waived?: boolean; optional?: boolean }>;
  previousBalance?: number;
  totalPKR: number;
  discountPKR?: number;
  paymentInstructions?: string;
  copies?: 2 | 3 | 4;
  copyLabels?: string[];
}

function fmtDate(v?: string | Date) {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function VoucherCopy({ data, label, index }: { data: FeeVoucherData; label: string; index: number }) {
  const payable = data.lines.reduce((s, l) => s + (l.waived ? 0 : l.amountPKR - (l.discountPKR || 0)), 0);
  return (
    <section className="voucher-copy" aria-label={`${label} ${index + 1}`}>
      <header className="voucher-head">
        {data.schoolLogoUrl && <img src={data.schoolLogoUrl} alt="" className="voucher-logo" />}
        <div>
          <h2 className="voucher-school">{data.schoolName}</h2>
          <p className="voucher-meta-line">{[data.schoolAddress, data.schoolPhone].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="voucher-copy-tag">{label}</div>
      </header>
      <div className="voucher-fields">
        <div><span>Issue Date</span><strong>{fmtDate(data.issueDate)}</strong></div>
        <div><span>Due Date</span><strong>{fmtDate(data.dueDate)}</strong></div>
        <div><span>GR / Voucher No.</span><strong>{data.challanNumber}</strong></div>
        <div><span>Session</span><strong>{data.academicSession || "—"}</strong></div>
        <div><span>Student</span><strong>{data.studentName}</strong></div>
        <div><span>Father / Guardian</span><strong>{data.fatherName || "—"}</strong></div>
        <div><span>Class</span><strong>{data.className || "—"}{data.sectionName ? ` · ${data.sectionName}` : ""}</strong></div>
      </div>
      <table className="voucher-table">
        <thead>
          <tr><th>Fee item</th><th className="r">Amount</th></tr>
        </thead>
        <tbody>
          {data.lines.map((l, i) => (
            <tr key={i}>
              <td>{l.label}{l.optional ? " (optional)" : ""}{l.waived ? " — waived" : ""}</td>
              <td className="r">{l.waived ? "—" : pkr(l.amountPKR - (l.discountPKR || 0))}</td>
            </tr>
          ))}
          {!!data.previousBalance && (
            <tr className="voucher-arrears"><td>Previous balance (payable via existing challans)</td><td className="r">{pkr(data.previousBalance)}</td></tr>
          )}
          {!!data.discountPKR && <tr><td>Discount / concession</td><td className="r">− {pkr(data.discountPKR)}</td></tr>}
        </tbody>
        <tfoot>
          <tr><td>Total payable</td><td className="r">{pkr(payable)}</td></tr>
        </tfoot>
      </table>
      <p className="voucher-words">In words: {amountInWordsPKR(payable)}</p>
      {data.paymentInstructions && <p className="voucher-instructions">{data.paymentInstructions}</p>}
      <footer className="voucher-sign">
        <span>Authorized signature</span>
        <span>Stamp</span>
      </footer>
    </section>
  );
}

export default function FeeVoucher({ data }: { data: FeeVoucherData }) {
  const copies = data.copies || 3;
  const labels = data.copyLabels?.length ? data.copyLabels : ["Account's Copy", "Teacher's Copy", "Student's Copy"];
  const used = labels.slice(0, copies);
  while (used.length < copies) used.push(`Copy ${used.length + 1}`);
  return (
    <div className="voucher-sheet">
      <style>{`
        .voucher-sheet{font-family:system-ui,sans-serif;color:#111}
        .voucher-copy{border:1px solid #d4d4d4;border-radius:6px;padding:14px 16px;margin-bottom:14px;page-break-inside:avoid;break-inside:avoid}
        .voucher-head{display:flex;align-items:flex-start;gap:10px;border-bottom:2px solid #b91c1c;padding-bottom:8px}
        .voucher-logo{width:44px;height:44px;object-fit:contain}
        .voucher-school{font-size:16px;font-weight:800;margin:0}
        .voucher-meta-line{font-size:10px;color:#555;margin:2px 0 0}
        .voucher-copy-tag{margin-left:auto;font-size:10px;font-weight:700;color:#b91c1c;border:1px solid #b91c1c;border-radius:4px;padding:2px 8px}
        .voucher-fields{display:grid;grid-template-columns:repeat(4,1fr);gap:6px 12px;margin:10px 0;font-size:11px}
        .voucher-fields span{display:block;color:#666;font-size:9px;text-transform:uppercase;letter-spacing:.04em}
        .voucher-table{width:100%;border-collapse:collapse;font-size:11px}
        .voucher-table th,.voucher-table td{border-bottom:1px solid #e5e5e5;padding:4px 6px;text-align:left}
        .voucher-table .r{text-align:right;font-variant-numeric:tabular-nums}
        .voucher-arrears td{color:#92400e;font-style:italic}
        .voucher-words{font-size:10px;color:#444;margin:8px 0 0}
        .voucher-instructions{font-size:10px;color:#555;border-top:1px dashed #ccc;padding-top:6px;margin-top:8px}
        .voucher-sign{display:flex;justify-content:space-between;margin-top:18px;font-size:10px;color:#555}
        @media print{
          @page{size:A4 portrait;margin:12mm}
          body *{visibility:hidden}
          .voucher-print-root,.voucher-print-root *{visibility:visible}
          .voucher-print-root{position:absolute;inset:0}
          .voucher-copy{border-color:#999}
        }
      `}</style>
      {used.map((label, i) => <VoucherCopy key={i} data={data} label={label} index={i} />)}
    </div>
  );
}
