import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Stethoscope, FileText, BarChart2, Users,
  Calendar, Activity, TrendingUp, Clock, CheckCircle, ChevronRight, X, Upload, ImageIcon,
  Search, Syringe, ClipboardList, AlertTriangle, DollarSign
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

const API_SCHEDULES = 'http://127.0.0.1:8000/api/clinical/vaccination-schedules';

/* ── Inline Injection Checklist Sub-Component ─────────── */
const InjectionChecklistInline = ({ options, petId, petDetail, age, authFetch, isLivestock }) => {
  const [checked, setChecked] = React.useState([]);
  const [submitting, setSubmitting] = React.useState(false);
  const [existingSchedules, setExistingSchedules] = React.useState([]);
  const [loadingExisting, setLoadingExisting] = React.useState(true);
  const [justGenerated, setJustGenerated] = React.useState(null);

  // Fetch existing vaccination schedules for this pet/livestock from DB
  React.useEffect(() => {
    if (!petId) return;
    const fetchExisting = async () => {
      setLoadingExisting(true);
      try {
        const endpoint = isLivestock ? 'livestocks' : 'pets';
        const res = await authFetch(`http://localhost:8000/api/citizens/${endpoint}/${petId}/medical_report/`);
        if (res.ok) {
          const data = await res.json();
          setExistingSchedules(data.vaccination_schedules || []);
        }
      } catch (err) {
        console.error('Failed to fetch existing schedules:', err);
      }
      setLoadingExisting(false);
    };
    fetchExisting();
  }, [petId, authFetch, isLivestock]);

  const toggle = (key) => {
    setChecked(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const handleSave = async () => {
    if (checked.length === 0) return;
    setSubmitting(true);
    try {
      const res = await authFetch(`${API_SCHEDULES}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pet_id: petId,
          animal_type: (petDetail.species || '').toLowerCase(),
          animal_name: petDetail.name,
          date_of_birth: petDetail.dob,
          gender: (petDetail.gender || '').toLowerCase(),
          vaccines_given: checked,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setJustGenerated(data);
        setExistingSchedules(prev => [data, ...prev]);
        setChecked([]);
      } else {
        alert(data.error || 'Failed to generate schedule.');
      }
    } catch (err) {
      console.error(err);
      alert('Error saving vaccination data.');
    }
    setSubmitting(false);
  };

  const handleMarkItemComplete = async (scheduleId, itemId) => {
    try {
      const res = await authFetch(`${API_SCHEDULES}/${scheduleId}/mark-item/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item_id: itemId }),
      });
      if (res.ok) {
        setExistingSchedules(prev =>
          prev.map(s => s.id === scheduleId ? {
            ...s,
            items: s.items.map(i => i.id === itemId ? { ...i, is_completed: true } : i)
          } : s)
        );
      }
    } catch (err) { console.error(err); }
  };

  const handleDeleteSchedule = async (scheduleId) => {
    if (!window.confirm('Are you sure you want to delete this vaccination schedule? This action cannot be undone.')) return;
    try {
      const res = await authFetch(`${API_SCHEDULES}/${scheduleId}/`, { method: 'DELETE' });
      if (res.ok || res.status === 204) {
        setExistingSchedules(prev => prev.filter(s => s.id !== scheduleId));
      } else {
        alert('Failed to delete schedule.');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting schedule.');
    }
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const TRACK_LABELS = {
    puppy: 'Puppy', kitten: 'Kitten', cattle: 'Cattle',
    small_ruminant: 'Ruminant', poultry: 'Poultry', equine: 'Equine', custom: 'Custom',
  };

  return (
    <div>
      {/* ── Existing Schedules from DB ── */}
      {!loadingExisting && existingSchedules.length > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em', marginBottom: '0.6rem' }}>
            📋 Existing Injection Records
          </p>
          {existingSchedules.map(schedule => {
            const items = schedule.items || [];
            const vaccineItems = items.filter(i => i.item_type !== 'deworming');
            const completed = vaccineItems.filter(i => i.is_completed).length;
            const total = vaccineItems.length;
            const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

            return (
              <div key={schedule.id} style={{
                background: 'rgba(129,140,248,0.05)', border: '1px solid rgba(129,140,248,0.15)',
                borderRadius: 12, padding: '1rem', marginBottom: '0.75rem',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontWeight: 700, color: '#818cf8', fontSize: '0.9rem' }}>
                      💉 {schedule.animal_name}
                    </span>
                    <span style={{
                      fontSize: '0.6rem', fontWeight: 700, padding: '0.08rem 0.4rem', borderRadius: 12,
                      background: 'rgba(129,140,248,0.12)', color: '#a78bfa', border: '1px solid rgba(129,140,248,0.25)',
                      textTransform: 'uppercase',
                    }}>
                      {TRACK_LABELS[schedule.track] || schedule.track}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.6)' }}>
                      {completed}/{total} done ({pct}%)
                    </span>
                    <button
                      onClick={() => handleDeleteSchedule(schedule.id)}
                      title="Delete this vaccination schedule"
                      style={{
                        padding: '0.2rem 0.4rem', borderRadius: 5, border: '1px solid rgba(239,68,68,0.3)',
                        background: 'rgba(239,68,68,0.08)', color: '#ef4444', fontSize: '0.65rem',
                        fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                      }}
                    >🗑 Delete</button>
                  </div>
                </div>
                {/* Progress bar */}
                <div style={{ background: 'rgba(255,255,255,0.12)', borderRadius: 6, height: 6, marginBottom: '0.6rem', overflow: 'hidden' }}>
                  <div style={{
                    width: `${pct}%`, height: '100%', borderRadius: 6,
                    background: pct === 100 ? '#4ade80' : 'linear-gradient(90deg, #818cf8, #6366f1)',
                    transition: 'width 0.5s ease'
                  }} />
                </div>
                {/* Items list */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', maxHeight: 220, overflowY: 'auto' }}>
                  {items
                    .sort((a, b) => new Date(a.scheduled_date) - new Date(b.scheduled_date))
                    .map(item => {
                      const isUpcoming = new Date(item.scheduled_date) >= new Date(new Date().toISOString().split('T')[0]);
                      return (
                        <div key={item.id} style={{
                          display: 'flex', alignItems: 'center', gap: '0.5rem',
                          padding: '0.35rem 0.5rem', borderRadius: 6,
                          background: item.is_completed ? 'rgba(74,222,128,0.04)' : 'rgba(255,255,255,0.02)',
                          fontSize: '0.78rem',
                        }}>
                          <span style={{
                            display: 'inline-flex', padding: '0.06rem 0.35rem', borderRadius: 4,
                            fontSize: '0.55rem', fontWeight: 800, textTransform: 'uppercase',
                            background: item.item_type === 'deworming' ? 'rgba(251,191,36,0.15)' : item.item_type === 'annual' ? 'rgba(129,140,248,0.15)' : item.item_type === 'seasonal' ? 'rgba(34,211,238,0.15)' : 'rgba(74,222,128,0.15)',
                            color: item.item_type === 'deworming' ? '#fbbf24' : item.item_type === 'annual' ? '#818cf8' : item.item_type === 'seasonal' ? '#22d3ee' : '#4ade80',
                          }}>
                            {item.item_type === 'deworming' ? '🪱' : item.item_type === 'injection' ? '💉' : item.item_type === 'annual' ? '🔄' : '📅'}
                          </span>
                          <span style={{
                            flex: 1, fontWeight: 600,
                            color: item.is_completed ? 'rgba(255,255,255,0.35)' : '#fff',
                            textDecoration: item.is_completed ? 'line-through' : 'none',
                          }}>
                            {item.title}
                          </span>
                          <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.68rem', whiteSpace: 'nowrap' }}>
                            {formatDate(item.scheduled_date)}
                          </span>
                          {(() => {
                            const schedDate = new Date(item.scheduled_date + 'T00:00:00');
                            const now = new Date();
                            const todayStr = now.toISOString().split('T')[0];
                            const monthReached = (now.getFullYear() > schedDate.getFullYear()) ||
                              (now.getFullYear() === schedDate.getFullYear() && now.getMonth() >= schedDate.getMonth());
                            const isPast = item.scheduled_date < todayStr;
                            const daysUntil = Math.ceil((schedDate - now) / (1000*60*60*24));

                            if (item.is_completed) {
                              return (
                                <button
                                  onClick={() => handleMarkItemComplete(schedule.id, item.id)}
                                  title="Click to undo"
                                  style={{
                                    padding: '0.15rem 0.4rem', borderRadius: 5, fontSize: '0.62rem',
                                    border: '1px solid rgba(74,222,128,0.4)', background: 'rgba(74,222,128,0.15)',
                                    color: '#4ade80', fontWeight: 700, cursor: 'pointer',
                                  }}
                                >✓ Done</button>
                              );
                            } else if (monthReached) {
                              return (
                                <button
                                  onClick={() => handleMarkItemComplete(schedule.id, item.id)}
                                  style={{
                                    padding: '0.15rem 0.4rem', borderRadius: 5, fontSize: '0.62rem',
                                    border: '1px solid rgba(74,222,128,0.3)', background: 'rgba(74,222,128,0.08)',
                                    color: '#4ade80', fontWeight: 700, cursor: 'pointer',
                                  }}
                                >Done</button>
                              );
                            } else if (isPast) {
                              return <span style={{ color: '#ef4444', fontSize: '0.62rem', fontWeight: 700, background: 'rgba(239,68,68,0.1)', padding: '0.1rem 0.3rem', borderRadius: 4 }}>Missed</span>;
                            } else {
                              return <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.58rem', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                                <span>🔒</span>
                                <span>{daysUntil}d</span>
                              </span>;
                            }
                          })()}
                        </div>
                      );
                    })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── New Injection Confirmation ── */}
      <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em', marginBottom: '0.5rem' }}>
        💉 Administer New Injections Today
      </p>
      <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.78rem', marginBottom: '0.6rem' }}>
        Check which injections were given during this visit to generate future reminders:
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.85rem' }}>
        {options.map(v => (
          <label key={v.key} style={{
            display: 'flex', alignItems: 'center', gap: '0.75rem',
            padding: '0.6rem 0.85rem', borderRadius: 8, cursor: 'pointer',
            background: checked.includes(v.key) ? 'rgba(74,222,128,0.08)' : 'rgba(255,255,255,0.02)',
            border: `1px solid ${checked.includes(v.key) ? 'rgba(74,222,128,0.3)' : 'rgba(255,255,255,0.08)'}`,
            transition: 'all 0.2s',
          }}>
            <input
              type="checkbox"
              checked={checked.includes(v.key)}
              onChange={() => toggle(v.key)}
              style={{ width: 15, height: 15, accentColor: '#4ade80' }}
            />
            <span style={{ fontWeight: 600, color: checked.includes(v.key) ? '#4ade80' : 'rgba(255,255,255,0.8)', fontSize: '0.82rem' }}>
              {v.label}
            </span>
          </label>
        ))}
      </div>
      <button
        disabled={checked.length === 0 || submitting}
        onClick={handleSave}
        style={{
          padding: '0.6rem 1.25rem', borderRadius: 10, border: 'none',
          background: checked.length > 0 ? 'linear-gradient(135deg, #818cf8, #6366f1)' : 'rgba(255,255,255,0.08)',
          color: '#fff', fontWeight: 700, fontSize: '0.85rem', cursor: checked.length > 0 ? 'pointer' : 'not-allowed',
          opacity: checked.length > 0 ? 1 : 0.5, transition: 'all 0.2s',
        }}
      >
        {submitting ? '⏳ Generating...' : '💉 Save & Generate Future Timeline'}
      </button>

      {/* Show just-generated timeline */}
      {justGenerated && (
        <div style={{ marginTop: '1rem', background: 'rgba(74,222,128,0.06)', border: '1px solid rgba(74,222,128,0.2)', borderRadius: 12, padding: '1rem' }}>
          <p style={{ color: '#4ade80', fontWeight: 700, fontSize: '0.85rem', margin: '0 0 0.25rem 0' }}>
            ✅ New timeline generated with {(justGenerated.items || []).filter(i => i.item_type !== 'deworming').length} injection reminders!
          </p>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.72rem', margin: 0 }}>
            📱 Owner has been notified. Deworming reminders set 4 days before each injection.
          </p>
        </div>
      )}
    </div>
  );
};

class Queue {
  constructor(items = []) {
    this.items = [...items];
  }
  enqueue(item) {
    this.items.push(item);
  }
  dequeue() {
    return this.items.shift();
  }
  peek() {
    return this.items[0];
  }
  isEmpty() {
    return this.items.length === 0;
  }
  size() {
    return this.items.length;
  }
  getElements() {
    return this.items;
  }
  enqueueFront(item) {
    this.items.unshift(item);
  }
}

const VetDashboard = () => {
  const { user, authFetch } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(null);
  
  // Queue DSA States
  const [queueData, setQueueData] = useState([]);
  const [skippedList, setSkippedList] = useState([]);
  const [callingApptId, setCallingApptId] = useState(null);

  // New Enterprise Metrics State
  const [followUps, setFollowUps] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [globalSearchResults, setGlobalSearchResults] = useState(null);
  const [isSearching, setIsSearching] = useState(false);

  // Calendar State
  const [calendarStartDate, setCalendarStartDate] = useState(new Date());

  // Consultation Form
  const [consultationData, setConsultationData] = useState({
    vital_signs: { weight: '', temp: '', heartRate: '' },
    soap: { subjective: '', objective: '', assessment: '', plan: '' },
    zoonotic_disease_flag: '',
    health_status: 'Healthy',
    media: null,
    follow_up_enabled: false,
    follow_up_date: '',
    follow_up_notes: ''
  });
  const [patientHistory, setPatientHistory] = useState(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [selectedConsultation, setSelectedConsultation] = useState(null);
  
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [downloadDate, setDownloadDate] = useState('');

  const formatTimeStr = (timeStr) => {
    if (!timeStr) return '';
    const [h, m] = timeStr.split(':');
    const hr = parseInt(h);
    const ampm = hr >= 12 ? 'PM' : 'AM';
    const displayHr = hr % 12 || 12;
    return `${String(displayHr).padStart(2, '0')}:${m} ${ampm}`;
  };

  const getSlotAndQueueInfo = (appt, activeList) => {
    if (!appt) return '';
    const sortedSlots = [...slots].sort((a, b) => a.start_time.localeCompare(b.start_time));
    const slotIdx = sortedSlots.findIndex(s => s.id === appt.slot);
    const slotNum = slotIdx !== -1 ? slotIdx + 1 : 1;
    
    // Find all appointments in the active list that belong to this slot
    const slotAppts = activeList.filter(a => a.slot === appt.slot);
    // Find the index of the current appointment in this slot's sub-list
    const queuePos = slotAppts.findIndex(a => a.id === appt.id) + 1;
    
    const timeStr = appt.slot_detail
      ? ` (${formatTimeStr(appt.slot_detail.start_time)} - ${formatTimeStr(appt.slot_detail.end_time)})`
      : '';
    
    return `Slot ${slotNum} - Queue #${queuePos}${timeStr}`;
  };

  const formatApptTime = (appt) => {
    if (appt?.slot_detail) {
      const start = formatTimeStr(appt.slot_detail.start_time);
      const end = formatTimeStr(appt.slot_detail.end_time);
      const sortedSlots = [...slots].sort((a, b) => a.start_time.localeCompare(b.start_time));
      const idx = sortedSlots.findIndex(s => s.id === appt.slot);
      const slotNum = idx !== -1 ? `Slot ${idx + 1}` : 'Slot';
      return `${slotNum} (${start} - ${end})`;
    }
    return new Date(appt.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const [slots, setSlots] = useState([]);
  const [scheduleDays, setScheduleDays] = useState([]);
  const [editingSlotId, setEditingSlotId] = useState(null);
  const [editingSlotData, setEditingSlotData] = useState({ start_time: '', end_time: '', max_appointments: 10 });
  const [newHoliday, setNewHoliday] = useState({ date: '', description: '' });
  const [editingHolidayId, setEditingHolidayId] = useState(null);
  const [editingHolidayData, setEditingHolidayData] = useState({ date: '', description: '' });

  // Emergency Leave state
  const [showEmergencyLeaveModal, setShowEmergencyLeaveModal] = useState(false);
  const [emergencyLeaveData, setEmergencyLeaveData] = useState({ date: new Date().toISOString().split('T')[0], reason: '' });
  const [emergencyLeaveLoading, setEmergencyLeaveLoading] = useState(false);
  const [emergencyLeaveResult, setEmergencyLeaveResult] = useState(null);

  const fetchSlotsAndDays = async () => {
    try {
      const [slotsRes, daysRes] = await Promise.all([
        authFetch('http://localhost:8000/api/clinical/slots/'),
        authFetch('http://localhost:8000/api/clinical/schedule-days/')
      ]);
      if (slotsRes.ok) {
        const d = await slotsRes.json();
        setSlots(d.results || (Array.isArray(d) ? d : []));
      }
      if (daysRes.ok) {
        const d = await daysRes.json();
        setScheduleDays(d.results || (Array.isArray(d) ? d : []));
      }
    } catch (err) {
      console.error("Fetch Slots/Days Error", err);
    }
  };

  const handleStartEditSlot = (slot) => {
    setEditingSlotId(slot.id);
    setEditingSlotData({
      start_time: slot.start_time.substring(0, 5),
      end_time: slot.end_time.substring(0, 5),
      max_appointments: slot.max_appointments
    });
  };

  const handleSaveSlot = async (slotId) => {
    try {
      const res = await authFetch(`http://localhost:8000/api/clinical/slots/${slotId}/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingSlotData)
      });
      if (res.ok) {
        setEditingSlotId(null);
        await fetchSlotsAndDays();
      } else {
        const err = await res.json();
        alert("Failed to update slot: " + JSON.stringify(err));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateHoliday = async (e) => {
    e.preventDefault();
    if (!newHoliday.date) {
      alert("Please choose a date.");
      return;
    }
    try {
      const res = await authFetch('http://localhost:8000/api/clinical/schedule-days/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: newHoliday.date,
          status: 'holiday',
          description: newHoliday.description
        })
      });
      if (res.ok) {
        alert("Holiday marked successfully!");
        setNewHoliday({ date: '', description: '' });
        await fetchSlotsAndDays();
      } else {
        const err = await res.json();
        alert("Failed to mark holiday: " + JSON.stringify(err));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleStartEditHoliday = (hd) => {
    setEditingHolidayId(hd.id);
    setEditingHolidayData({
      date: hd.date,
      description: hd.description
    });
  };

  const handleUpdateHoliday = async (holidayId) => {
    try {
      const res = await authFetch(`http://localhost:8000/api/clinical/schedule-days/${holidayId}/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: editingHolidayData.date,
          status: 'holiday',
          description: editingHolidayData.description
        })
      });
      if (res.ok) {
        setEditingHolidayId(null);
        await fetchSlotsAndDays();
      } else {
        const err = await res.json();
        alert("Failed to update holiday: " + JSON.stringify(err));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteHoliday = async (holidayId) => {
    if (!window.confirm("Are you sure you want to remove this holiday?")) return;
    try {
      const res = await authFetch(`http://localhost:8000/api/clinical/schedule-days/${holidayId}/`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setScheduleDays(scheduleDays.filter(d => d.id !== holidayId));
      } else {
        alert("Failed to delete holiday.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ── Emergency Leave Handler ──────────────────────────────────────
  const handleEmergencyLeave = async () => {
    if (!emergencyLeaveData.date) {
      alert('Please select a date.');
      return;
    }
    if (!emergencyLeaveData.reason.trim()) {
      alert('Please provide a reason for the emergency leave.');
      return;
    }
    if (!window.confirm(
      `⚠️ EMERGENCY LEAVE CONFIRMATION\n\nDate: ${emergencyLeaveData.date}\nReason: ${emergencyLeaveData.reason}\n\nThis will:\n• Cancel ALL remaining scheduled appointments for this date\n• Send notifications to all affected pet owners\n• Mark this day as a holiday\n\nAlready-completed visits will NOT be affected.\n\nProceed?`
    )) return;

    setEmergencyLeaveLoading(true);
    setEmergencyLeaveResult(null);
    try {
      const res = await authFetch('http://localhost:8000/api/clinical/schedule-days/emergency-leave/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: emergencyLeaveData.date,
          reason: emergencyLeaveData.reason
        })
      });
      const data = await res.json();
      if (res.ok) {
        setEmergencyLeaveResult(data);
        await fetchSlotsAndDays();
        // Refresh appointments
        const apptsRes = await authFetch('http://localhost:8000/api/clinical/appointments/');
        if (apptsRes.ok) {
          const apptsData = await apptsRes.json();
          setAppointments(apptsData.results || (Array.isArray(apptsData) ? apptsData : []));
        }
      } else {
        alert('Failed: ' + (data.error || JSON.stringify(data)));
      }
    } catch (err) {
      console.error(err);
      alert('Error declaring emergency leave.');
    }
    setEmergencyLeaveLoading(false);
  };


  const fetchAppointments = async () => {
    try {
      const res = await authFetch('http://localhost:8000/api/clinical/appointments/');
      if (res.ok) {
        const data = await res.json();
        const allAppts = data.results || (Array.isArray(data) ? data : []);
        setAppointments(allAppts);
        
        const todayStr = new Date().toDateString();
        const todaysActive = allAppts
          .filter(appt => appt.status === 'Scheduled' && new Date(appt.date).toDateString() === todayStr)
          .sort((a, b) => {
            const diff = new Date(a.date) - new Date(b.date);
            if (diff !== 0) return diff;
            return a.id - b.id; // queue FIFO order within slot
          });
        setQueueData(todaysActive);
      }
    } catch (err) {
      console.error("Fetch Appointments Error", err);
    }
  };

  const fetchFollowUps = async () => {
    try {
      const res = await authFetch('http://localhost:8000/api/clinical/follow-ups/');
      if (res.ok) {
        const data = await res.json();
        setFollowUps(data.results || (Array.isArray(data) ? data : []));
      }
    } catch (err) {
      console.error("Fetch FollowUps Error", err);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        await Promise.all([
          fetchAppointments(),
          fetchFollowUps(),
          fetchSlotsAndDays()
        ]);
        
        // Fetch Consultations
        const consRes = await authFetch('http://localhost:8000/api/clinical/consultations/');
        if (consRes.ok) {
          const cData = await consRes.json();
          setConsultations(cData.results || (Array.isArray(cData) ? cData : []));
        }
      } catch (err) {
        console.error("Vet Dashboard Error", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [authFetch]);

  useEffect(() => {
    if (selectedPatient) {
      setShowHistory(false);
      const fetchHistory = async () => {
        try {
          const id = selectedPatient.pet || selectedPatient.livestock;
          const type = selectedPatient.livestock ? 'livestocks' : 'pets';
          const res = await authFetch(`http://localhost:8000/api/citizens/${type}/${id}/medical_report/`);
          if (res.ok) {
            const data = await res.json();
            setPatientHistory(data);
          }
        } catch (err) {
          console.error("Fetch history error", err);
        }
      };
      fetchHistory();
    } else {
      setPatientHistory(null);
    }
  }, [selectedPatient, authFetch]);

  const handleCallPatient = async (appt) => {
    setCallingApptId(appt.id);
    try {
      const res = await authFetch(`http://localhost:8000/api/clinical/appointments/${appt.id}/call_owner/`, {
        method: 'POST'
      });
      if (res.ok) {
        alert(`Notification sent: Calling ${appt.owner_name} for ${(appt.pet_detail || appt.livestock_detail)?.name}'s appointment.`);
      } else {
        alert("Failed to send call notification.");
      }
    } catch (err) {
      console.error(err);
      alert("Error sending call notification.");
    }
  };

  const handleSkipPatient = (appt) => {
    if (!appt) return;
    const q = new Queue(queueData);
    const dequeued = q.dequeue();
    if (dequeued) {
      setQueueData(q.getElements());
      setSkippedList(prev => [...prev, dequeued]);
      if (callingApptId === appt.id) {
        setCallingApptId(null);
      }
      alert(`${(appt.pet_detail || appt.livestock_detail)?.name} skipped. Calling next in queue.`);
    }
  };

  const handleCallBackPatient = async (appt) => {
    if (!appt) return;
    setSkippedList(prev => prev.filter(a => a.id !== appt.id));
    const q = new Queue(queueData);
    q.enqueueFront(appt);
    setQueueData(q.getElements());
    handleCallPatient(appt);
  };

  const handleCompleteAppointment = async (id, showConfirm = true) => {
    if (showConfirm && !window.confirm("Are you sure the details are correct? Click OK to complete the visit, or Cancel to edit details.")) return;
    
    try {
      const res = await authFetch(`http://localhost:8000/api/clinical/appointments/${id}/complete/`, {
        method: 'POST'
      });
      if (res.ok) {
        setAppointments(appointments.map(a => a.id === id ? { ...a, status: 'Completed' } : a));
        setQueueData(prev => prev.filter(a => a.id !== id));
        setSkippedList(prev => prev.filter(a => a.id !== id));
        setSelectedPatient(null);
      } else {
        alert("Failed to mark visit as complete.");
      }
    } catch (err) {
      console.error(err);
      alert("An error occurred while marking the visit as complete.");
    }
  };

  const handleSubmitConsultation = async () => {
    if (!selectedPatient) return;
    try {
      const isLivestock = !!selectedPatient.livestock_detail;
      const id = isLivestock ? selectedPatient.livestock : selectedPatient.pet;
      const type = isLivestock ? 'livestocks' : 'pets';
      const notesString = `SUBJECTIVE:\n${consultationData.soap.subjective}\n\nOBJECTIVE:\n${consultationData.soap.objective}\n\nASSESSMENT:\n${consultationData.soap.assessment}\n\nPLAN:\n${consultationData.soap.plan}`;

      const res = await authFetch(`http://localhost:8000/api/clinical/${type}/${id}/add_consultation/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appointment_id: selectedPatient.id,
          vital_signs: consultationData.vital_signs,
          notes: notesString,
          zoonotic_disease_flag: consultationData.zoonotic_disease_flag || null,
          health_status: consultationData.health_status,
          media_url: consultationData.media ? "https://images.unsplash.com/photo-1574701292021-99529ccf0e21?auto=format&fit=crop&q=80&w=400" : null
        })
      });
      if (res.ok) {
        alert("Medical record successfully submitted!");
        const id = selectedPatient.pet || selectedPatient.livestock;
        const type = selectedPatient.livestock ? 'livestocks' : 'pets';
        const updatedHistoryRes = await authFetch(`http://localhost:8000/api/citizens/${type}/${id}/medical_report/`);
        if (updatedHistoryRes.ok) {
          setPatientHistory(await updatedHistoryRes.json());
        }
        setConsultationData({ vital_signs: { weight: '', temp: '', heartRate: '' }, soap: { subjective: '', objective: '', assessment: '', plan: '' }, zoonotic_disease_flag: '', health_status: 'Healthy', media: null });
        setSelectedFileName('');
      } else {
        const errText = await res.text();
        alert("Failed to save: " + errText);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const tabBtnStyle = (key) => ({
    padding: '0.55rem 1.25rem',
    background: activeTab === key ? 'rgba(74,222,128,0.15)' : 'transparent',
    border: `1px solid ${activeTab === key ? 'rgba(74,222,128,0.4)' : 'rgba(255,255,255,0.15)'}`,
    color: activeTab === key ? '#4ade80' : 'rgba(255,255,255,0.5)',
    borderRadius: 10, cursor: 'pointer', fontSize: '0.87rem', fontWeight: 600,
    transition: 'all 0.2s',
  });

  const getCalendarDays = () => {
    const days = [];
    let start = new Date(calendarStartDate);
    const day = start.getDay();
    const diff = start.getDate() - day + (day === 0 ? -6 : 1); // Monday start
    start.setDate(diff);

    for (let i = 0; i < 7; i++) {
      let d = new Date(start);
      d.setDate(start.getDate() + i);
      days.push(d);
    }
    return days;
  };
  const calendarDays = getCalendarDays();

  const handleDragEnd = async (result) => {
    if (!result.destination) return;
    const sourceDate = result.source.droppableId;
    const destDate = result.destination.droppableId;
    if (sourceDate === destDate) return;

    const appointmentId = parseInt(result.draggableId);
    
    // Optimistic update
    const updatedAppointments = appointments.map(appt => {
      if (appt.id === appointmentId) {
        return { ...appt, date: destDate };
      }
      return appt;
    });
    setAppointments(updatedAppointments);

    try {
      const form = new FormData();
      form.append('date', destDate);
      await authFetch(`http://127.0.0.1:8000/api/clinical/appointments/${appointmentId}/`, {
        method: 'PATCH',
        body: form
      });
      fetchAppointments();
    } catch (e) {
       console.error("Failed to update appointment date", e);
    }
  };

  return (
    <div style={{ padding: '1.5rem 2rem', maxWidth: 1200, margin: '0 auto' }}>
      {/* Breadcrumbs */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem', color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem', fontWeight: 600 }}>
        <Link to="/" style={{ color: 'rgba(255,255,255,0.4)', textDecoration: 'none' }}>Home</Link>
        <ChevronRight size={14} />
        <span style={{ color: '#fff' }}>Clinical Portal</span>
      </div>
      
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'rgba(74,222,128,0.12)',
            border: '1px solid rgba(74,222,128,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Stethoscope size={22} color="#4ade80" />
          </div>
          <div>
            <h1 style={{ color: '#fff', fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>Clinical Portal</h1>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', margin: '0.2rem 0' }}>
              <span style={{ fontSize: '0.72rem', background: 'rgba(74,222,128,0.12)', border: '1px solid rgba(74,222,128,0.3)', color: '#4ade80', padding: '0.15rem 0.5rem', borderRadius: 20, fontWeight: 700 }}>
                📍 Local Body: {user?.zone || 'Kollam Corporation'}
              </span>
            </div>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.83rem', margin: 0 }}>Dr. {user?.first_name} {user?.last_name} — Attending Veterinarian</p>
          </div>
        </div>
        {/* Global Search */}
        <div style={{ position: 'relative', width: '350px', zIndex: 50 }}>
          <Search size={18} color="rgba(255,255,255,0.4)" style={{ position: 'absolute', left: 12, top: 12 }} />
          <input
            type="text"
            placeholder="Search Pets, Owners, Appointments..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: '100%', padding: '0.65rem 1rem 0.65rem 2.5rem', borderRadius: '12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }}
          />
          {searchQuery && (
            <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#0f172a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', marginTop: '0.5rem', padding: '1rem', zIndex: 100, boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)', maxHeight: '400px', overflowY: 'auto' }}>
              <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', marginBottom: '0.5rem', fontWeight: 700, textTransform: 'uppercase' }}>SEARCH RESULTS FOR "{searchQuery}"</p>
              {appointments
                .filter(a => 
                  a.pet_detail?.name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
                  a.owner_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  a.livestock_detail?.name?.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .slice(0, 5)
                .map(appt => (
                  <div key={appt.id} onClick={() => {
                      setSelectedPatient(appt);
                      setSearchQuery('');
                    }} style={{ padding: '0.75rem', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px', marginBottom: '0.5rem', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', transition: 'all 0.2s' }}
                    onMouseOver={(e) => e.currentTarget.style.background = 'rgba(74,222,128,0.1)'}
                    onMouseOut={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'}
                  >
                    <div>
                      <p style={{ margin: 0, color: '#fff', fontSize: '0.9rem', fontWeight: 600 }}>{appt.pet_detail?.name || appt.livestock_detail?.name} {appt.pet_detail?.species ? `(${appt.pet_detail.species})` : ''}</p>
                      <p style={{ margin: 0, color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem' }}>Owner: {appt.owner_name}</p>
                    </div>
                    <span style={{ fontSize: '0.7rem', color: '#4ade80', background: 'rgba(74,222,128,0.1)', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 700 }}>{appt.status}</span>
                  </div>
              ))}
              {appointments.filter(a => 
                  a.pet_detail?.name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
                  a.owner_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  a.livestock_detail?.name?.toLowerCase().includes(searchQuery.toLowerCase())
                ).length === 0 && (
                <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem', textAlign: 'center', marginTop: '1rem' }}>No matching patients or appointments found.</p>
              )}
            </div>
          )}
        </div>
      </div>

      {!selectedPatient && (
        <>
          <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1.5rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
            <button style={tabBtnStyle('overview')} onClick={() => setActiveTab('overview')}>Appointments</button>
            <button style={tabBtnStyle('slots')} onClick={() => setActiveTab('slots')}>Manage Slots & Schedule</button>
            <button style={tabBtnStyle('calendar')} onClick={() => setActiveTab('calendar')}>Master Calendar</button>
            <button style={tabBtnStyle('analytics')} onClick={() => setActiveTab('analytics')}>Revenue & Analytics</button>
          </div>

          {activeTab === 'overview' && (
            <>
              {/* Enterprise Metrics Row */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ background: 'rgba(74,222,128,0.1)', padding: '0.75rem', borderRadius: '10px' }}>
                    <Calendar size={20} color="#4ade80" />
                  </div>
                  <div>
                    <h4 style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', margin: '0 0 0.25rem 0' }}>Today's Appts</h4>
                    <p style={{ color: '#fff', fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>{queueData.length}</p>
                  </div>
                </div>
                <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ background: 'rgba(56,189,248,0.1)', padding: '0.75rem', borderRadius: '10px' }}>
                    <Activity size={20} color="#38bdf8" />
                  </div>
                  <div>
                    <h4 style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', margin: '0 0 0.25rem 0' }}>Month Consults</h4>
                    <p style={{ color: '#fff', fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>{consultations.length}</p>
                  </div>
                </div>
                <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ background: 'rgba(245,158,11,0.1)', padding: '0.75rem', borderRadius: '10px' }}>
                    <AlertTriangle size={20} color="#f59e0b" />
                  </div>
                  <div>
                    <h4 style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', margin: '0 0 0.25rem 0' }}>Pending Follow-ups</h4>
                    <p style={{ color: '#fff', fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>{followUps.filter(f => f.status === 'Pending').length}</p>
                  </div>
                </div>
                <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ background: 'rgba(168,85,247,0.1)', padding: '0.75rem', borderRadius: '10px' }}>
                    <Syringe size={20} color="#a855f7" />
                  </div>
                  <div>
                    <h4 style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', margin: '0 0 0.25rem 0' }}>Vaccines Due</h4>
                    <p style={{ color: '#fff', fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>0</p>
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <h3 style={{ color: '#fff', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Calendar size={18} color="#4ade80" /> Today's Queue Schedule
                </h3>
                {loading ? (
                  <p>Loading appointments...</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    
                    {/* Current Active Patient */}
                    {queueData.length > 0 ? (
                      (() => {
                        const currentAppt = queueData[0];
                        const isCalling = callingApptId === currentAppt.id;
                        return (
                          <div style={{
                            background: 'rgba(74, 222, 128, 0.05)',
                            border: '2px solid rgba(74, 222, 128, 0.3)',
                            borderRadius: '12px',
                            padding: '1.25rem',
                            boxShadow: '0 8px 32px 0 rgba(74, 222, 128, 0.1)'
                          }}>
                            <span style={{
                              display: 'inline-block',
                              background: '#4ade80',
                              color: '#000',
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              padding: '0.15rem 0.5rem',
                              borderRadius: '4px',
                              textTransform: 'uppercase',
                              marginBottom: '0.75rem'
                            }}>
                              Current Patient
                            </span>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                              <div>
                                <h4 style={{ color: '#fff', margin: 0, fontSize: '1.2rem', fontWeight: 'bold' }}>
                                  {currentAppt.pet_detail?.name || currentAppt.livestock_detail?.name}{currentAppt.pet_detail?.species || currentAppt.livestock_detail?.species ? ` (${currentAppt.pet_detail?.species || currentAppt.livestock_detail?.species})` : ''}
                                </h4>
                                <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem', margin: '4px 0' }}>
                                  Owner: {currentAppt.owner_name}
                                </p>
                                <span style={{ fontSize: '0.8rem', color: '#4ade80', fontWeight: '600' }}>
                                  {getSlotAndQueueInfo(currentAppt, queueData)}
                                </span>
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                  <button
                                    onClick={() => handleCallPatient(currentAppt)}
                                    style={{
                                      padding: '0.4rem 0.8rem',
                                      fontSize: '0.75rem',
                                      fontWeight: 700,
                                      borderRadius: '8px',
                                      background: isCalling ? 'rgba(245, 158, 11, 0.2)' : '#4ade80',
                                      color: isCalling ? '#f59e0b' : '#000',
                                      border: isCalling ? '1px solid rgba(245, 158, 11, 0.4)' : 'none',
                                      cursor: 'pointer',
                                      animation: isCalling ? 'pulse 1.5s infinite' : 'none'
                                    }}
                                  >
                                    {isCalling ? '🔊 Calling...' : '📞 Call Patient'}
                                  </button>
                                  {isCalling && (
                                    <button
                                      onClick={() => setSelectedPatient(currentAppt)}
                                      style={{
                                        padding: '0.4rem 0.8rem',
                                        borderRadius: 8,
                                        background: 'rgba(74,222,128,0.1)',
                                        border: '1px solid rgba(74,222,128,0.3)',
                                        color: '#4ade80',
                                        fontSize: '0.75rem',
                                        fontWeight: 600,
                                        cursor: 'pointer'
                                      }}
                                    >
                                      Examine
                                    </button>
                                  )}
                                </div>
                                {isCalling && (
                                  <button
                                    onClick={() => handleSkipPatient(currentAppt)}
                                    style={{
                                      padding: '0.3rem 0.6rem',
                                      borderRadius: 6,
                                      background: 'rgba(239, 68, 68, 0.1)',
                                      border: '1px solid rgba(239, 68, 68, 0.2)',
                                      color: '#ef4444',
                                      fontSize: '0.7rem',
                                      fontWeight: 600,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    Not Present (Skip)
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      <div style={{ padding: '2rem', textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}>
                        No active patients in the queue.
                      </div>
                    )}

                    {/* Upcoming in Queue */}
                    {queueData.length > 1 && (
                      <div>
                        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                          Upcoming in Line ({queueData.length - 1})
                        </p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          {queueData.slice(1).map((appt, idx) => (
                            <div key={appt.id} className="glass-panel" style={{
                              padding: '0.75rem 1rem',
                              border: '1px solid rgba(255,255,255,0.1)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center'
                            }}>
                              <div>
                                <h5 style={{ color: '#fff', margin: 0, fontSize: '0.9rem' }}>
                                  <span style={{ color: 'rgba(255,255,255,0.4)', marginRight: '0.5rem' }}>#{idx + 1}</span>
                                  {appt.pet_detail?.name || appt.livestock_detail?.name} {appt.pet_detail?.species || appt.livestock_detail?.species ? `(${appt.pet_detail?.species || appt.livestock_detail?.species})` : ''}
                                </h5>
                                <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', margin: 0 }}>
                                  Owner: {appt.owner_name}
                                </p>
                              </div>
                              <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)' }}>
                                {getSlotAndQueueInfo(appt, queueData)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Skipped Patients */}
                    {skippedList.length > 0 && (
                      <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                        <p style={{ color: '#ef4444', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                          Skipped Patients (Not Present)
                        </p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          {skippedList.map(appt => (
                            <div key={`skipped-${appt.id}`} className="glass-panel" style={{
                              padding: '0.75rem 1rem',
                              border: '1px solid rgba(239, 68, 68, 0.15)',
                              background: 'rgba(239, 68, 68, 0.02)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center'
                            }}>
                              <div>
                                <h5 style={{ color: '#fff', margin: 0, fontSize: '0.9rem' }}>
                                  {appt.pet_detail?.name || appt.livestock_detail?.name} {appt.pet_detail?.species || appt.livestock_detail?.species ? `(${appt.pet_detail?.species || appt.livestock_detail?.species})` : ''}
                                </h5>
                                <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', margin: 0 }}>
                                  Owner: {appt.owner_name}
                                </p>
                              </div>
                              <button
                                onClick={() => handleCallBackPatient(appt)}
                                className="btn btn-secondary"
                                style={{
                                  padding: '0.3rem 0.75rem',
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  border: '1px solid rgba(245, 158, 11, 0.4)',
                                  color: '#f59e0b',
                                  background: 'rgba(245, 158, 11, 0.05)',
                                  cursor: 'pointer'
                                }}
                              >
                                🔄 Call Back
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div className="glass-panel" style={{ padding: '1.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                    <h3 style={{ color: '#fff', margin: 0 }}>⚡ Recent Completed</h3>
                    <button 
                      onClick={() => setShowDownloadModal(true)}
                      style={{ padding: '0.4rem 0.8rem', borderRadius: 8, background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.3)', color: '#22d3ee', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                    >Download Reports</button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {appointments.filter(a => a.status === 'Completed').slice(0, 5).map(appt => (
                      <div key={appt.id} style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flex: 1 }}>
                        <span style={{ color: '#fff' }}>{appt.pet_detail?.name || appt.livestock_detail?.name}{appt.pet_detail?.species || appt.livestock_detail?.species ? ` (${appt.pet_detail?.species || appt.livestock_detail?.species})` : ''}</span>
                        <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.85rem' }}>• {new Date(appt.date).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="glass-panel" style={{ padding: '1.5rem' }}>
                  <h3 style={{ color: '#fff', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <ClipboardList size={18} color="#f59e0b" /> Follow-Up Scheduler List
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '250px', overflowY: 'auto' }}>
                    {followUps.filter(f => f.status === 'Pending').length > 0 ? (
                      followUps.filter(f => f.status === 'Pending').map(fol => (
                        <div key={fol.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', padding: '0.75rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                          <div>
                            <p style={{ margin: 0, color: '#fff', fontSize: '0.85rem', fontWeight: 600 }}>{fol.patient_name || 'Patient check-up'}</p>
                            <p style={{ margin: 0, color: 'rgba(255,255,255,0.5)', fontSize: '0.72rem' }}>Scheduled: {new Date(fol.scheduled_date).toLocaleDateString()}</p>
                            {fol.notes && <p style={{ margin: '4px 0 0 0', color: 'rgba(255,255,255,0.4)', fontSize: '0.72rem', fontStyle: 'italic' }}>Notes: {fol.notes}</p>}
                          </div>
                          <button
                            onClick={async () => {
                              try {
                                const res = await authFetch(`http://localhost:8000/api/clinical/follow-ups/${fol.id}/`, {
                                  method: 'PATCH',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ status: 'Completed' })
                                });
                                if (res.ok) {
                                  setFollowUps(prev => prev.map(f => f.id === fol.id ? { ...f, status: 'Completed' } : f));
                                } else {
                                  alert("Failed to complete follow-up");
                                }
                              } catch (e) {
                                console.error(e);
                              }
                            }}
                            style={{ padding: '0.3rem 0.6rem', background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.3)', color: '#4ade80', fontSize: '0.7rem', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}
                          >
                            Mark Done
                          </button>
                        </div>
                      ))
                    ) : (
                      <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem', textAlign: 'center', margin: '1rem 0' }}>No pending follow-ups.</p>
                    )}
                  </div>
                </div>

                <div className="glass-panel" style={{ padding: '1.5rem' }}>
                  <h3 style={{ color: '#fff', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <TrendingUp size={18} color="#f43f5e" /> Disease Trend Overview
                  </h3>
                  <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                      <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem' }}>Parvovirus (Dogs)</span>
                      <span style={{ color: '#f43f5e', fontSize: '0.85rem', fontWeight: 600 }}>High Risk</span>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.1)', height: '6px', borderRadius: '3px', overflow: 'hidden' }}>
                      <div style={{ width: '75%', background: '#f43f5e', height: '100%' }}></div>
                    </div>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.5rem', marginBottom: '1rem' }}>
                      <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem' }}>FMD (Cattle)</span>
                      <span style={{ color: '#f59e0b', fontSize: '0.85rem', fontWeight: 600 }}>Moderate Risk</span>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.1)', height: '6px', borderRadius: '3px', overflow: 'hidden' }}>
                      <div style={{ width: '45%', background: '#f59e0b', height: '100%' }}></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            </>
          )}

          {activeTab === 'slots' && (() => {
            const getGroupedHolidays = () => {
              const groups = {};
              scheduleDays.forEach(sd => {
                if (!sd.date) return;
                const dateObj = new Date(sd.date + 'T00:00:00');
                const monthYear = dateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                if (!groups[monthYear]) {
                  groups[monthYear] = [];
                }
                groups[monthYear].push({
                  ...sd,
                  dateObj
                });
              });
              const sortedMonths = Object.keys(groups).sort((a, b) => new Date(a) - new Date(b));
              sortedMonths.forEach(m => {
                groups[m].sort((a, b) => a.dateObj - b.dateObj);
              });
              return { groups, sortedMonths };
            };
            const { groups: groupedHolidays, sortedMonths } = getGroupedHolidays();

            return (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                {/* Left Column - Slots */}
                <div className="glass-panel" style={{ padding: '1.5rem' }}>
                  <h3 style={{ color: '#fff', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Calendar size={18} color="#4ade80" /> Fixed Consultation Slots
                  </h3>
                  <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem', marginBottom: '1.5rem' }}>
                    You have 3 daily fixed consultation slots. Citizens can book appointments up to the set capacity. These slots automatically apply to future days and are suspended on marked holidays.
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {slots.slice(0, 3).map((s, idx) => {
                      const isEditing = editingSlotId === s.id;
                      return (
                        <div key={s.id} style={{ padding: '1.25rem', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <span style={{ color: '#4ade80', fontWeight: 'bold', fontSize: '0.9rem' }}>Slot {idx + 1}</span>
                            {!isEditing && (
                              <button
                                onClick={() => handleStartEditSlot(s)}
                                style={{ padding: '0.35rem 0.75rem', borderRadius: 6, background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.3)', color: '#22d3ee', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                              >
                                Edit Slot
                              </button>
                            )}
                          </div>

                          {isEditing ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                              <div style={{ display: 'flex', gap: '0.75rem' }}>
                                <div style={{ flex: 1 }}>
                                  <label style={{ display: 'block', color: 'rgba(255,255,255,0.5)', fontSize: '0.7rem', marginBottom: '0.2rem' }}>Start Time</label>
                                  <input
                                    type="time"
                                    value={editingSlotData.start_time}
                                    onChange={e => setEditingSlotData({ ...editingSlotData, start_time: e.target.value })}
                                    style={{ width: '100%', padding: '0.5rem', borderRadius: 6, background: '#0f172a', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.8rem' }}
                                  />
                                </div>
                                <div style={{ flex: 1 }}>
                                  <label style={{ display: 'block', color: 'rgba(255,255,255,0.5)', fontSize: '0.7rem', marginBottom: '0.2rem' }}>End Time</label>
                                  <input
                                    type="time"
                                    value={editingSlotData.end_time}
                                    onChange={e => setEditingSlotData({ ...editingSlotData, end_time: e.target.value })}
                                    style={{ width: '100%', padding: '0.5rem', borderRadius: 6, background: '#0f172a', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.8rem' }}
                                  />
                                </div>
                              </div>
                              <div>
                                <label style={{ display: 'block', color: 'rgba(255,255,255,0.5)', fontSize: '0.7rem', marginBottom: '0.2rem' }}>Max Patients Count</label>
                                <input
                                  type="number"
                                  min="1"
                                  value={editingSlotData.max_appointments}
                                  onChange={e => setEditingSlotData({ ...editingSlotData, max_appointments: parseInt(e.target.value) || 10 })}
                                  style={{ width: '100%', padding: '0.5rem', borderRadius: 6, background: '#0f172a', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.8rem' }}
                                />
                              </div>
                              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                                <button
                                  onClick={() => handleSaveSlot(s.id)}
                                  style={{ flex: 1, padding: '0.5rem', borderRadius: 6, background: '#4ade80', color: '#000', fontWeight: 'bold', border: 'none', cursor: 'pointer', fontSize: '0.8rem' }}
                                >
                                  Save
                                </button>
                                <button
                                  onClick={() => setEditingSlotId(null)}
                                  style={{ flex: 1, padding: '0.5rem', borderRadius: 6, background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', cursor: 'pointer', fontSize: '0.8rem' }}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div>
                                <p style={{ color: '#fff', margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
                                  {s.start_time.substring(0, 5)} - {s.end_time.substring(0, 5)}
                                </p>
                                <p style={{ color: 'rgba(255,255,255,0.5)', margin: '0.2rem 0 0 0', fontSize: '0.8rem' }}>
                                  Patients Capacity: <strong style={{ color: '#22d3ee' }}>{s.max_appointments}</strong>
                                </p>
                              </div>
                              <div style={{ padding: '0.5rem 0.85rem', borderRadius: 8, background: s.is_active ? 'rgba(74,222,128,0.1)' : 'rgba(255,255,255,0.05)', border: s.is_active ? '1px solid rgba(74,222,128,0.2)' : '1px solid rgba(255,255,255,0.1)' }}>
                                <span style={{ fontSize: '0.75rem', color: s.is_active ? '#4ade80' : 'rgba(255,255,255,0.4)', fontWeight: 600 }}>
                                  {s.is_active ? 'ACTIVE' : 'INACTIVE'}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right Column - Manage Holidays */}
                <div className="glass-panel" style={{ padding: '1.5rem' }}>
                  <h3 style={{ color: '#fff', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Calendar size={18} color="#ef4444" /> Mark Holidays / Leaves
                  </h3>
                  <form onSubmit={handleCreateHoliday} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
                    <div>
                      <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', marginBottom: '0.3rem' }}>Select Date</label>
                      <input 
                        type="date" 
                        required 
                        value={newHoliday.date} 
                        onChange={e => setNewHoliday({ ...newHoliday, date: e.target.value })}
                        style={{ width: '100%', padding: '0.6rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', outline: 'none' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', marginBottom: '0.3rem' }}>Holiday Details / Reason</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Annual Leave, Conference, Sick Day..."
                        value={newHoliday.description} 
                        onChange={e => setNewHoliday({ ...newHoliday, description: e.target.value })}
                        style={{ width: '100%', padding: '0.6rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', outline: 'none' }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                      <button 
                        type="submit" 
                        style={{ flex: 1, padding: '0.75rem', borderRadius: 8, background: '#ef4444', color: '#fff', fontWeight: 'bold', border: 'none', cursor: 'pointer' }}
                      >
                        Mark Holiday
                      </button>
                      <button 
                        type="button"
                        onClick={() => { setShowEmergencyLeaveModal(true); setEmergencyLeaveResult(null); setEmergencyLeaveData({ date: new Date().toISOString().split('T')[0], reason: '' }); }}
                        style={{
                          flex: 1, padding: '0.75rem', borderRadius: 8,
                          background: 'linear-gradient(135deg, #dc2626, #991b1b)',
                          color: '#fff', fontWeight: 'bold', border: 'none', cursor: 'pointer',
                          boxShadow: '0 4px 15px rgba(220, 38, 38, 0.3)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
                          fontSize: '0.85rem'
                        }}
                      >
                        🚨 Emergency Leave
                      </button>
                    </div>
                  </form>

                  <h3 style={{ color: '#fff', marginBottom: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1.5rem' }}>Holidays Schedule</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxHeight: '400px', overflowY: 'auto' }}>
                    {sortedMonths.length === 0 ? (
                      <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.85rem' }}>No holidays marked.</p>
                    ) : (
                      sortedMonths.map(monthYear => (
                        <div key={monthYear}>
                          <h4 style={{ color: '#22d3ee', fontSize: '0.9rem', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            {monthYear}
                          </h4>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            {groupedHolidays[monthYear].map(hd => {
                              const isEditing = editingHolidayId === hd.id;
                              const dayNum = hd.dateObj.getDate();
                              const dayOfWeek = hd.dateObj.toLocaleDateString('en-US', { weekday: 'short' });

                              return (
                                <div key={hd.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '0.75rem', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 8 }}>
                                  {isEditing ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                      <input
                                        type="date"
                                        value={editingHolidayData.date}
                                        onChange={e => setEditingHolidayData({ ...editingHolidayData, date: e.target.value })}
                                        style={{ width: '100%', padding: '0.4rem', borderRadius: 6, background: '#0f172a', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.8rem' }}
                                      />
                                      <input
                                        type="text"
                                        value={editingHolidayData.description}
                                        onChange={e => setEditingHolidayData({ ...editingHolidayData, description: e.target.value })}
                                        style={{ width: '100%', padding: '0.4rem', borderRadius: 6, background: '#0f172a', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.8rem' }}
                                      />
                                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                                        <button
                                          onClick={() => handleUpdateHoliday(hd.id)}
                                          style={{ flex: 1, padding: '0.4rem', borderRadius: 6, background: '#4ade80', color: '#000', fontWeight: 'bold', border: 'none', cursor: 'pointer', fontSize: '0.75rem' }}
                                        >
                                          Save
                                        </button>
                                        <button
                                          onClick={() => setEditingHolidayId(null)}
                                          style={{ flex: 1, padding: '0.4rem', borderRadius: 6, background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', cursor: 'pointer', fontSize: '0.75rem' }}
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                        <span style={{ 
                                          color: '#ef4444', 
                                          fontWeight: '800', 
                                          fontSize: '1.1rem',
                                          background: 'rgba(239, 68, 68, 0.1)',
                                          padding: '0.25rem 0.5rem',
                                          borderRadius: '6px',
                                          minWidth: '2.5rem',
                                          textAlign: 'center'
                                        }}>
                                          {dayNum} <span style={{ fontSize: '0.75rem', fontWeight: 'normal' }}>({dayOfWeek})</span>
                                        </span>
                                        <div>
                                          <p style={{ color: '#fff', margin: 0, fontSize: '0.85rem', fontWeight: 600 }}>
                                            {hd.description || 'Holiday / Leave'}
                                          </p>
                                          <p style={{ color: 'rgba(255,255,255,0.5)', margin: 0, fontSize: '0.75rem' }}>
                                            {hd.date}
                                          </p>
                                        </div>
                                      </div>
                                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                                        <button 
                                          onClick={() => handleStartEditHoliday(hd)}
                                          style={{ background: 'rgba(34, 211, 238, 0.1)', border: 'none', color: '#22d3ee', padding: '0.4rem 0.6rem', borderRadius: 6, cursor: 'pointer', fontSize: '0.75rem' }}
                                        >
                                          Edit
                                        </button>
                                        <button 
                                          onClick={() => handleDeleteHoliday(hd.id)}
                                          style={{ background: 'rgba(239, 68, 68, 0.1)', border: 'none', color: '#ef4444', padding: '0.4rem 0.6rem', borderRadius: 6, cursor: 'pointer', fontSize: '0.75rem' }}
                                        >
                                          Remove
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {activeTab === 'calendar' && (
            <DragDropContext onDragEnd={handleDragEnd}>
              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                  <h3 style={{ color: '#fff', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Calendar size={20} color="#4ade80" /> Master Calendar 
                  </h3>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button 
                      onClick={() => {
                        const newDate = new Date(calendarStartDate);
                        newDate.setDate(newDate.getDate() - 7);
                        setCalendarStartDate(newDate);
                      }}
                      style={{ padding: '0.5rem 1rem', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem' }}
                    >Previous Week</button>
                    <button 
                      onClick={() => setCalendarStartDate(new Date())}
                      style={{ padding: '0.5rem 1rem', background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.3)', color: '#4ade80', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
                    >Today</button>
                    <button 
                      onClick={() => {
                        const newDate = new Date(calendarStartDate);
                        newDate.setDate(newDate.getDate() + 7);
                        setCalendarStartDate(newDate);
                      }}
                      style={{ padding: '0.5rem 1rem', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem' }}
                    >Next Week</button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '1rem', overflowX: 'auto', paddingBottom: '1rem' }}>
                  {calendarDays.map((day, idx) => {
                    const year = day.getFullYear();
                    const month = String(day.getMonth() + 1).padStart(2, '0');
                    const dateVal = String(day.getDate()).padStart(2, '0');
                    const dateStr = `${year}-${month}-${dateVal}`;
                    const dayAppointments = appointments.filter(a => a.date && a.date.substring(0, 10) === dateStr);
                    const isToday = new Date().toDateString() === day.toDateString();

                    return (
                      <div key={dateStr} style={{ background: 'rgba(255,255,255,0.02)', border: isToday ? '1px solid rgba(74,222,128,0.5)' : '1px solid rgba(255,255,255,0.05)', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', minHeight: '400px', minWidth: '150px' }}>
                        <div style={{ textAlign: 'center', marginBottom: '1rem', paddingBottom: '0.5rem', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                          <p style={{ margin: 0, color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>{day.toLocaleDateString('en-US', { weekday: 'short' })}</p>
                          <p style={{ margin: 0, color: isToday ? '#4ade80' : '#fff', fontSize: '1.25rem', fontWeight: 700 }}>{day.getDate()}</p>
                        </div>
                        
                        <Droppable droppableId={dateStr}>
                          {(provided, snapshot) => (
                            <div 
                              ref={provided.innerRef} 
                              {...provided.droppableProps}
                              style={{ flex: 1, background: snapshot.isDraggingOver ? 'rgba(255,255,255,0.05)' : 'transparent', borderRadius: '8px', transition: 'background 0.2s', minHeight: '50px' }}
                            >
                              {dayAppointments.map((appt, apptIdx) => (
                                <Draggable key={appt.id.toString()} draggableId={appt.id.toString()} index={apptIdx}>
                                  {(provided, snapshot) => (
                                    <div
                                      ref={provided.innerRef}
                                      {...provided.draggableProps}
                                      {...provided.dragHandleProps}
                                      style={{
                                        ...provided.draggableProps.style,
                                        padding: '0.75rem',
                                        background: 'rgba(30, 41, 59, 0.9)',
                                        border: '1px solid rgba(255,255,255,0.1)',
                                        borderRadius: '8px',
                                        marginBottom: '0.5rem',
                                        boxShadow: snapshot.isDragging ? '0 5px 15px rgba(0,0,0,0.5)' : 'none',
                                        opacity: snapshot.isDragging ? 0.9 : 1,
                                        cursor: 'grab'
                                      }}
                                    >
                                      <p style={{ margin: 0, color: '#fff', fontSize: '0.8rem', fontWeight: 600 }}>{appt.pet_detail?.name || appt.livestock_detail?.name}</p>
                                      <p style={{ margin: 0, color: 'rgba(255,255,255,0.5)', fontSize: '0.7rem' }}>{appt.time.substring(0,5)} • <span style={{color: appt.status === 'Completed' ? '#4ade80' : '#38bdf8'}}>{appt.status}</span></p>
                                    </div>
                                  )}
                                </Draggable>
                              ))}
                              {provided.placeholder}
                            </div>
                          )}
                        </Droppable>
                      </div>
                    );
                  })}
                </div>
              </div>
            </DragDropContext>
          )}

          {activeTab === 'analytics' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <h3 style={{ color: '#fff', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <DollarSign size={18} color="#4ade80" /> Practice Revenue & Billing
                </h3>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '12px' }}>
                  <div>
                    <p style={{ margin: 0, color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>Total Earned (MTD)</p>
                    <p style={{ margin: 0, color: '#4ade80', fontSize: '1.5rem', fontWeight: 700 }}>₹ 1,24,500</p>
                  </div>
                  <div>
                    <p style={{ margin: 0, color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>Expected Pending</p>
                    <p style={{ margin: 0, color: '#f59e0b', fontSize: '1.5rem', fontWeight: 700 }}>₹ 18,200</p>
                  </div>
                </div>
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1rem' }}>
                  <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem' }}>Billing cycle generates at end of month. Top revenue driver: General Consultations (65%).</p>
                  <button className="btn btn-secondary" style={{ width: '100%', marginTop: '1rem' }}>Download Financial Report</button>
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <h3 style={{ color: '#fff', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Activity size={18} color="#38bdf8" /> Clinical Load & Performance
                </h3>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <span style={{ color: '#fff', fontSize: '0.85rem' }}>Average Consult Time</span>
                    <span style={{ color: '#38bdf8', fontWeight: 600 }}>14m 20s</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <span style={{ color: '#fff', fontSize: '0.85rem' }}>Patient Retention Rate</span>
                    <span style={{ color: '#38bdf8', fontWeight: 600 }}>88%</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <span style={{ color: '#fff', fontSize: '0.85rem' }}>No-show Rate</span>
                    <span style={{ color: '#f59e0b', fontWeight: 600 }}>12%</span>
                  </div>
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1rem', marginTop: '1rem' }}>
                    <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem', margin: 0 }}>Clinical load is currently optimal. Peak hours are typically 10:00 AM - 12:30 PM.</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {selectedPatient && (
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
             <h2 style={{ color: '#fff', margin: 0 }}>Clinical Examination: {(selectedPatient.pet_detail || selectedPatient.livestock_detail)?.name}{(selectedPatient.pet_detail || selectedPatient.livestock_detail)?.species ? ` (${(selectedPatient.pet_detail || selectedPatient.livestock_detail).species})` : ''}</h2>
             <button onClick={() => setSelectedPatient(null)} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer' }}>
                <X size={24} />
             </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
            <div>
               <h3 style={{ color: '#4ade80', fontSize: '1rem', marginBottom: '1rem' }}>Clinical Record Editor</h3>
               <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', marginBottom: '0.5rem' }}>Weight (kg)</label>
                    <input 
                      type="number" 
                      value={consultationData.vital_signs.weight}
                      onChange={(e) => setConsultationData({...consultationData, vital_signs: {...consultationData.vital_signs, weight: e.target.value}})}
                      style={{ width: '100%', padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }} 
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', marginBottom: '0.5rem' }}>Temp (°C)</label>
                    <input 
                      type="number" 
                      value={consultationData.vital_signs.temp}
                      onChange={(e) => setConsultationData({...consultationData, vital_signs: {...consultationData.vital_signs, temp: e.target.value}})}
                      style={{ width: '100%', padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }} 
                    />
                  </div>
               </div>
               <h4 style={{ color: '#22d3ee', fontSize: '0.9rem', marginBottom: '1rem', marginTop: '1.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>SOAP Notes</h4>
               <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
                  <div>
                    <label style={{ display: 'block', color: 'rgba(255,255,255,0.7)', fontSize: '0.75rem', marginBottom: '0.4rem', fontWeight: 600 }}>S: Subjective (History & Observations)</label>
                    <textarea rows="2" value={consultationData.soap.subjective} onChange={(e) => setConsultationData({...consultationData, soap: {...consultationData.soap, subjective: e.target.value}})} style={{ width: '100%', padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', color: 'rgba(255,255,255,0.7)', fontSize: '0.75rem', marginBottom: '0.4rem', fontWeight: 600 }}>O: Objective (Physical Exam & Vitals)</label>
                    <textarea rows="2" value={consultationData.soap.objective} onChange={(e) => setConsultationData({...consultationData, soap: {...consultationData.soap, objective: e.target.value}})} style={{ width: '100%', padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', color: 'rgba(255,255,255,0.7)', fontSize: '0.75rem', marginBottom: '0.4rem', fontWeight: 600 }}>A: Assessment (Diagnosis & Differentials)</label>
                    <textarea rows="2" value={consultationData.soap.assessment} onChange={(e) => setConsultationData({...consultationData, soap: {...consultationData.soap, assessment: e.target.value}})} style={{ width: '100%', padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', color: 'rgba(255,255,255,0.7)', fontSize: '0.75rem', marginBottom: '0.4rem', fontWeight: 600 }}>P: Plan (Treatment & Follow-up)</label>
                    <textarea rows="2" value={consultationData.soap.plan} onChange={(e) => setConsultationData({...consultationData, soap: {...consultationData.soap, plan: e.target.value}})} style={{ width: '100%', padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }} />
                  </div>
               </div>

               <h4 style={{ color: '#22d3ee', fontSize: '0.9rem', marginBottom: '1rem', marginTop: '1.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Prescription & Treatment</h4>
               <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1.25rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)', marginBottom: '1.5rem' }}>
                  <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem', marginBottom: '0.5rem', fontWeight: 600 }}>Load from Template</label>
                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                    <select style={{ flex: 1, padding: '0.65rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', outline: 'none' }}>
                      <option value="">Select a template...</option>
                      <option value="deworming">Standard Deworming</option>
                      <option value="parvo">Parvovirus Protocol</option>
                      <option value="post_op">Post-Op Antibiotics</option>
                    </select>
                    <button type="button" className="btn btn-secondary" style={{ padding: '0.65rem 1rem', borderRadius: 8 }}>Load</button>
                  </div>
                  <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem', marginBottom: '0.5rem', fontWeight: 600 }}>Medications</label>
                  <textarea rows="3" placeholder="e.g. Amoxicillin 250mg BID x 7 days" style={{ width: '100%', padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }}></textarea>
               </div>

               <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ display: 'block', color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', marginBottom: '0.5rem' }}>Diagnosed Health Status *</label>
                  <select 
                     value={consultationData.health_status}
                     onChange={(e) => setConsultationData({...consultationData, health_status: e.target.value})}
                     style={{ width: '100%', padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', outline: 'none' }}
                  >
                     <option value="Healthy">Healthy</option>
                     <option value="Sick">Sick</option>
                     <option value="Injured">Injured</option>
                     <option value="Critical">Critical</option>
                     <option value="Under Treatment">Under Treatment</option>
                  </select>
               </div>

               <label style={{ display: 'block', color: '#ef4444', fontSize: '0.75rem', marginBottom: '0.5rem', fontWeight: 600 }}>⚠️ Report Communicable Disease (Civic Alert)</label>
               <select 
                  value={consultationData.zoonotic_disease_flag}
                  onChange={(e) => setConsultationData({...consultationData, zoonotic_disease_flag: e.target.value})}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: 8, background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#fff', marginBottom: '1.5rem', outline: 'none' }}
               >
                  <option value="">None (Routine Case)</option>
                  <option value="Rabies">Rabies</option>
                  <option value="Canine Parvovirus">Canine Parvovirus</option>
                  <option value="Avian Flu">Avian Flu (H5N1)</option>
                  <option value="Feline Leukemia">Feline Leukemia</option>
               </select>

               {/* Follow-Up Scheduler section */}
               <div style={{ 
                  background: 'rgba(245,158,11,0.05)', 
                  padding: '1.25rem', 
                  borderRadius: '12px', 
                  border: '1px solid rgba(245,158,11,0.15)', 
                  marginBottom: '1.5rem' 
               }}>
                 <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#f59e0b', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer', marginBottom: '0.75rem' }}>
                   <input 
                     type="checkbox"
                     checked={consultationData.follow_up_enabled || false}
                     onChange={(e) => setConsultationData({...consultationData, follow_up_enabled: e.target.checked})}
                     style={{ width: 16, height: 16, accentColor: '#f59e0b' }}
                   />
                   Schedule a Follow-Up Visit
                 </label>
                 {consultationData.follow_up_enabled && (
                   <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                     <div>
                       <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem', marginBottom: '0.3rem' }}>Follow-Up Date *</label>
                       <input 
                         type="date"
                         required
                         value={consultationData.follow_up_date || ''}
                         onChange={(e) => setConsultationData({...consultationData, follow_up_date: e.target.value})}
                         style={{ width: '100%', padding: '0.65rem', borderRadius: 8, background: '#0f172a', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.85rem', outline: 'none' }}
                       />
                     </div>
                     <div>
                       <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem', marginBottom: '0.3rem' }}>Follow-Up Notes / Instructions</label>
                       <textarea
                         rows="2"
                         placeholder="e.g. Suture removal, check healing progress, second booster dose"
                         value={consultationData.follow_up_notes || ''}
                         onChange={(e) => setConsultationData({...consultationData, follow_up_notes: e.target.value})}
                         style={{ width: '100%', padding: '0.65rem', borderRadius: 8, background: '#0f172a', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.85rem', outline: 'none' }}
                       />
                     </div>
                   </div>
                 )}
               </div>

               <h3 style={{ color: '#22d3ee', fontSize: '1rem', marginBottom: '1rem' }}>Diagnostic Media (X-Rays / Reports)</h3>
               <div style={{ 
                  border: '2px dashed rgba(255,255,255,0.15)', 
                  borderRadius: 12, 
                  padding: '2rem', 
                  textAlign: 'center',
                  background: 'rgba(255,255,255,0.02)',
                  marginBottom: '2rem'
               }}>
                  <Upload size={32} color="#22d3ee" style={{ margin: '0 auto 1rem' }} />
                  <p style={{ color: '#fff', margin: 0, fontWeight: 600 }}>Click to upload media</p>
                  <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem' }}>Supports JPG, PNG, DICOM (Max 50MB)</p>
                  <input type="file" style={{ display: 'none' }} id="file-upload" onChange={(e) => {
                      if(e.target.files && e.target.files[0]) {
                          const file = e.target.files[0];
                          setSelectedFileName(file.name);
                          
                          const reader = new FileReader();
                          reader.onloadend = () => {
                              setConsultationData({...consultationData, media: reader.result});
                          };
                          reader.readAsDataURL(file);
                      }
                  }} />
                  {selectedFileName ? (
                      <div style={{ marginTop: '1rem', padding: '0.5rem', background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.3)', borderRadius: 8, color: '#22d3ee', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                          <CheckCircle size={16} /> {selectedFileName}
                      </div>
                  ) : (
                      <button onClick={() => document.getElementById('file-upload').click()} className="btn btn-secondary" style={{ marginTop: '1rem', fontSize: '0.8rem' }}>Browse Files</button>
                  )}
               </div>

               <div style={{ display: 'flex', gap: '1rem' }}>
                 <button 
                  onClick={async () => {
                      if (!selectedPatient) return;
                      try {
                        const combinedNotes = `SUBJECTIVE:\n${consultationData.soap?.subjective || ''}\n\nOBJECTIVE:\n${consultationData.soap?.objective || ''}\n\nASSESSMENT:\n${consultationData.soap?.assessment || ''}\n\nPLAN:\n${consultationData.soap?.plan || ''}`;
                        const res = await authFetch('http://localhost:8000/api/clinical/consultations/', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            appointment_id: selectedPatient.id,
                            pet: selectedPatient.pet || null,
                            livestock: selectedPatient.livestock || null,
                            vital_signs: consultationData.vital_signs,
                            consultation_notes: combinedNotes,
                            zoonotic_disease_flag: consultationData.zoonotic_disease_flag || null,
                            health_status: consultationData.health_status,
                            media_url: consultationData.media, // Base64 string
                            follow_up_date: consultationData.follow_up_enabled ? (consultationData.follow_up_date || null) : null,
                            follow_up_notes: consultationData.follow_up_enabled ? (consultationData.follow_up_notes || '') : ''
                          })
                        });
                        if (res.ok) {
                          alert("Medical record successfully submitted!");
                          
                          // Mark the appointment complete without showing a second prompt
                          await handleCompleteAppointment(selectedPatient.id, false);
                          
                          // Refresh follow-ups list
                          await fetchFollowUps();
                          
                          setConsultationData({
                            vital_signs: { weight: '', temp: '', heartRate: '' },
                            soap: { subjective: '', objective: '', assessment: '', plan: '' },
                            zoonotic_disease_flag: '',
                            health_status: 'Healthy',
                            media: null,
                            follow_up_enabled: false,
                            follow_up_date: '',
                            follow_up_notes: ''
                          });
                          setSelectedFileName('');
                        } else {
                          const errText = await res.text();
                          alert("Failed to save: " + errText);
                        }
                      } catch (err) {
                        console.error(err);
                      }
                  }}
                  style={{ padding: '0.75rem 1.5rem', borderRadius: 8, background: '#4ade80', color: '#000', fontWeight: 700, border: 'none', cursor: 'pointer' }}
                 >Sign & Submit Record</button>
                 <button 
                  onClick={() => {
                      alert("Generating Clinical Report PDF... Document saved locally.");
                  }}
                  style={{ padding: '0.75rem 1.5rem', borderRadius: 8, background: 'rgba(34,211,238,0.1)', color: '#22d3ee', border: '1px solid rgba(34,211,238,0.3)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}
                 ><FileText size={16} /> Export PDF</button>
                 <button 
                  onClick={() => handleCompleteAppointment(selectedPatient.id)}
                  style={{ padding: '0.75rem 1.5rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer' }}
                 >Mark Visit as Complete</button>
               </div>
            </div>

            <div>
               <h3 style={{ color: '#22d3ee', fontSize: '1rem', marginBottom: '1rem' }}>Pet / Livestock Profile</h3>
               <div className="glass-panel" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1rem' }}>
                  <img src={(selectedPatient.pet_detail || selectedPatient.livestock_detail)?.media_url || "https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=150&h=150&fit=crop"} alt="Pet" style={{ width: 60, height: 60, borderRadius: 12, objectFit: 'cover' }} />
                  <div>
                    <h4 style={{ color: '#fff', margin: 0 }}>{(selectedPatient.pet_detail || selectedPatient.livestock_detail)?.name}</h4>
                  </div>
                </div>

                {patientHistory?.pet && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '1rem', fontSize: '0.85rem' }}>
                    <div><span style={{ color: 'rgba(255,255,255,0.4)' }}>Species:</span> <span style={{ color: '#fff' }}>{patientHistory.pet.species}</span></div>
                    {patientHistory.pet.breed && <div><span style={{ color: 'rgba(255,255,255,0.4)' }}>Breed:</span> <span style={{ color: '#fff' }}>{patientHistory.pet.breed}</span></div>}
                    {patientHistory.pet.livestock_type && <div><span style={{ color: 'rgba(255,255,255,0.4)' }}>Type:</span> <span style={{ color: '#fff' }}>{patientHistory.pet.livestock_type}</span></div>}
                    {patientHistory.pet.farm_location && <div><span style={{ color: 'rgba(255,255,255,0.4)' }}>Farm Location:</span> <span style={{ color: '#fff' }}>{patientHistory.pet.farm_location}</span></div>}
                    <div><span style={{ color: 'rgba(255,255,255,0.4)' }}>Gender:</span> <span style={{ color: '#fff' }}>{patientHistory.pet.gender || 'N/A'}</span></div>
                    <div><span style={{ color: 'rgba(255,255,255,0.4)' }}>DOB:</span> <span style={{ color: '#fff' }}>{patientHistory.pet.dob ? new Date(patientHistory.pet.dob).toLocaleDateString() : 'Unknown'}</span></div>
                  </div>
                )}

                  <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                     <p style={{ color: '#22d3ee', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 0.5rem 0', fontWeight: 600 }}>Owner's Stated Reason for Visit</p>
                     <p style={{ color: '#fff', fontSize: '0.85rem', lineHeight: 1.5, margin: 0 }}>
                        {selectedPatient.reason || 'No specific concerns mentioned.'}
                     </p>
                  </div>
               </div>

               <button 
                onClick={() => setShowHistory(!showHistory)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: '#22d3ee', textDecoration: 'none', fontSize: '0.9rem', marginBottom: '1.5rem', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
               >
                 <ImageIcon size={18} /> View Full Diagnostic History <ChevronRight size={16} style={{ transform: showHistory ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }} />
               </button>
               
               {showHistory && patientHistory ? (
                 <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                    {/* Vet Consultations */}
                    <div>
                        <h4 style={{ color: '#4ade80', fontSize: '0.95rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Activity size={18} /> Clinical Encounters (Veterinarian)
                        </h4>
                        {patientHistory.medical_history && patientHistory.medical_history.length > 0 ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                {patientHistory.medical_history.map(log => (
                                    <div 
                                      key={`med-${log.id}`} 
                                      className="glass-panel" 
                                      style={{ padding: '1.25rem', borderLeft: '4px solid #4ade80', cursor: 'pointer' }}
                                      onClick={() => setSelectedConsultation(log)}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                            <span style={{ color: '#fff', fontWeight: 600, fontSize: '0.9rem' }}>Dr. {log.vet_name || 'Veterinarian'}</span>
                                            <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}>{new Date(log.date).toLocaleDateString()}</span>
                                        </div>
                                        {log.vital_signs && (
                                            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', margin: '0 0 0.75rem 0' }}>
                                                Vitals: {log.vital_signs.weight ? `${log.vital_signs.weight}kg` : ''} {log.vital_signs.temp ? `| ${log.vital_signs.temp}°C` : ''}
                                            </p>
                                        )}
                                        <p style={{ color: '#fff', fontSize: '0.85rem', margin: 0, lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                            {log.consultation_notes || 'No notes provided.'}
                                        </p>
                                        <p style={{ color: '#4ade80', fontSize: '0.75rem', margin: '0.75rem 0 0 0', fontWeight: 600 }}>Click to view details</p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                                <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.85rem', margin: 0 }}>No previous clinical records found.</p>
                            </div>
                        )}
                    </div>

                    {/* Owner Self Reports */}
                    <div>
                        <h4 style={{ color: '#00bd56', fontSize: '0.95rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Users size={18} /> Self-Reported Details (Owner)
                        </h4>
                        {patientHistory.self_reports && patientHistory.self_reports.length > 0 ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                {patientHistory.self_reports.map(report => (
                                    <div key={`self-${report.id}`} className="glass-panel" style={{ padding: '1.25rem', borderLeft: '4px solid #00bd56' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                            <span style={{ color: '#fff', fontWeight: 600, fontSize: '0.9rem' }}>{report.title}</span>
                                            <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}>{new Date(report.date).toLocaleDateString()}</span>
                                        </div>
                                        <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.85rem', margin: 0, lineHeight: 1.5 }}>{report.description || 'No description provided.'}</p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                                <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.85rem', margin: 0 }}>No self-reported details found.</p>
                            </div>
                        )}
                    </div>
                 </div>
               ) : null}
            </div>
          </div>

          {/* ── Injection Schedule Section ────────────────────── */}
          {(selectedPatient.pet_detail || selectedPatient.livestock_detail) && (() => {
            const activeAnimal = selectedPatient.pet_detail || selectedPatient.livestock_detail;
            const species = (activeAnimal.species || '').toLowerCase();
            const dob = activeAnimal.dob;
            const gender = (activeAnimal.gender || '').toLowerCase();
            const petName = activeAnimal.name || 'Animal';

            // Age calculation
            const getAge = () => {
              if (!dob) return { weeks: 0, months: 0, label: 'Unknown' };
              const diffMs = new Date() - new Date(dob);
              const totalDays = Math.floor(diffMs / (1000*60*60*24));
              const weeks = Math.floor(totalDays / 7);
              const months = Math.floor(totalDays / 30.44);
              const years = Math.floor(totalDays / 365.25);
              let label;
              if (years >= 1) label = `${years}y ${months % 12}m`;
              else if (months >= 1) label = `${months}m ${weeks % 4}w`;
              else label = `${weeks}w (${totalDays}d)`;
              return { weeks, months, totalDays, label };
            };
            const age = getAge();

            // Injection options per species
            const INJECTIONS = {
              dog: [
                { key: 'dhppil_1', label: 'DHPPiL Dose 1 (6 Weeks)', min: 5 },
                { key: '7in1', label: '7-in-1 Combo Vaccine (10 Weeks)', min: 9 },
                { key: 'rabies_final', label: 'Final Booster + Anti-Rabies (14 Weeks)', min: 13 },
                { key: 'annual_rabies', label: 'Annual Anti-Rabies Booster', min: 52 },
              ],
              cat: [
                { key: 'fvrcp_1', label: 'FVRCP Dose 1 (6 Weeks)', min: 5 },
                { key: 'fvrcp_2', label: 'FVRCP Dose 2 (10 Weeks)', min: 9 },
                { key: 'fvrcp_3_rabies', label: 'FVRCP Dose 3 + Anti-Rabies (14 Weeks)', min: 13 },
                { key: 'annual_fvrcp', label: 'Annual FVRCP & Anti-Rabies', min: 52 },
              ],
              cow: [
                { key: 'fmd', label: 'Foot & Mouth Disease (FMD)' },
                { key: 'hs_bq', label: 'HS & Black Quarter' },
                { key: 'brucellosis', label: 'Brucellosis (Female 4-8 months)', genderRestrict: 'female' },
              ],
              bovine: [
                { key: 'fmd', label: 'Foot & Mouth Disease (FMD)' },
                { key: 'hs_bq', label: 'HS & Black Quarter' },
                { key: 'brucellosis', label: 'Brucellosis (Female 4-8 months)', genderRestrict: 'female' },
              ],
              sheep: [
                { key: 'ppr', label: 'PPR Vaccine' },
                { key: 'enterotoxaemia', label: 'Enterotoxaemia Vaccine' },
              ],
              goat: [
                { key: 'ppr', label: 'PPR Vaccine' },
                { key: 'enterotoxaemia', label: 'Enterotoxaemia Vaccine' },
              ],
              chicken: [
                { key: 'newcastle', label: 'Ranikhet / Newcastle Disease (Day 5)' },
                { key: 'gumboro', label: 'Gumboro Disease (Day 14)' },
              ],
              duck: [
                { key: 'newcastle', label: 'Ranikhet / Newcastle Disease' },
                { key: 'gumboro', label: 'Gumboro Disease' },
              ],
              horse: [
                { key: 'equine_flu', label: 'Annual Equine Influenza' },
              ],
            };

            const options = (INJECTIONS[species] || []).filter(v => {
              if (v.min && age.weeks < v.min) return false;
              if (v.genderRestrict && v.genderRestrict !== gender) return false;
              if (v.genderRestrict === 'female' && (species === 'cow' || species === 'bovine') && (age.months < 4 || age.months > 8)) return false;
              return true;
            });

            return (
              <div style={{ marginTop: '2rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '2rem' }}>
                <h3 style={{ color: '#818cf8', fontSize: '1.1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  💉 Injection Schedule
                </h3>

                {/* Age + Gender vitals */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '1.25rem' }}>
                  <div style={{ background: 'rgba(74,222,128,0.06)', border: '1px solid rgba(74,222,128,0.15)', borderRadius: 10, padding: '0.85rem' }}>
                    <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>Calculated Age</div>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: '#4ade80', marginTop: '0.2rem' }}>{age.label}</div>
                  </div>
                  <div style={{ background: 'rgba(129,140,248,0.06)', border: '1px solid rgba(129,140,248,0.15)', borderRadius: 10, padding: '0.85rem' }}>
                    <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>Gender</div>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: '#818cf8', marginTop: '0.2rem' }}>{activeAnimal.gender || 'N/A'}</div>
                  </div>
                  <div style={{ background: 'rgba(34,211,238,0.06)', border: '1px solid rgba(34,211,238,0.15)', borderRadius: 10, padding: '0.85rem' }}>
                    <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>Visit Date</div>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: '#22d3ee', marginTop: '0.2rem' }}>{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                  </div>
                </div>

                {/* Injection checkboxes */}
                {options.length === 0 ? (
                  <div style={{ padding: '1.25rem', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 12, textAlign: 'center', color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem' }}>
                    ⚠️ No standard injection blueprint found for <strong>{activeAnimal.species}</strong> at this age. Please consult local veterinary guidelines.
                  </div>
                ) : (
                  <InjectionChecklistInline
                    options={options}
                    petId={selectedPatient.pet || selectedPatient.livestock}
                    petDetail={selectedPatient.pet_detail || selectedPatient.livestock_detail}
                    age={age}
                    authFetch={authFetch}
                    isLivestock={!!selectedPatient.livestock}
                  />
                )}
              </div>
            );
          })()}

        </div>
      )}


      {/* Consultation Details Modal */}
      {selectedConsultation && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: 600, maxHeight: '90vh', overflowY: 'auto', padding: '2rem', position: 'relative' }}>
            <button onClick={() => setSelectedConsultation(null)} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
              <X size={24} />
            </button>
            
            <h2 style={{ color: '#4ade80', marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Activity size={24} /> Consultation Details
            </h2>
            
            <div style={{ marginBottom: '1.5rem' }}>
              <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.85rem', margin: '0 0 0.5rem 0' }}>Date: <span style={{ color: '#fff' }}>{new Date(selectedConsultation.date).toLocaleDateString()}</span></p>
              <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.85rem', margin: '0 0 0.5rem 0' }}>Attending Vet: <span style={{ color: '#fff' }}>Dr. {selectedConsultation.vet_name || 'Veterinarian'}</span></p>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: 8, marginBottom: '1.5rem' }}>
              <h4 style={{ color: '#fff', margin: '0 0 0.5rem 0', fontSize: '0.9rem' }}>Vital Signs</h4>
              <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem', margin: 0 }}>
                {selectedConsultation.vital_signs ? 
                  `Weight: ${selectedConsultation.vital_signs.weight || 'N/A'}kg | Temp: ${selectedConsultation.vital_signs.temp || 'N/A'}°C` 
                  : 'No vitals recorded.'}
              </p>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: 8, marginBottom: '1.5rem' }}>
              <h4 style={{ color: '#fff', margin: '0 0 0.5rem 0', fontSize: '0.9rem' }}>Consultation Notes</h4>
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', lineHeight: 1.5, margin: 0, whiteSpace: 'pre-wrap' }}>
                {selectedConsultation.consultation_notes || 'No notes provided.'}
              </p>
            </div>

            {selectedConsultation.zoonotic_disease_flag && (
              <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '1rem', borderRadius: 8, marginBottom: '1.5rem' }}>
                <h4 style={{ color: '#ef4444', margin: '0 0 0.5rem 0', fontSize: '0.9rem' }}>⚠️ Civic Alert</h4>
                <p style={{ color: '#fff', fontSize: '0.85rem', margin: 0 }}>{selectedConsultation.zoonotic_disease_flag}</p>
              </div>
            )}

            <div>
              <h4 style={{ color: '#fff', margin: '0 0 1rem 0', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ImageIcon size={18} color="#22d3ee" /> Diagnostic Media
              </h4>
              {selectedConsultation.media_url ? (
                <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <img src={selectedConsultation.media_url} alt="Diagnostic Media" style={{ width: '100%', display: 'block' }} />
                </div>
              ) : (
                <div style={{ padding: '2rem', textAlign: 'center', background: 'rgba(255,255,255,0.02)', borderRadius: 8, border: '1px dashed rgba(255,255,255,0.15)' }}>
                  <ImageIcon size={32} color="rgba(255,255,255,0.3)" style={{ margin: '0 auto 0.5rem' }} />
                  <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.85rem', margin: 0 }}>No diagnostic images available for this consultation.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showDownloadModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="glass-panel" style={{ padding: '2rem', width: '100%', maxWidth: '500px' }}>
             <h2 style={{ color: '#fff', marginTop: 0 }}>Download Completed Visits</h2>
             <div style={{ marginBottom: '1.5rem' }}>
               <label style={{ color: 'rgba(255,255,255,0.7)', display: 'block', marginBottom: '0.5rem' }}>Select Date</label>
               <input 
                 type="date" 
                 value={downloadDate} 
                 onChange={(e) => setDownloadDate(e.target.value)}
                 style={{ width: '100%', padding: '0.75rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', colorScheme: 'dark' }}
               />
             </div>
             
             {downloadDate && (
               <div style={{ marginBottom: '1.5rem', maxHeight: '200px', overflowY: 'auto' }}>
                 <h4 style={{ color: '#22d3ee', margin: '0 0 1rem 0' }}>Visits on {downloadDate}:</h4>
                 {appointments.filter(a => a.status === 'Completed' && new Date(a.date).toISOString().split('T')[0] === downloadDate).length > 0 ? (
                   appointments.filter(a => a.status === 'Completed' && new Date(a.date).toISOString().split('T')[0] === downloadDate).map(appt => (
                     <div key={appt.id} style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem', borderRadius: 8, marginBottom: '0.5rem' }}>
                       <div style={{ color: '#fff', fontWeight: 600 }}>{appt.pet_detail?.name} {appt.pet_detail?.species ? `(${appt.pet_detail.species})` : ''}</div>
                       <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem', marginTop: '0.25rem' }}>Owner: {appt.owner_name} | Time: {formatApptTime(appt)}</div>
                     </div>
                   ))
                 ) : (
                   <p style={{ color: 'rgba(255,255,255,0.4)' }}>No completed visits found for this date.</p>
                 )}
               </div>
             )}

             <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                <button 
                  onClick={() => {
                    setShowDownloadModal(false);
                    setDownloadDate('');
                  }}
                  style={{ padding: '0.75rem 1.5rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer' }}
                >Cancel</button>
                <button 
                  onClick={() => {
                    const filtered = appointments.filter(a => a.status === 'Completed' && new Date(a.date).toISOString().split('T')[0] === downloadDate);
                    if (filtered.length === 0) return;
                    const text = filtered.map(a => `Date: ${new Date(a.date).toLocaleString()}\nPet: ${a.pet_detail?.name} (${a.pet_detail?.species || 'N/A'})\nOwner: ${a.owner_name}\n`).join('\n---\n\n');
                    const blob = new Blob([text], { type: 'text/plain' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `Completed_Visits_${downloadDate}.txt`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                    setShowDownloadModal(false);
                    setDownloadDate('');
                  }}
                  disabled={!downloadDate || appointments.filter(a => a.status === 'Completed' && new Date(a.date).toISOString().split('T')[0] === downloadDate).length === 0}
                  style={{ padding: '0.75rem 1.5rem', borderRadius: 8, background: '#22d3ee', color: '#000', fontWeight: 700, border: 'none', cursor: 'pointer', opacity: (!downloadDate || appointments.filter(a => a.status === 'Completed' && new Date(a.date).toISOString().split('T')[0] === downloadDate).length === 0) ? 0.5 : 1 }}
                >Download</button>
             </div>
          </div>
        </div>
      )}
      {/* ── Emergency Leave Modal ────────────────────────────────────── */}
      {showEmergencyLeaveModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, backdropFilter: 'blur(12px)', padding: '1.5rem'
        }}>
          <div className="glass-panel" style={{
            padding: '2rem', width: '100%', maxWidth: 480,
            border: '1px solid rgba(239, 68, 68, 0.3)',
            boxShadow: '0 0 60px rgba(220, 38, 38, 0.15)',
            borderRadius: 16
          }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ color: '#ef4444', margin: 0, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                🚨 Declare Emergency Leave
              </h3>
              <button
                onClick={() => setShowEmergencyLeaveModal(false)}
                style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', fontSize: '1.5rem' }}
              >×</button>
            </div>

            {/* Warning Banner */}
            <div style={{
              background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)',
              borderRadius: 10, padding: '1rem', marginBottom: '1.5rem'
            }}>
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.8rem', margin: 0, lineHeight: 1.6 }}>
                ⚠️ <strong>This action will:</strong><br />
                • Cancel all <strong>remaining scheduled</strong> appointments for the selected date<br />
                • Send cancellation notifications to all affected pet owners<br />
                • Mark this day as a holiday<br />
                <span style={{ color: '#4ade80' }}>✓ Already-completed visits will NOT be affected</span>
              </p>
            </div>

            {!emergencyLeaveResult ? (
              <>
                {/* Date Input */}
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', marginBottom: '0.3rem', fontWeight: 600 }}>
                    Leave Date
                  </label>
                  <input
                    type="date"
                    value={emergencyLeaveData.date}
                    onChange={e => setEmergencyLeaveData({ ...emergencyLeaveData, date: e.target.value })}
                    style={{ width: '100%', padding: '0.7rem', borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', outline: 'none' }}
                  />
                </div>

                {/* Reason Input */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', marginBottom: '0.3rem', fontWeight: 600 }}>
                    Reason for Emergency Leave *
                  </label>
                  <textarea
                    rows="3"
                    placeholder="e.g. Personal medical emergency, family emergency, unexpected clinic maintenance..."
                    value={emergencyLeaveData.reason}
                    onChange={e => setEmergencyLeaveData({ ...emergencyLeaveData, reason: e.target.value })}
                    style={{
                      width: '100%', padding: '0.7rem', borderRadius: 8,
                      background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                      color: '#fff', outline: 'none', resize: 'none', fontFamily: 'inherit'
                    }}
                  />
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button
                    onClick={() => setShowEmergencyLeaveModal(false)}
                    style={{
                      flex: 1, padding: '0.75rem', borderRadius: 8,
                      background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                      color: 'rgba(255,255,255,0.6)', fontWeight: 600, cursor: 'pointer'
                    }}
                  >Cancel</button>
                  <button
                    onClick={handleEmergencyLeave}
                    disabled={emergencyLeaveLoading}
                    style={{
                      flex: 1, padding: '0.75rem', borderRadius: 8,
                      background: emergencyLeaveLoading ? 'rgba(239, 68, 68, 0.3)' : 'linear-gradient(135deg, #dc2626, #991b1b)',
                      color: '#fff', fontWeight: 700, border: 'none', cursor: emergencyLeaveLoading ? 'not-allowed' : 'pointer',
                      boxShadow: '0 4px 15px rgba(220, 38, 38, 0.3)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem'
                    }}
                  >
                    {emergencyLeaveLoading ? '⏳ Processing...' : '🚨 Confirm Emergency Leave'}
                  </button>
                </div>
              </>
            ) : (
              /* Success Result */
              <div style={{ textAlign: 'center' }}>
                <div style={{
                  width: 64, height: 64, borderRadius: '50%', margin: '0 auto 1rem',
                  background: 'rgba(74, 222, 128, 0.1)', border: '2px solid rgba(74, 222, 128, 0.3)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem'
                }}>✅</div>
                <h4 style={{ color: '#4ade80', marginBottom: '0.5rem' }}>Emergency Leave Declared</h4>
                <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                  {emergencyLeaveResult.reason}
                </p>
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginBottom: '1.5rem' }}>
                  <div style={{
                    padding: '0.75rem 1.25rem', borderRadius: 10,
                    background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)'
                  }}>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#ef4444' }}>{emergencyLeaveResult.appointments_cancelled}</div>
                    <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>Cancelled</div>
                  </div>
                  <div style={{
                    padding: '0.75rem 1.25rem', borderRadius: 10,
                    background: 'rgba(34, 211, 238, 0.08)', border: '1px solid rgba(34, 211, 238, 0.2)'
                  }}>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#22d3ee' }}>{emergencyLeaveResult.owners_notified}</div>
                    <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' }}>Notified</div>
                  </div>
                </div>
                <button
                  onClick={() => { setShowEmergencyLeaveModal(false); setEmergencyLeaveResult(null); }}
                  style={{
                    padding: '0.75rem 2rem', borderRadius: 8,
                    background: 'rgba(74, 222, 128, 0.1)', border: '1px solid rgba(74, 222, 128, 0.3)',
                    color: '#4ade80', fontWeight: 700, cursor: 'pointer'
                  }}
                >Done</button>
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.03); opacity: 0.8; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default VetDashboard;
