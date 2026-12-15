import { useState, useRef } from "react";
import type { ReturnRequestPublicResult } from "./commerce-operations-contracts";
export function useReturnDraft() {
  const [values, setValues] = useState({
    orderNumber: "",
    customerName: "",
    email: "",
    phone: "",
    requestType: "withdrawal",
    preferredResolution: "refund",
    reason: "",
    details: "",
    website: "",
  });
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [result, setResult] = useState<ReturnRequestPublicResult | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const submissionKey = useRef<string | null>(null);
  return {
    values,
    setValues,
    step,
    setStep,
    result,
    setResult,
    busy,
    setBusy,
    lock,
    submissionKey,
  };
}
