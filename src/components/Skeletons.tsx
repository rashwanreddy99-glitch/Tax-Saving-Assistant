import React from "react";

export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-6 animate-page-enter" aria-busy="true" aria-label="Loading dashboard">
    <div className="fintech-card p-6 sm:p-7">
      <div className="skeleton-shimmer h-3 w-40 rounded-md" />
      <div className="skeleton-shimmer mt-3 h-8 w-72 rounded-md" />
      <div className="skeleton-shimmer mt-2.5 h-4 w-full max-w-xl rounded-md" />
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="fintech-card p-5">
          <div className="flex items-center justify-between">
            <div className="skeleton-shimmer h-3.5 w-28 rounded-md" />
            <div className="skeleton-shimmer h-9 w-9 rounded-xl" />
          </div>
          <div className="skeleton-shimmer mt-4 h-7 w-36 rounded-md" />
          <div className="skeleton-shimmer mt-2 h-3 w-40 rounded-md" />
        </div>
      ))}
    </div>
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="fintech-card p-6 lg:col-span-5">
        <div className="skeleton-shimmer h-4 w-40 rounded-md" />
        <div className="skeleton-shimmer mt-6 h-56 w-full rounded-xl" />
      </div>
      <div className="fintech-card p-6 lg:col-span-7">
        <div className="skeleton-shimmer h-4 w-48 rounded-md" />
        <div className="skeleton-shimmer mt-6 h-56 w-full rounded-xl" />
      </div>
    </div>
  </div>
);

export const SummaryPanelSkeleton: React.FC = () => (
  <div className="space-y-3 py-2" aria-busy="true">
    <div className="skeleton-shimmer h-10 w-44 rounded-lg" />
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <div key={i} className="flex items-center justify-between py-1">
        <div className="skeleton-shimmer h-3.5 w-36 rounded" />
        <div className="skeleton-shimmer h-3.5 w-20 rounded" />
      </div>
    ))}
  </div>
);
