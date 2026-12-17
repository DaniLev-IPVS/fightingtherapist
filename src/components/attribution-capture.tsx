"use client";

import { useEffect } from "react";
import { recordVisit } from "@/lib/attribution";

/** Stores UTM, click IDs and referrer on each visit, and counts visits through tagged links. Renders nothing. */
export function AttributionCapture() {
  useEffect(() => {
    recordVisit();
    countTaggedVisit();
  }, []);
  return null;
}

/** Once per link and browser tab, so reloading the page isn't another visit. */
function countTaggedVisit() {
  const q = new URLSearchParams(window.location.search);
  const campaign = q.get("utm_campaign");
  const content = q.get("utm_content");
  if (!campaign || !content) return;
  const key = `ft_counted:${campaign}:${content}`;
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
  } catch {
    /* storage blocked: count it */
  }
  void fetch("/api/click", { method: "POST", body: JSON.stringify({ campaign, content }), keepalive: true }).catch(() => {});
}
