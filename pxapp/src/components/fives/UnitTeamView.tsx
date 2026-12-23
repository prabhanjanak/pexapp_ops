import React, { useMemo } from 'react';
import { Users, Building2, Layers, ShieldCheck, UserCheck } from 'lucide-react';
import { FiveSUnitConfig, FiveSUser } from './types';
import {
  getStoredFiveSContacts,
  normalizeFiveSUnitCode
} from './fiveSContactDirectory';

interface UnitTeamViewProps {
  currentUser: FiveSUser;
  units: FiveSUnitConfig[];
  onBackToDashboard: () => void;
}

export const UnitTeamView: React.FC<UnitTeamViewProps> = ({
  currentUser,
  units,
  onBackToDashboard
}) => {
  const unitCode = normalizeFiveSUnitCode(currentUser.unit);
  const unitConfig = units.find((u) => normalizeFiveSUnitCode(u.code) === unitCode) || units[0];

  // Build department-wise visualization strictly for this unit (no emails or mail controls displayed)
  const teamByZone = useMemo(() => {
    const contacts = getStoredFiveSContacts().filter(
      (c) => normalizeFiveSUnitCode(c.unitCode) === unitCode
    );
    const zoneNames = Object.keys(unitConfig?.zones || {});
    const peopleExtra = Array.isArray(unitConfig?.people) ? unitConfig.people : [];

    return zoneNames.map((zName) => {
      const depts = unitConfig.zones[zName] || [];
      const zoneContact = contacts.find((c) =>
        c.zoneName.toLowerCase().includes(zName.toLowerCase()) ||
        zName.toLowerCase().includes(c.zoneName.toLowerCase())
      );
      const customZoneLead = peopleExtra.find(
        (p) => p.roleType === 'Zone In-Charge' && (p.zone || '').toLowerCase() === zName.toLowerCase()
      );

      const deptCards = depts.map((deptName) => {
        const contactMatch = contacts.find(
          (c) =>
            (c.zoneName.toLowerCase().includes(zName.toLowerCase()) ||
              zName.toLowerCase().includes(c.zoneName.toLowerCase())) &&
            (c.departmentName.toLowerCase().includes(deptName.toLowerCase()) ||
              deptName.toLowerCase().includes(c.departmentName.toLowerCase()))
        );
        const customDeptMembers = peopleExtra.filter(
          (p) =>
            (p.department || '').toLowerCase() === deptName.toLowerCase() &&
            (!p.zone || p.zone.toLowerCase() === zName.toLowerCase())
        );

        const members: Array<{ name: string; role: string }> = [];
        if (contactMatch?.deptInchargeName) {
          members.push({
            name: contactMatch.deptInchargeName,
            role: contactMatch.deptInchargeDesignation || 'Department In-Charge'
          });
        }
        for (const m of customDeptMembers) {
          if (!members.some((x) => x.name.toLowerCase() === m.name.toLowerCase())) {
            members.push({
              name: m.name,
              role: m.designation || m.roleType
            });
          }
        }
        if (members.length === 0) {
          members.push({
            name: zoneContact?.zoneInchargeName || unitConfig.unitHeadName || 'Unit Department Lead',
            role: 'Area In-Charge (Assigned)'
          });
        }
        return {
          department: deptName,
          members
        };
      });

      return {
        zoneName: zName,
        zoneInchargeName: customZoneLead?.name || zoneContact?.zoneInchargeName || 'Zone Coordinator',
        zoneInchargeDesignation: customZoneLead?.designation || zoneContact?.zoneInchargeDesignation || 'Zone In-Charge',
        departments: deptCards
      };
    });
  }, [unitCode, unitConfig]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#0F4C5C] to-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 border border-orange-200">
                {unitConfig.code}
              </span>
              <h1 className="text-lg sm:text-xl font-black text-slate-900">
                Your Team — {unitConfig.name}
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Department-wise &amp; zone-wise unit structure across {unitConfig.city}, {unitConfig.state}.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToDashboard}
          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer self-start sm:self-auto"
        >
          ← Back to 5S Dashboard
        </button>
      </div>

      {/* Unit Leadership Cards (Names & Roles Only — No Email Addresses) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200 text-orange-700 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-wider text-orange-700">Unit Head</div>
            <div className="text-sm font-black text-slate-900 truncate">{unitConfig.unitHeadName || currentUser.name}</div>
            <div className="text-[11px] text-slate-500 font-medium">{unitConfig.code} • Unit Administration</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-wider text-teal-700">Chief Medical Officer (CMO)</div>
            <div className="text-sm font-black text-slate-900 truncate">{unitConfig.cmoName || 'Clinical Leadership'}</div>
            <div className="text-[11px] text-slate-500 font-medium">{unitConfig.code} • Clinical Governance</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">Unit Structure</div>
            <div className="text-sm font-black text-slate-900">
              {teamByZone.length} Zones • {teamByZone.reduce((s, z) => s + z.departments.length, 0)} Departments
            </div>
            <div className="text-[11px] text-slate-500 font-medium">{unitConfig.city}, {unitConfig.state}</div>
          </div>
        </div>
      </div>

      {/* Zone & Department-Wise Visualization */}
      <div className="space-y-5">
        {teamByZone.map((zone) => (
          <div key={zone.zoneName} className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-orange-50 text-orange-700 border border-orange-200">
                  <Layers className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-black text-slate-900">{zone.zoneName}</h2>
                  <p className="text-xs text-slate-500">{zone.departments.length} Departments</p>
                </div>
              </div>

              <div className="px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-xs font-bold text-teal-900">
                Zone In-Charge: <span className="font-black">{zone.zoneInchargeName}</span>
                <span className="text-teal-700 font-medium"> ({zone.zoneInchargeDesignation})</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {zone.departments.map((d) => (
                <div key={d.department} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                  <div className="text-xs font-black text-slate-900 leading-snug">{d.department}</div>
                  <div className="space-y-1">
                    {d.members.map((m, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-slate-100 text-[11px]">
                        <span className="font-bold text-slate-800 truncate">{m.name}</span>
                        <span className="text-[10px] font-semibold text-slate-500 shrink-0">{m.role}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
