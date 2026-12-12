"use client";

import type { ReactNode } from "react";

type FieldRowProps = {
  children: ReactNode;
};

export default function FieldRow({ children }: FieldRowProps) {
  return (
    <div className="grid grid-cols-2 gap-2 [&>:last-child:nth-child(odd)]:col-span-2 sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none sm:[&>:last-child:nth-child(odd)]:col-span-1">
      {children}
    </div>
  );
}
