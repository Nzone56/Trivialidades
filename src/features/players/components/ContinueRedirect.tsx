"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

import { PLAYERS_COPY } from "../copy";
import { continueDestination, ERROR_PARAM, RETURN_PARAM } from "../lib/paths";

/**
 * After Google's callback, success or error. The browser arrives here through a cross-site redirect chain, so the
 * SameSite=Strict session cookie isn't sent on this request. A navigation started by this page is same-site, so the next
 * page sees the session.
 */
export function ContinueRedirect() {
  const params = useSearchParams();
  const destination = continueDestination(params.get(RETURN_PARAM), params.get(ERROR_PARAM));

  useEffect(() => {
    window.location.replace(destination);
  }, [destination]);

  return (
    <p role="status" className="text-lg text-muted-foreground">
      {PLAYERS_COPY.identity.continuing}{" "}
      <a href={destination} className="text-foreground underline underline-offset-4 transition-colors duration-300 hover:text-primary">
        {PLAYERS_COPY.identity.continueLink}
      </a>
    </p>
  );
}
