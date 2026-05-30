"use client";

import { forwardRef } from "react";
import QRCode from "react-qr-code";
import { siteConfig } from "@/config/routes";

export type QrPosterPreviewProps = {
  joinUrl: string;
  branchName: string;
  queueName: string;
  businessName: string;
  subtitle?: string | null;
};

/** Print-ready A5-style poster — high contrast for mobile scanning. */
export const QrPosterPreview = forwardRef<HTMLDivElement, QrPosterPreviewProps>(
  function QrPosterPreview(
    { joinUrl, branchName, queueName, businessName, subtitle },
    ref,
  ) {
    return (
      <div
        ref={ref}
        className="mx-auto w-full max-w-[420px] overflow-hidden rounded-3xl border-2 border-slate-200 shadow-2xl print:shadow-none"
        style={{
          background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 45%, #e0f2fe 100%)",
        }}
      >
        <div className="bg-slate-900 px-8 py-6 text-center text-white">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-xl bg-sky-500 text-lg font-bold">
            QF
          </div>
          <p className="text-xs font-semibold tracking-[0.25em] text-sky-300 uppercase">
            {siteConfig.name}
          </p>
          <h2 className="mt-2 text-2xl leading-tight font-bold tracking-tight">{branchName}</h2>
          <p className="mt-1 text-sm text-slate-400">{businessName}</p>
        </div>

        <div className="flex flex-col items-center px-8 py-8 text-center">
          <p className="text-lg font-semibold text-slate-800">{queueName}</p>
          {subtitle ? (
            <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          ) : null}

          <div className="mt-6 rounded-2xl border-4 border-white bg-white p-5 shadow-lg">
            <QRCode
              value={joinUrl}
              size={220}
              level="H"
              bgColor="#ffffff"
              fgColor="#0f172a"
              style={{ height: "auto", maxWidth: "100%", width: "100%" }}
            />
          </div>

          <p className="mt-8 text-xl font-bold text-slate-900">Scan to join the queue</p>
          <p className="mt-2 max-w-[280px] text-sm leading-relaxed text-slate-600">
            Point your camera here — no app download required.
          </p>

          <div className="mt-8 w-full border-t border-slate-200 pt-4">
            <p className="text-[10px] font-medium tracking-wide text-slate-400 uppercase">
              Join link
            </p>
            <p className="mt-1 font-mono text-[9px] leading-snug break-all text-slate-500">
              {joinUrl.replace(/^https?:\/\//, "")}
            </p>
          </div>
        </div>
      </div>
    );
  },
);
