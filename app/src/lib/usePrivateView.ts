"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useConnection } from "wagmi";
import { SUPPORTED_CHAIN_ID } from "@/lib/contracts";

/** Use key on the child holding plaintext. An A → B → A round trip must mount a fresh child. */
export function usePrivateView(...subject: (string | number | boolean | undefined)[]) {
  const { address, chainId, connector, status } = useConnection();
  const account = status === "connected" && chainId === SUPPORTED_CHAIN_ID ? address : undefined;
  const [generation, setGeneration] = useState(0);
  const key = JSON.stringify([status, address, chainId, connector?.uid, subject, generation]);
  const request = useRef<AbortController | null>(null);

  // Next.js hides cached routes with React Activity, preserving component state across Back.
  useLayoutEffect(() => () => setGeneration((previous) => previous + 1), []);
  useLayoutEffect(() => () => request.current?.abort(), [key]);

  function begin() {
    request.current?.abort();
    request.current = new AbortController();
    return request.current.signal;
  }

  return { account, key, begin };
}
