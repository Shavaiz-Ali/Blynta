"use client";

import type { ComponentProps } from "react";
import { AppPagination } from "./AppPagination";

export type AppTablePaginationProps = Omit<
  ComponentProps<typeof AppPagination>,
  "variant" | "onPageSizeChange"
>;

export function AppTablePagination(props: AppTablePaginationProps) {
  return <AppPagination {...props} />;
}
