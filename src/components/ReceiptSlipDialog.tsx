"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  WorkspaceDialog,
  workspacePrimary,
  workspaceSecondary,
} from "./WorkspaceDialog";
import { ReceiptSlip, RECEIPT_SLIP_SIZE_LABELS } from "./ReceiptSlip";
import { printSchoolDocument } from "@/lib/print-school-document";
import { financeApi } from "@/lib/financeApi";
import {
  defaultReceiptSlipSettings,
  ReceiptSlipSize,
} from "@/lib/challan-template";
import { Printer, Download, CheckCircle2 } from "lucide-react";

const SIZE_STORAGE_KEY = "acadivo.receipt-slip.size";

const money = (value: any) =>
  `PKR ${Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function readStoredSize(): ReceiptSlipSize | null {
  try {
    const value = localStorage.getItem(SIZE_STORAGE_KEY);
    return ["80MM", "58MM", "A5", "A4"].includes(value || "")
      ? (value as ReceiptSlipSize)
      : null;
  } catch {
    return null;
  }
}

/**
 * Post-payment success state and the print / reprint surface for a receipt slip.
 * The recorded payment is never changed here - printing only writes an audit row.
 */
export default function ReceiptSlipDialog({
  payment,
  mode = "success",
  onClose,
  initialPrint = true,
  school,
}: {
  payment: any;
  mode?: "success" | "reprint";
  onClose: () => void;
  initialPrint?: boolean;
  school?: any;
}) {
  const settings = payment?.receiptSlipSettings || defaultReceiptSlipSettings();
  const priorPrintCount = Number(payment?.slipPrintCount || 0);
  const [size, setSize] = useState<ReceiptSlipSize>(
    () => readStoredSize() || settings.slipSize || "80MM",
  );
  const [printedOnce, setPrintedOnce] = useState(false);
  const [showSlip, setShowSlip] = useState(
    mode === "reprint" ? true : initialPrint,
  );
  const [pendingPrint, setPendingPrint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const slipWrapRef = useRef<HTMLDivElement>(null);
  const pdfWrapRef = useRef<HTMLDivElement>(null);
  const isDuplicate = priorPrintCount > 0 || printedOnce;
  const remaining = Number(payment?.balanceAfterPKR || 0);

  useEffect(() => {
    try {
      localStorage.setItem(SIZE_STORAGE_KEY, size);
    } catch {
      /* storage unavailable - the choice simply is not remembered */
    }
  }, [size]);

  const runPrint = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      if (payment?._id) {
        const response = await financeApi.recordReceiptSlipPrint(payment._id, size);
        if (!response?.data) throw new Error("Print was not recorded. Please retry.");
      }
      await printSchoolDocument(
        slipWrapRef.current?.querySelector(".school-document"),
      );
      // Any further print in this session is a duplicate.
      setPrintedOnce(true);
    } catch (e: any) {
      setError(e?.message || "Unable to print the receipt slip.");
    } finally {
      setBusy(false);
    }
  }, [payment?._id, size]);

  // Auto-print once on open when the school default / toggle asks for a slip.
  const autoPrinted = useRef(false);
  useEffect(() => {
    if (autoPrinted.current) return;
    if (mode === "success" && initialPrint && showSlip) {
      autoPrinted.current = true;
      void runPrint();
    }
  }, [mode, initialPrint, showSlip, runPrint]);

  // Deferred print for "Print slip" when the preview was not rendered yet.
  useEffect(() => {
    if (!pendingPrint || !showSlip) return;
    let cancelled = false;
    (async () => {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      if (cancelled) return;
      setPendingPrint(false);
      await runPrint();
    })();
    return () => {
      cancelled = true;
    };
  }, [pendingPrint, showSlip, runPrint]);

  const handlePrint = () => {
    if (!showSlip) {
      setShowSlip(true);
      setPendingPrint(true);
      return;
    }
    void runPrint();
  };

  const handleDownloadPdf = async () => {
    setBusy(true);
    setError("");
    try {
      await printSchoolDocument(
        pdfWrapRef.current?.querySelector(".school-document"),
      );
    } catch (e: any) {
      setError(e?.message || "Unable to open the print/Save-as-PDF dialog.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <WorkspaceDialog
      wide
      title={mode === "reprint" ? "Print or reprint receipt slip" : "Payment collected"}
      description={
        mode === "reprint"
          ? "Reprints are marked DUPLICATE and recorded in the audit trail. The recorded payment is unchanged."
          : "The receipt record is saved for accounting. Printing a slip is optional and can be done now or later from the Receipts page."
      }
      onClose={onClose}
      busy={busy}
    >
      {mode === "success" ? (
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <p className="text-xs font-semibold uppercase text-emerald-700">Amount collected</p>
            <p className="text-lg font-black text-emerald-900">{money(payment?.amountPKR)}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
            <p className="text-xs font-semibold uppercase text-zinc-500">Receipt number</p>
            <p className="font-mono text-sm font-bold text-zinc-900">
              {payment?.collectionReceiptNumber || payment?.receiptNumber || "—"}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
            <p className="text-xs font-semibold uppercase text-zinc-500">Remaining balance</p>
            <p className="text-sm font-bold text-zinc-900">
              {remaining <= 0.009 ? (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 size={14} /> PAID IN FULL
                </span>
              ) : (
                money(remaining)
              )}
            </p>
          </div>
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap items-end gap-4">
        <label className="grid gap-1 text-sm font-semibold text-zinc-700">
          Slip paper size
          <select
            value={size}
            onChange={(e) => setSize(e.target.value as ReceiptSlipSize)}
            className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
          >
            {(Object.keys(RECEIPT_SLIP_SIZE_LABELS) as ReceiptSlipSize[]).map(
              (option) => (
                <option key={option} value={option}>
                  {RECEIPT_SLIP_SIZE_LABELS[option]}
                </option>
              ),
            )}
          </select>
        </label>
        <p className="text-xs text-zinc-500">
          Your last choice is remembered on this device.
          {isDuplicate ? " This slip will be marked DUPLICATE." : ""}
        </p>
      </div>

      {error ? (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
          {error}
        </p>
      ) : null}

      {showSlip ? (
        <div
          ref={slipWrapRef}
          className="mb-5 max-h-[46vh] overflow-auto rounded-lg border border-zinc-200 bg-zinc-100 p-4"
        >
          <div className="mx-auto w-fit bg-white shadow-sm">
            <ReceiptSlip
              payment={payment}
              settings={settings}
              size={size}
              isDuplicate={isDuplicate}
              school={school}
            />
          </div>
        </div>
      ) : (
        <p className="mb-5 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-4 text-sm text-zinc-600">
          Printing is turned off for this payment, so no slip was generated. The
          receipt is recorded and the slip can be printed any time from the
          Receipts page.
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-200 pt-4">
        <button
          type="button"
          onClick={handlePrint}
          disabled={busy}
          className={workspaceSecondary}
        >
          <Printer size={16} />
          {busy ? "Working…" : isDuplicate ? "Reprint slip" : "Print slip"}
        </button>
        <button
          type="button"
          onClick={() => void handleDownloadPdf()}
          disabled={busy}
          className={workspaceSecondary}
        >
          <Download size={16} />
          Download PDF
        </button>
        <button type="button" onClick={onClose} className={workspacePrimary}>
          Done
        </button>
      </div>

      {/* Offscreen A4 slip used only for the Save-as-PDF action (no audit). */}
      <div
        ref={pdfWrapRef}
        aria-hidden="true"
        style={{ position: "fixed", left: "-99999px", top: 0, pointerEvents: "none" }}
      >
        <ReceiptSlip
          id="receipt-slip-pdf"
          payment={payment}
          settings={settings}
          size="A4"
          isDuplicate={isDuplicate}
          school={school}
        />
      </div>
    </WorkspaceDialog>
  );
}
