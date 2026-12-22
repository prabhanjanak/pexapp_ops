import React, { useState, useRef, useEffect } from 'react';
import { Bottleneck, BottleneckCategory, BottleneckStatus, HospitalUnit, STATUS_PERCENT_MAP } from '../types';
import { CATEGORIES } from '../data/seedData';
import { api } from '../services/api';
import { loadUnitAssignees, UnitAssigneeOption } from '../utils/unitAssignees';
import { X, PlusCircle, Camera, Building2, UserCheck } from 'lucide-react';
import { processAndCompressImage, IMAGE_INPUT_ACCEPT } from '../utils/imageUtils';

interface AddBottleneckModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (newBottleneck: Omit<Bottleneck, 'id' | 'lastUpdated'>, targetUnitId?: string) => void;
  unitName?: string;
  units?: HospitalUnit[];
  defaultUnitId?: string;
}

export const AddBottleneckModal: React.FC<AddBottleneckModalProps> = ({
  isOpen,
  onClose,
  onAdd,
  unitName,
  units,
  defaultUnitId
}) => {
  const [selectedTargetUnitId, setSelectedTargetUnitId] = useState<string>(
    defaultUnitId || (units && units.length > 0 ? units[0].id : '')
  );
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BottleneckCategory>('OPD Wait Time');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState<BottleneckStatus>('Not Started');
  const [owner, setOwner] = useState('');
  const [unitAssignees, setUnitAssignees] = useState<UnitAssigneeOption[]>([]);
  const [selectedAssigneeKey, setSelectedAssigneeKey] = useState('');
  const [isLoadingAssignees, setIsLoadingAssignees] = useState(false);
  const [impactLevel, setImpactLevel] = useState<'High' | 'Medium' | 'Low'>('High');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [remarks, setRemarks] = useState('');
  const [beforePhotos, setBeforePhotos] = useState<string[]>([]);
  const [afterPhotos, setAfterPhotos] = useState<string[]>([]);
  const [tasks, setTasks] = useState<{ id: string; text: string; isCompleted: boolean }[]>([]);
  const [newPointText, setNewPointText] = useState('');
  const [isProcessingPhotos, setIsProcessingPhotos] = useState(false);
  const [availableCategories, setAvailableCategories] = useState<string[]>([...CATEGORIES]);
  const [formError, setFormError] = useState<string>('');

  useEffect(() => {
    if (defaultUnitId) {
      setSelectedTargetUnitId(defaultUnitId);
    } else if (units && units.length > 0 && !selectedTargetUnitId) {
      setSelectedTargetUnitId(units[0].id);
    }
  }, [defaultUnitId, units]);

  const activeUnitObj = units?.find((u) => u.id === selectedTargetUnitId) || (unitName ? units?.find((u) => u.name === unitName) : undefined);
  const effectiveUnitId = selectedTargetUnitId || activeUnitObj?.id || '';

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setSelectedAssigneeKey('');
    setOwner('');
    setFormError('');
    if (!effectiveUnitId) {
      setUnitAssignees([]);
      return;
    }
    setIsLoadingAssignees(true);
    loadUnitAssignees(effectiveUnitId, activeUnitObj || (unitName ? { name: unitName } : undefined))
      .then((list) => {
        if (!cancelled) {
          setUnitAssignees(list);
        }
      })
      .catch(() => {
        if (!cancelled) setUnitAssignees([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingAssignees(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, effectiveUnitId]);

  const beforeInputRef = useRef<HTMLInputElement>(null);
  const afterInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      api.getCategories()
        .then((cats) => {
          if (cats && cats.length > 0) {
            setAvailableCategories(cats.map(c => c.name));
            if (!category) setCategory(cats[0].name);
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAddPoint = (pointText: string) => {
    if (!pointText.trim()) return;
    const newTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      text: pointText.trim(),
      isCompleted: false
    };
    setTasks(prev => [...prev, newTask]);
    setNewPointText('');
  };

  const handleRemovePoint = (idx: number) => {
    setTasks(prev => prev.filter((_, i) => i !== idx));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'before' | 'after') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsProcessingPhotos(true);
    try {
      const fileList: File[] = Array.from(files);
      const urls = await Promise.all(fileList.map((file) => processAndCompressImage(file)));
      const valid = urls.filter(Boolean);
      if (target === 'before') {
        setBeforePhotos((prev) => [...prev, ...valid]);
      } else {
        setAfterPhotos((prev) => [...prev, ...valid]);
      }
    } finally {
      setIsProcessingPhotos(false);
      e.target.value = '';
    }
  };

  const removeBeforePhoto = (idx: number) => {
    setBeforePhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const removeAfterPhoto = (idx: number) => {
    setAfterPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!title.trim()) {
      setFormError('Please enter a bottleneck title.');
      return;
    }

    const pickedPerson =
      selectedAssigneeKey && selectedAssigneeKey !== '__CUSTOM__'
        ? unitAssignees.find((p) => p.id === selectedAssigneeKey)
        : undefined;
    const assignedPersonName = pickedPerson ? pickedPerson.name : owner.trim();
    if (!assignedPersonName) {
      setFormError('Please select a specific person to assign this bottleneck to.');
      return;
    }

    const percent = STATUS_PERCENT_MAP[status] || 0;
    const resolvedOwnerLabel = pickedPerson
      ? `${pickedPerson.name}${pickedPerson.designation ? ` (${pickedPerson.designation})` : ''}`
      : assignedPersonName;

    onAdd(
      {
        title: title.trim(),
        category,
        department: (department.trim() || pickedPerson?.department || undefined),
        status,
        percentComplete: percent,
        owner: resolvedOwnerLabel,
        assignedEmployeeId: pickedPerson?.id,
        assignedEmployeeName: assignedPersonName,
        assignedEmployeeDept: pickedPerson?.department || department.trim() || undefined,
        assignedEmployeeEmail: pickedPerson?.email || undefined,
        assignedAt: new Date().toISOString(),
        impactLevel,
        targetDate: targetDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        notes: notes.trim(),
        remarks: remarks.trim(),
        beforePhotos,
        afterPhotos,
        tasks
      },
      selectedTargetUnitId || undefined
    );

    // Reset form
    setTitle('');
    setStatus('Not Started');
    setOwner('');
    setSelectedAssigneeKey('');
    setFormError('');
    setDepartment('');
    setNotes('');
    setRemarks('');
    setBeforePhotos([]);
    setAfterPhotos([]);
    setTasks([]);
    setNewPointText('');
    onClose();
  };

  const currentUnitDisplay = units?.find(u => u.id === selectedTargetUnitId)?.name || unitName || 'Hospital Unit';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header with Orange Gradient Accent */}
        <div className="bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500 text-white px-6 py-4 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-amber-100" />
            <h2 className="text-lg font-black tracking-tight">Log New Operational Bottleneck</h2>
          </div>
          <button
            type="button"
            id="close-add-modal"
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {/* Target Hospital Unit Selector */}
          {units && units.length > 0 ? (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Target Hospital Unit *
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-orange-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  required
                  id="add-bottleneck-unit-select"
                  value={selectedTargetUnitId}
                  onChange={(e) => setSelectedTargetUnitId(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 bg-orange-50/50 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {u.city}, {u.state}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="bg-orange-50/80 p-3 rounded-2xl border border-orange-100 text-xs text-orange-950 font-medium">
              Registering bottleneck for <span className="font-extrabold text-orange-900">{currentUnitDisplay}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Bottleneck Title / Problem Description *
            </label>
            <input
              type="text"
              required
              id="add-bottleneck-title"
              placeholder="e.g. Dilation waiting time exceeding 45 mins during morning retina clinic"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Clinical Category
              </label>
              <select
                id="add-bottleneck-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as BottleneckCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Impact Level
              </label>
              <select
                id="add-bottleneck-impact"
                value={impactLevel}
                onChange={(e) => setImpactLevel(e.target.value as 'High' | 'Medium' | 'Low')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold text-slate-800 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
              >
                <option value="High">🔴 High Priority / Critical</option>
                <option value="Medium">🟡 Medium Priority</option>
                <option value="Low">🟢 Low / Operational</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Department / Section (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Outpatient Department / Lab"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-orange-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Initial Workflow Status
              </label>
              <select
                id="add-bottleneck-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as BottleneckStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none font-bold text-slate-800"
              >
                <option value="Not Started">🟡 1. Not Started (0%)</option>
                <option value="In progress">🔵 2. In progress (50%)</option>
                <option value="Completed">🟢 3. Completed (100%)</option>
              </select>
            </div>
          </div>

          {/* Before Photos Multi-Upload */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Upload Before Photos (Evidence)
              </label>
              <span className="text-[10px] text-slate-400 font-semibold">{beforePhotos.length} photo(s) selected</span>
            </div>

            <input
              ref={beforeInputRef}
              type="file"
              accept={IMAGE_INPUT_ACCEPT}
              multiple
              className="hidden"
              onChange={(e) => handlePhotoUpload(e, 'before')}
            />

            <div className="p-3 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/70 hover:border-orange-400 transition-colors">
              <div className="flex items-center gap-2 flex-wrap mb-2">
                {beforePhotos.map((photoUrl, idx) => (
                  <div key={idx} className="relative group w-14 h-14 rounded-xl overflow-hidden border border-slate-300 shrink-0">
                    <img src={photoUrl} alt={`Before ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeBeforePhoto(idx)}
                      className="absolute top-1 right-1 bg-rose-600 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      title="Remove photo"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => beforeInputRef.current?.click()}
                className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-300 hover:border-orange-500 rounded-xl text-xs font-bold text-slate-700 hover:text-orange-600 transition-all cursor-pointer shadow-2xs"
              >
                <Camera className="w-3.5 h-3.5 text-orange-500" />
                <span>{isProcessingPhotos ? 'Processing Photos...' : 'Add Before Photos'}</span>
              </button>
            </div>
          </div>

          {/* Target Date & Assign To Specific Person */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Target Resolution Date
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-orange-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-orange-600" />
                <span>Assign To (Person) *</span>
              </label>
              <select
                required
                id="add-bottleneck-assignee-select"
                value={selectedAssigneeKey}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedAssigneeKey(val);
                  setFormError('');
                  const matched = unitAssignees.find((p) => p.id === val);
                  if (matched) {
                    setOwner(matched.name);
                    if (!department.trim() && matched.department) {
                      setDepartment(matched.department);
                    }
                  } else if (val !== '__CUSTOM__') {
                    setOwner('');
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 bg-white focus:ring-2 focus:ring-orange-500 outline-none cursor-pointer"
              >
                <option value="">
                  {isLoadingAssignees
                    ? 'Loading unit personnel...'
                    : `-- Select Person in ${currentUnitDisplay} --`}
                </option>
                {unitAssignees.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name} — {person.designation || person.department}
                  </option>
                ))}
                <option value="__CUSTOM__">+ Specify Custom Person Name...</option>
              </select>
            </div>
          </div>

          {selectedAssigneeKey === '__CUSTOM__' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Specify Assigned Person Name *
              </label>
              <input
                type="text"
                required
                placeholder="Enter exact full name of person responsible..."
                value={owner}
                onChange={(e) => {
                  setOwner(e.target.value);
                  setFormError('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:ring-2 focus:ring-orange-500 outline-none"
              />
            </div>
          )}

          {formError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
              {formError}
            </div>
          )}

          {/* Action Notes / Remarks */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Action Plan / Operational Notes
            </label>
            <textarea
              rows={2}
              placeholder="Outline steps to resolve this bottleneck..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-orange-500 outline-none resize-none"
            />
          </div>

          {/* Action Checklist & Tasks to Do (Directives & Points) */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-black text-slate-900 uppercase tracking-wider">
                Action Checklist / Directive Points ({tasks.length})
              </label>
              <span className="text-[10px] text-slate-500 font-semibold">
                Tasks for unit head to mark as done
              </span>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400">Quick:</span>
              {['OP Flow', 'IP Flow', 'NPS Audit', 'DBCS', 'YTD Review', 'MTD Check', 'SOP Adherence', 'Staff Training'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAddPoint(preset)}
                  className="px-2 py-0.5 rounded-md bg-white hover:bg-orange-50 hover:text-orange-700 text-[10px] font-bold text-slate-600 border border-slate-200 cursor-pointer transition-colors"
                >
                  + {preset}
                </button>
              ))}
            </div>

            {/* Points List */}
            {tasks.length > 0 && (
              <div className="space-y-1.5 bg-white p-2.5 rounded-xl border border-slate-200">
                {tasks.map((t, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-4 h-4 rounded-full border border-slate-300 flex items-center justify-center text-[10px] text-slate-400 font-bold shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-bold text-slate-800 truncate">{t.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemovePoint(idx)}
                      className="text-slate-400 hover:text-rose-600 p-1 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Input to Add Point */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Type specific action point or directive..."
                value={newPointText}
                onChange={(e) => setNewPointText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddPoint(newPointText);
                  }
                }}
                className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <button
                type="button"
                onClick={() => handleAddPoint(newPointText)}
                disabled={!newPointText.trim()}
                className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0"
              >
                + Add Point
              </button>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="submit-bottleneck-btn"
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white text-xs font-extrabold shadow-md shadow-orange-600/20 hover:scale-[1.02] transition-all cursor-pointer"
            >
              Log Bottleneck
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
