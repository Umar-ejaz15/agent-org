"use client";

import { createContext, useContext } from "react";

/** True when the operator is signed in. Clients never see models, keys or costs. */
export const OperatorContext = createContext(false);
export function useOperator() {
  return useContext(OperatorContext);
}
