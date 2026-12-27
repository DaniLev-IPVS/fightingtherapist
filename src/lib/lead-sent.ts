"use client";

import { useEffect, useEffectEvent } from "react";

/** Pages can show the same form twice (top and bottom). Once one is sent, the others say so too, so nobody fills it in again. */
const EVENT = "lead-sent";
type Sent = { offer?: string; download?: string };

export const announceSent = (sent: Sent) => window.dispatchEvent(new CustomEvent<Sent>(EVENT, { detail: sent }));

export function useSentElsewhere(offer: string | undefined, onSent: (sent: Sent) => void) {
  const handle = useEffectEvent((e: Event) => {
    const { detail } = e as CustomEvent<Sent>;
    if (detail.offer === offer) onSent(detail);
  });
  useEffect(() => {
    const listener = (e: Event) => handle(e);
    window.addEventListener(EVENT, listener);
    return () => window.removeEventListener(EVENT, listener);
  }, []);
}
