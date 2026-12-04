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
  const [review, setReview] = useState(false);
  const [result, setResult] = useState<ReturnRequestPublicResult | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const submissionKey = useRef<string | null>(null);
  return {
    values,
    setValues,
    review,
    setReview,
    result,
    setResult,
    busy,
    setBusy,
    lock,
    submissionKey,
  };
}
