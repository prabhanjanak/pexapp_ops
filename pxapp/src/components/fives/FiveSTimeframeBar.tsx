import React from 'react';
import { Calendar, Building2, Lock } from 'lucide-react';
import { FiveSPeriodType, FiveSTimeframe, FiveSUnitConfig, FiveSUser } from './types';
import {
  FIVE_S_FY_OPTIONS,
  getSubPeriodOptionsForFiveS
} from './fiveSTimeframe';

interface FiveSTimeframeBarProps {
  currentUser: FiveSUser;
  units: FiveSUnitConfig[];
  timeframe: FiveSTimeframe;
  onTimeframeChange: (next: FiveSTimeframe) => void;
  selectedUnitFilter: string; // 'ALL' or canonical code (e.g. 'CBE', 'SMG')
  onUnitFilterChange?: (unitCode: string) => void;
  allowAllUnits?: boolean;
}

export const FiveSTimeframeBar: React.FC<FiveSTimeframeBarProps> = ({
  currentUser,
  units,
  timeframe,
  onTimeframeChange,
  selectedUnitFilter,
  onUnitFilterChange,
  allowAllUnits = true
}) => {
  const isNetworkSelector =
    currentUser.role === 'president' ||
    currentUser.role === 'superadmin' ||
    currentUser.role === 'auditor';

  const subOptions = getSubPeriodOptionsForFiveS(timeframe.fy, timeframe.periodType);

  const handleFyChange = (fy: string) => {
    const nextSubs = getSubPeriodOptionsForFiveS(fy, timeframe.periodType);
    const matching = nextSubs.find((x) => x.value === timeframe.subPeriod) || nextSubs[Math.min(7, nextSubs.length - 1)] || nextSubs[0];
    onTimeframeChange({
      fy,
      periodType: timeframe.periodType,
      subPeriod: matching ? matching.value : ''
    });
  };

  const handlePeriodTypeChange = (periodType: FiveSPeriodType) => {
    const nextSubs = getSubPeriodOptionsForFiveS(timeframe.fy, periodType);
    let defaultSub = nextSubs[0]?.value || '';
    if (periodType === 'MONTHLY') {
      defaultSub = nextSubs[Math.min(7, nextSubs.length - 1)]?.value || defaultSub;
    } else if (periodType === 'QUARTERLY') {
      defaultSub = 'Q3';
    } else if (periodType === 'HALF_YEARLY') {
      defaultSub = 'H2';
    } else if (periodType === 'YEARLY') {
      defaultSub = 'YEAR';
    }
    onTimeframeChange({
      fy: timeframe.fy,
      periodType,
      subPeriod: defaultSub
    });
  };

  return (
    <div className="bg-white/95 border-b border-slate-200 px-3 sm:px-5 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex items-center flex-wrap gap-2">
        {/* Financial Year */}
        <div className="flex items-center bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-2xs">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mr-1.5">FY</span>
          <select
            value={timeframe.fy}
            onChange={(e) => handleFyChange(e.target.value)}
            className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
          >
            {FIVE_S_FY_OPTIONS.map((fy) => (
              <option key={fy} value={fy}>{fy}</option>
            ))}
          </select>
        </div>

        {/* Period Type */}
        <div className="flex items-center bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-2xs">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mr-1.5">Period</span>
          <select
            value={timeframe.periodType}
            onChange={(e) => handlePeriodTypeChange(e.target.value as FiveSPeriodType)}
            className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
          >
            <option value="MONTHLY">Monthly</option>
            <option value="QUARTERLY">Quarterly (Q1–Q4)</option>
            <option value="HALF_YEARLY">Half-Yearly (H1–H2)</option>
            <option value="YEARLY">Complete Yearly</option>
          </select>
        </div>

        {/* Sub-Period (Month / Quarter / Half / Year) */}
        <div className="flex items-center bg-white border border-teal-500 rounded-xl px-2.5 py-1.5 shadow-2xs ring-1 ring-teal-500/20">
          <Calendar className="w-3.5 h-3.5 text-teal-700 mr-1.5 shrink-0" />
          <select
            value={timeframe.subPeriod}
            onChange={(e) => onTimeframeChange({ ...timeframe, subPeriod: e.target.value })}
            className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
          >
            {subOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Unit Filter: Editable for President/Admin/Auditor, Assigned Unit only for unit-specific roles */}
      <div className="flex items-center gap-2">
        {isNetworkSelector && onUnitFilterChange ? (
          <div className="flex items-center bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-2xs">
            <Building2 className="w-3.5 h-3.5 text-[#0F4C5C] mr-1.5 shrink-0" />
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mr-1.5">Unit</span>
            <select
              value={selectedUnitFilter}
              onChange={(e) => onUnitFilterChange(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer max-w-[200px]"
            >
              {allowAllUnits && <option value="ALL">All Units ({units.length})</option>}
              {units.map((u) => (
                <option key={u.code} value={u.code}>
                  {u.code} — {u.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex items-center bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5 gap-1.5 text-xs font-bold text-slate-700">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Assigned Unit: <strong className="text-slate-900">{currentUser.unit}</strong></span>
          </div>
        )}
      </div>
    </div>
  );
};
