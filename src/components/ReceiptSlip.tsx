"use client";
import { CSSProperties } from "react";
import {
  ReceiptSlipSettings,
  ReceiptSlipSize,
  defaultReceiptSlipSettings,
  receiptSlipPageRule,
} from "@/lib/challan-template";

/**
 * Reusable fee-payment receipt slip.
 *
 * Renders the SAME recorded payment data (never mutates it) into one of four
 * paper variants: 80mm / 58mm thermal (continuous roll) or A5 / A4 sheet. It is a
 * presentational component only - printing, auditing and reprint marking are
 * handled by the caller.
 */

const money = (value: any) =>
  `PKR ${Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const shortDate = (value: any) =>
  value
    ? new Date(value).toLocaleString("en-PK", {
        timeZone: "Asia/Karachi",
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Not recorded";

type Labels = Record<string, string>;

const EN: Labels = {
  title: "FEE PAYMENT RECEIPT",
  receiptNo: "Receipt No",
  date: "Date",
  student: "Student",
  admission: "Admission No",
  classSec: "Class / Section",
  roll: "Roll No",
  guardian: "Guardian",
  particulars: "Fee Particulars",
  amount: "Amount (PKR)",
  previous: "Previous Balance",
  paid: "Amount Paid",
  remaining: "Remaining Balance",
  paidInFull: "PAID IN FULL",
  method: "Payment Method",
  collector: "Collected By",
  total: "TOTAL",
  signatureLine: "Authorized Signature / Stamp",
  duplicate: "DUPLICATE / REPRINT",
  schoolCopy: "SCHOOL COPY",
  parentCopy: "PARENT COPY",
  verify: "Scan to verify",
};

const UR: Labels = {
  title: "فیس ادائیگی کی رسید",
  receiptNo: "رسید نمبر",
  date: "تاریخ",
  student: "طالبِ علم",
  admission: "داخلہ نمبر",
  classSec: "کلاس / سیکشن",
  roll: "رول نمبر",
  guardian: "سرپرست",
  particulars: "فیس کی تفصیل",
  amount: "رقم (روپے)",
  previous: "سابقہ بقایا",
  paid: "ادا شدہ رقم",
  remaining: "باقی رقم",
  paidInFull: "مکمل ادا شدہ",
  method: "ادائیگی کا طریقہ",
  collector: "وصول کنندہ",
  total: "کل",
  signatureLine: "مجاز دستخط / مہر",
  duplicate: "نقل / دوبارہ پرنٹ",
  schoolCopy: "اسکول کاپی",
  parentCopy: "والدین کاپی",
  verify: "تصدیق کے لیے اسکین کریں",
};

// "Acadivo Arabic" (bundled Noto Sans Arabic) is a clean Urdu-capable sans that
// ships with the app and prints reliably offline. Noto Nastaliq Urdu is used as
// an optional enhancement when the viewer has it installed.
const URDU_FONT = '"Acadivo Arabic", "Noto Nastaliq Urdu", "Jameel Noori Nastaleeq", serif';
const BASE_FONT = '"General Sans", "Acadivo Document", ui-sans-serif, system-ui, sans-serif';
const BILINGUAL_FONT = '"General Sans", "Acadivo Document", "Acadivo Arabic", sans-serif';
const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/** Human labels for slip paper sizes, shared by settings, collect and reprint UIs. */
export const RECEIPT_SLIP_SIZE_LABELS: Record<ReceiptSlipSize, string> = {
  "80MM": "80mm thermal roll",
  "58MM": "58mm thermal roll",
  A5: "A5 sheet",
  A4: "A4 sheet",
};

export interface ReceiptSlipData {
  payment: any;
  settings?: ReceiptSlipSettings;
  size?: ReceiptSlipSize;
  school?: any;
  isDuplicate?: boolean;
  verifyUrl?: string;
  id?: string;
}

/** Pulls the display fields from a recorded receipt without altering it. */
function describeReceipt(payment: any, schoolOverride?: any) {
  const snapshot = payment?.documentSnapshot || {};
  const challan = payment?.challanId || snapshot.challan || {};
  const student =
    (payment?.studentId && typeof payment.studentId === "object"
      ? payment.studentId
      : undefined) || snapshot.student || {};
  const school = { ...(snapshot.school || {}), ...(schoolOverride || {}) };
  const receiptNumber =
    payment?.collectionReceiptNumber || payment?.receiptNumber || "—";
  const amountPaid = Number(payment?.amountPKR || 0);
  const balanceAfter =
    payment?.balanceAfterPKR !== undefined
      ? Number(payment.balanceAfterPKR)
      : Number(challan?.remainingAmountPKR || 0);
  const previousBalance = Number(challan?.previousBalance || 0);
  const allocations = snapshot?.collection?.allocations;
  const feeRows: { label: string; amount: number }[] = [];
  if (Array.isArray(allocations) && allocations.length) {
    allocations.forEach((row: any) => {
      const base = `${row.feeMonth || ""} ${row.challanNumber || ""}`.trim();
      if (Array.isArray(row.components) && row.components.length) {
        row.components.forEach((item: any) =>
          feeRows.push({
            label: `${item.label}${base ? ` (${base})` : ""}`,
            amount: Number(item.amountPKR || 0),
          }),
        );
      } else {
        feeRows.push({
          label: base || "Fee payment",
          amount: Number(row.amountPKR || 0),
        });
      }
    });
  } else {
    Object.entries(snapshot?.feeBreakdown || challan?.feeBreakdown || {})
      .filter(([key, value]) => key !== "discount" && Number(value) > 0)
      .forEach(([key, value]) =>
        feeRows.push({
          label: key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()),
          amount: Number(value),
        }),
      );
  }
  return {
    school,
    receiptNumber,
    amountPaid,
    balanceAfter,
    previousBalance,
    feeRows,
    studentName: student.name || payment?.studentName || challan?.studentName || "—",
    admissionNumber:
      student.admissionNumber || payment?.admissionNumber || challan?.admissionNumber || "—",
    className: payment?.className || challan?.className || student.className || "",
    sectionName: student.sectionName || "",
    rollNumber: payment?.rollNumber || challan?.rollNumber || student.rollNumber || "",
    guardian:
      student.parentInfo?.fatherName ||
      student.parentInfo?.motherName ||
      student.guardianName ||
      "",
    photoUrl: student.photoUrl || "",
    paidAt: payment?.paidAt || payment?.createdAt,
    paymentMethod: payment?.paymentMethod,
    collector: payment?.collectedByUserName,
  };
}

function contentWidthMm(size: ReceiptSlipSize) {
  if (size === "80MM") return 72;
  if (size === "58MM") return 48;
  return size === "A5" ? 148 : 210;
}

/** A label/value pair that wraps long values instead of overflowing the roll. */
function InfoRow({
  label,
  value,
  labelAlign,
}: {
  label: string;
  value: any;
  labelAlign: "left" | "right";
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: "6px",
        alignItems: "flex-start",
        width: "100%",
      }}
    >
      <span style={{ flexShrink: 0, opacity: 0.85 }}>{label}</span>
      <span
        style={{
          flex: "1 1 auto",
          minWidth: 0,
          textAlign: labelAlign === "right" ? "left" : "right",
          overflowWrap: "anywhere",
          wordBreak: "break-word",
          fontWeight: 600,
        }}
      >
        {value}
      </span>
    </div>
  );
}

export function ReceiptSlip({
  payment,
  settings: settingsInput,
  size: sizeOverride,
  school: schoolOverride,
  isDuplicate = false,
  verifyUrl,
  id = "receipt-slip",
}: ReceiptSlipData) {
  const settings = settingsInput || defaultReceiptSlipSettings();
  const size: ReceiptSlipSize = sizeOverride || settings.slipSize;
  const thermal = size === "80MM" || size === "58MM";
  const info = describeReceipt(payment, schoolOverride);
  const rtl = settings.language === "UR";
  const bilingual = settings.language === "BILINGUAL";
  const label = (key: keyof typeof EN) => {
    const en = EN[key];
    const ur = UR[key];
    if (settings.language === "UR") return ur || en;
    if (bilingual) return `${en} · ${ur}`;
    return en;
  };
  const widthMm = contentWidthMm(size);
  const copyLabels =
    settings.copies === 2
      ? [label("schoolCopy"), label("parentCopy")]
      : [""];
  const paidInFull = Number(info.balanceAfter) <= 0.009;

  const rootStyle: CSSProperties = {
    width: `${widthMm}mm`,
    maxWidth: "100%",
    boxSizing: "border-box",
    background: "#ffffff",
    color: "#000000",
    fontFamily:
      settings.language === "UR"
        ? URDU_FONT
        : settings.language === "BILINGUAL"
          ? BILINGUAL_FONT
          : thermal
            ? MONO_FONT
            : BASE_FONT,
    fontSize: "12px",
    lineHeight: 1.4,
    direction: rtl && !bilingual ? "rtl" : "ltr",
  };

  const dashed = () => (
    <div
      aria-hidden="true"
      style={{
        borderTop: thermal ? "1px dashed #000" : "1px solid #000",
        margin: thermal ? "5px 0" : "8px 0",
        opacity: thermal ? 1 : 0.7,
      }}
    />
  );

  const renderBody = (copyLabel: string, index: number) => (
    <div
      className="receipt-slip-copy"
      key={index}
      style={{
        position: "relative",
        breakInside: "avoid",
        pageBreakInside: "avoid",
        paddingBottom: thermal ? "2px" : "4px",
      }}
    >
      {size === "A4" || size === "A5" ? (
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "64px",
            fontWeight: 800,
            letterSpacing: "8px",
            color: "rgba(0,0,0,0.06)",
            transform: "rotate(-18deg)",
            pointerEvents: "none",
          }}
        >
          {paidInFull ? "PAID" : ""}
        </span>
      ) : null}
      {copyLabel ? (
        <p
          style={{
            textAlign: "center",
            fontSize: "10px",
            letterSpacing: "1px",
            fontWeight: 700,
            margin: 0,
            textTransform: "uppercase",
          }}
        >
          {copyLabel}
        </p>
      ) : null}

      {/* Header */}
      <header style={{ textAlign: "center" }}>
        {settings.showLogo && info.school?.logoUrl ? (
          <img
            src={info.school.logoUrl}
            alt={`${info.school?.name || "School"} logo`}
            style={{ maxHeight: thermal ? "40px" : "56px", margin: "0 auto 2px", objectFit: "contain" }}
          />
        ) : null}
        <strong style={{ fontSize: thermal ? "13px" : "15px", display: "block" }}>
          {info.school?.name || "School"}
        </strong>
        {settings.showAddress && info.school?.address ? (
          <p style={{ margin: 0, fontSize: "10px", overflowWrap: "anywhere" }}>
            {info.school.address}
          </p>
        ) : null}
        {settings.showAddress && (info.school?.phone || info.school?.email) ? (
          <p style={{ margin: 0, fontSize: "10px", overflowWrap: "anywhere" }}>
            {[info.school?.phone, info.school?.email].filter(Boolean).join(" · ")}
          </p>
        ) : null}
      </header>

      {dashed()}

      <p
        style={{
          textAlign: "center",
          fontWeight: 800,
          fontSize: thermal ? "12px" : "13px",
          letterSpacing: thermal ? "0" : "1px",
          margin: 0,
        }}
      >
        {label("title")}
      </p>

      {isDuplicate ? (
        <p
          style={{
            textAlign: "center",
            fontWeight: 800,
            border: "1px solid #000",
            margin: "4px 0 0",
            fontSize: "10px",
            letterSpacing: "1px",
          }}
        >
          {label("duplicate")}
        </p>
      ) : null}

      <div style={{ marginTop: "5px" }}>
        <InfoRow label={`${label("receiptNo")}:`} value={info.receiptNumber} labelAlign="left" />
        <InfoRow label={`${label("date")}:`} value={shortDate(info.paidAt)} labelAlign="left" />
      </div>

      {dashed()}

      <div style={{ display: "grid", gap: "2px" }}>
        <InfoRow label={`${label("student")}:`} value={info.studentName} labelAlign="left" />
        {settings.showClassSectionRoll ? (
          <>
            <InfoRow label={`${label("admission")}:`} value={info.admissionNumber} labelAlign="left" />
            <InfoRow
              label={`${label("classSec")}:`}
              value={[info.className, info.sectionName].filter(Boolean).join(" / ") || "—"}
              labelAlign="left"
            />
            <InfoRow label={`${label("roll")}:`} value={info.rollNumber || "—"} labelAlign="left" />
          </>
        ) : null}
        {settings.showGuardian ? (
          <InfoRow label={`${label("guardian")}:`} value={info.guardian || "—"} labelAlign="left" />
        ) : null}
      </div>

      {settings.showStudentPhoto && info.photoUrl ? (
        <div style={{ textAlign: "center", marginTop: "6px" }}>
          <img
            src={info.photoUrl}
            alt={info.studentName}
            style={{ width: thermal ? "60px" : "72px", height: thermal ? "72px" : "88px", objectFit: "cover", border: "1px solid #000" }}
          />
        </div>
      ) : null}

      {settings.showFeeItems && info.feeRows.length ? (
        <>
          {dashed()}
          {thermal ? (
            <div style={{ display: "grid", gap: "1px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                <span>{label("particulars")}</span>
                <span>{label("amount")}</span>
              </div>
              {info.feeRows.map((row, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: "6px" }}>
                  <span style={{ overflowWrap: "anywhere" }}>{row.label}</span>
                  <span style={{ whiteSpace: "nowrap" }}>{money(row.amount)}</span>
                </div>
              ))}
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
              <thead>
                <tr>
                  <th style={{ border: "1px solid #000", padding: "4px", textAlign: "left" }}>
                    {label("particulars")}
                  </th>
                  <th style={{ border: "1px solid #000", padding: "4px", textAlign: "right", whiteSpace: "nowrap" }}>
                    {label("amount")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {info.feeRows.map((row, i) => (
                  <tr key={i}>
                    <td style={{ border: "1px solid #000", padding: "4px", overflowWrap: "anywhere" }}>
                      {row.label}
                    </td>
                    <td style={{ border: "1px solid #000", padding: "4px", textAlign: "right", whiteSpace: "nowrap" }}>
                      {money(row.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      ) : null}

      {dashed()}

      <div style={{ display: "grid", gap: "2px" }}>
        {settings.showPreviousBalance && info.previousBalance > 0 ? (
          <InfoRow label={`${label("previous")}:`} value={money(info.previousBalance)} labelAlign="left" />
        ) : null}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "6px",
            fontWeight: 800,
            fontSize: thermal ? "13px" : "14px",
            borderTop: thermal ? "0" : "1px solid #000",
            paddingTop: thermal ? "0" : "4px",
          }}
        >
          <span>{label("paid")}</span>
          <span style={{ whiteSpace: "nowrap" }}>{money(info.amountPaid)}</span>
        </div>
        {settings.showRemainingBalance ? (
          <div style={{ display: "flex", justifyContent: "space-between", gap: "6px", fontWeight: 700 }}>
            <span>{label("remaining")}</span>
            <span style={{ whiteSpace: "nowrap" }}>
              {paidInFull ? label("paidInFull") : money(info.balanceAfter)}
            </span>
          </div>
        ) : null}
      </div>

      {settings.showPaymentMethod || settings.showCollector ? (
        <>
          {dashed()}
          <div style={{ display: "grid", gap: "2px" }}>
            {settings.showPaymentMethod && info.paymentMethod ? (
              <InfoRow label={`${label("method")}:`} value={info.paymentMethod} labelAlign="left" />
            ) : null}
            {settings.showCollector && info.collector ? (
              <InfoRow label={`${label("collector")}:`} value={info.collector} labelAlign="left" />
            ) : null}
          </div>
        </>
      ) : null}

      {settings.showQrCode && verifyUrl ? (
        <div style={{ textAlign: "center", marginTop: "8px" }}>
          {/* TODO: point verifyUrl at a public receipt verification endpoint once it exists. */}
          <img src={verifyUrl} alt={label("verify")} style={{ width: "70px", height: "70px" }} />
          <p style={{ margin: 0, fontSize: "9px" }}>{label("verify")}</p>
        </div>
      ) : null}

      {!thermal && settings.showSignatureLine ? (
        <div style={{ marginTop: "26px", display: "flex", justifyContent: "flex-end" }}>
          <div style={{ width: "55%", borderTop: "1px solid #000", textAlign: "center", fontSize: "10px", paddingTop: "2px" }}>
            {label("signatureLine")}
          </div>
        </div>
      ) : null}

      {settings.footerText ? (
        <p style={{ textAlign: "center", fontSize: "10px", marginTop: "6px", overflowWrap: "anywhere" }}>
          {settings.footerText}
        </p>
      ) : null}
    </div>
  );

  return (
    <div
      id={id}
      className="receipt-slip school-document"
      data-document-ready="true"
      data-page-size={receiptSlipPageRule(size)}
      data-page-margin={thermal ? 0 : 8}
      data-page-orientation="portrait"
      style={rootStyle}
      dir={rtl && !bilingual ? "rtl" : "ltr"}
      lang={rtl && !bilingual ? "ur" : "en"}
    >
      {copyLabels.map((copyLabel, index) => (
        <div key={index}>
          {index > 0 && thermal ? (
            <div aria-hidden="true" style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />
          ) : null}
          {renderBody(copyLabel, index)}
        </div>
      ))}
    </div>
  );
}
