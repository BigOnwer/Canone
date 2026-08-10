"use client";

import { ArrowRight, LockKeyhole } from "lucide-react";

interface PlanUpgradeNoticeProps {
  title: string;
  description: string;
  compact?: boolean;
}

export default function PlanUpgradeNotice({
  title,
  description,
  compact = false,
}: PlanUpgradeNoticeProps) {
  return (
    <section className={`clip-corner border border-[#FF4D00]/25 bg-[#fff8f4] ${compact ? "p-4" : "p-6"}`}>
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-[#FF4D00] text-white">
          <LockKeyhole size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display font-bold text-[#0f0f0f]">{title}</p>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
          <a
            href="/dashboard/billing"
            className="mt-3 inline-flex items-center gap-2 bg-[#0f0f0f] px-3 py-2 text-xs font-bold text-white hover:bg-[#FF4D00]"
          >
            Ver planos <ArrowRight size={13} />
          </a>
        </div>
      </div>
    </section>
  );
}
