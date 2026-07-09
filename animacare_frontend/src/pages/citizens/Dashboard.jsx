import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Clock, Heart, AlertTriangle, ArrowRight, FileText, Trash2, X, Edit2, PlusCircle, Activity, MapPin, Building, CheckCircle, Calendar, Phone, DollarSign, Syringe, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './Dashboard.css';

const Dashboard = () => {
  const { user, setUser, authFetch } = useAuth();
  const navigate = useNavigate();
  const [pets, setPets] = useState([]);
  const [livestocks, setLivestocks] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('pets'); // 'pets' or 'livestocks'
  
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [editLatitude, setEditLatitude] = useState(user?.latitude || '');
  const [editLongitude, setEditLongitude] = useState(user?.longitude || '');
  const [savingLocation, setSavingLocation] = useState(false);
  const [locationError, setLocationError] = useState('');

  // Enterprise Widget States
  const [medications, setMedications] = useState([]);
  const [insurance, setInsurance] = useState([]);
  const [emergencyContacts, setEmergencyContacts] = useState([]);
  const [vaccinationSchedules, setVaccinationSchedules] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [showAddContactModal, setShowAddContactModal] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', relationship: '', phone_number: '', email: '', address: '' });
  const [submittingContact, setSubmittingContact] = useState(false);

  useEffect(() => {
    if (user) {
      setEditLatitude(user.latitude || '');
      setEditLongitude(user.longitude || '');
    }
  }, [user]);

  const handleUpdateLocation = async (e) => {
    e.preventDefault();
    if (!editLatitude || !editLongitude) {
      setLocationError("Latitude and longitude coordinates are mandatory.");
      return;
    }
    setSavingLocation(true);
    setLocationError('');
    try {
      const res = await authFetch('http://localhost:8000/api/auth/me/', {
        method: 'PATCH',
        body: JSON.stringify({
          latitude: parseFloat(editLatitude),
          longitude: parseFloat(editLongitude),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data);
        setShowLocationModal(false);
      } else {
        setLocationError(data.latitude || data.error || "Failed to update location.");
      }
    } catch (err) {
      console.error(err);
      setLocationError("An error occurred. Please try again.");
    } finally {
      setSavingLocation(false);
    }
  };

  const detectUserLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setEditLatitude(position.coords.latitude.toFixed(6));
        setEditLongitude(position.coords.longitude.toFixed(6));
      },
      (error) => {
        alert("Unable to retrieve location: " + error.message);
      }
    );
  };
  const [alerts, setAlerts] = useState([]);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [hiddenAlertIds, setHiddenAlertIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hidden_alert_ids')) || [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [
          petsRes, livestockRes, appsRes, alertsRes,
          medsRes, insRes, contactsRes, vaccRes, apptsRes
        ] = await Promise.all([
          authFetch('http://localhost:8000/api/citizens/pets/').catch(err => ({ ok: false })),
          authFetch('http://localhost:8000/api/citizens/livestocks/').catch(err => ({ ok: false })),
          authFetch('http://localhost:8000/api/shelter/applications/').catch(err => ({ ok: false })),
          authFetch('http://localhost:8000/api/citizens/sos/').catch(err => ({ ok: false })),
          authFetch('http://localhost:8000/api/citizens/medications/').catch(err => ({ ok: false })),
          authFetch('http://localhost:8000/api/citizens/insurance/').catch(err => ({ ok: false })),
          authFetch('http://localhost:8000/api/citizens/emergency-contacts/').catch(err => ({ ok: false })),
          authFetch('http://localhost:8000/api/clinical/vaccination-schedules/').catch(err => ({ ok: false })),
          authFetch('http://localhost:8000/api/clinical/appointments/').catch(err => ({ ok: false })),
        ]);

        let fetchedPets = [];
        let fetchedLivestocks = [];

        if (petsRes.ok) { const d = await petsRes.json(); fetchedPets = d.results || (Array.isArray(d) ? d : []); }
        if (livestockRes.ok) { const d = await livestockRes.json(); fetchedLivestocks = d.results || (Array.isArray(d) ? d : []); }
        if (appsRes.ok) { const d = await appsRes.json(); setApplications(d.results || (Array.isArray(d) ? d : [])); }
        if (alertsRes.ok) { const d = await alertsRes.json(); setAlerts(d.results || (Array.isArray(d) ? d : [])); }
        if (medsRes.ok) { const d = await medsRes.json(); setMedications(d.results || (Array.isArray(d) ? d : [])); }
        if (insRes.ok) { const d = await insRes.json(); setInsurance(d.results || (Array.isArray(d) ? d : [])); }
        if (contactsRes.ok) { const d = await contactsRes.json(); setEmergencyContacts(d.results || (Array.isArray(d) ? d : [])); }
        if (vaccRes.ok) { const d = await vaccRes.json(); setVaccinationSchedules(d.results || (Array.isArray(d) ? d : [])); }
        if (apptsRes.ok) { const d = await apptsRes.json(); setAppointments(d.results || (Array.isArray(d) ? d : [])); }

        // Filter out livestocks from pets since Pet endpoint returns all
        const livestockIds = new Set(fetchedLivestocks.map(l => l.id));
        const justPets = fetchedPets.filter(p => !livestockIds.has(p.id));

        setPets(justPets);
        setLivestocks(fetchedLivestocks);

        if (justPets.length === 0 && fetchedLivestocks.length > 0) {
          setActiveTab('livestocks');
        }
      } catch (err) {
        console.error("Failed to fetch dashboard data", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, [authFetch]);

  const handleDeletePet = async (petId) => {
    if (!window.confirm("Are you sure you want to delete this pet profile?")) return;
    try {
      const res = await authFetch(`http://localhost:8000/api/citizens/pets/${petId}/`, { method: 'DELETE' });
      if (res.ok) { setPets(pets.filter(p => p.id !== petId)); }
      else { alert(`Failed to delete pet.`); }
    } catch (err) { console.error(err); }
  };

  const handleDeleteLivestock = async (lsId) => {
    if (!window.confirm("Are you sure you want to delete this livestock profile?")) return;
    try {
      const res = await authFetch(`http://localhost:8000/api/citizens/livestocks/${lsId}/`, { method: 'DELETE' });
      if (res.ok) { setLivestocks(livestocks.filter(l => l.id !== lsId)); }
      else { alert(`Failed to delete livestock.`); }
    } catch (err) { console.error(err); }
  };

  const handleCancelAdoption = async (appId) => {
    if (!window.confirm("Are you sure you want to cancel this adoption application?")) return;
    try {
      const res = await authFetch(`http://localhost:8000/api/shelter/applications/${appId}/cancel/`, { method: 'POST' });
      if (res.ok) { setApplications(applications.map(app => app.id === appId ? { ...app, status: 'Cancelled' } : app)); }
    } catch (err) { console.error(err); }
  };

  const handleClearFinishedApps = async () => {
    const finishedApps = applications.filter(a => a.status === 'Cancelled' || a.status === 'Rejected' || a.status === 'Accepted');
    if (finishedApps.length === 0) return;
    if (!window.confirm("Are you sure you want to clear these application records?")) return;
    try {
      await Promise.all(finishedApps.map(app => authFetch(`http://localhost:8000/api/shelter/applications/${app.id}/`, { method: 'DELETE' }).catch(err => console.error(err))));
    } catch (err) { console.error("Clear apps error", err); }
    setApplications(applications.filter(a => a.status !== 'Cancelled' && a.status !== 'Rejected' && a.status !== 'Accepted'));
  };

  const handleClearSingleApp = async (appId) => {
    if (!window.confirm("Are you sure you want to clear this application record?")) return;
    try {
      await authFetch(`http://localhost:8000/api/shelter/applications/${appId}/`, { method: 'DELETE' });
    } catch (err) { console.error("Clear single app error", err); }
    setApplications(applications.filter(a => a.id !== appId));
  };

  const handleHideAlert = (alertId) => {
    const updated = [...hiddenAlertIds, alertId];
    setHiddenAlertIds(updated);
    localStorage.setItem('hidden_alert_ids', JSON.stringify(updated));
  };

  const handleClearResolvedAlerts = () => {
    if (!window.confirm("Are you sure you want to clear all resolved alerts?")) return;
    const resolvedIds = alerts.filter(a => a.status === 'Resolved').map(a => a.id);
    const updated = Array.from(new Set([...hiddenAlertIds, ...resolvedIds]));
    setHiddenAlertIds(updated);
    localStorage.setItem('hidden_alert_ids', JSON.stringify(updated));
  };

  const handleAcceptAdoption = async (appId) => {
    if (!window.confirm("Are you sure you want to accept this adoption? The pet will be transferred to your profile.")) return;
    try {
      const res = await authFetch(`http://localhost:8000/api/shelter/applications/${appId}/accept_adoption/`, { method: 'POST' });
      if (res.ok) {
        setApplications(applications.map(app => app.id === appId ? { ...app, status: 'Accepted' } : app));
        alert("Adoption confirmed! The pet has been added to your profile.");
        // Refetch pets to show the newly added pet
        const petsRes = await authFetch('http://localhost:8000/api/citizens/pets/');
        if (petsRes.ok) {
          const data = await petsRes.json();
          if (data.results) setPets(data.results);
        }
      }
    } catch (err) { console.error(err); }
  };

  const handleRejectAdoption = async (appId) => {
    if (!window.confirm("Are you sure you want to decline this adoption?")) return;
    try {
      const res = await authFetch(`http://localhost:8000/api/shelter/applications/${appId}/reject_adoption/`, { method: 'POST' });
      if (res.ok) { setApplications(applications.map(app => app.id === appId ? { ...app, status: 'Cancelled' } : app)); }
    } catch (err) { console.error(err); }
  };

  const handleReplyInterview = async (appId, response) => {
    const actionText = response === 'accept' ? 'accept' : 'reject';
    if (!window.confirm(`Are you sure you want to ${actionText} this interview?`)) return;
    try {
      const res = await authFetch(`http://localhost:8000/api/shelter/applications/${appId}/reply_interview/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ response })
      });
      if (res.ok) {
        const data = await res.json();
        setApplications(applications.map(app => app.id === appId ? {
          ...app,
          status: data.status,
          applicant_confirmed: data.applicant_confirmed || false,
          feedback: data.message
        } : app));
        if (response === 'accept') {
          alert("Interview accepted and confirmed! The shelter admin has been notified.");
        } else {
          alert("Interview rejected and application closed.");
        }
      }
    } catch (err) { console.error(err); }
  };

  const handleAddContact = async (e) => {
    e.preventDefault();
    setSubmittingContact(true);
    try {
      const res = await authFetch('http://localhost:8000/api/citizens/emergency-contacts/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactForm),
      });
      if (res.ok) {
        const data = await res.json();
        setEmergencyContacts([...emergencyContacts, data]);
        setShowAddContactModal(false);
        setContactForm({ name: '', relationship: '', phone_number: '', email: '', address: '' });
      } else {
        alert("Failed to add emergency contact.");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingContact(false);
    }
  };

  const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { y: 20, opacity: 0 }, visible: { y: 0, opacity: 1 } };

  const hasAnimals = pets.length > 0 || livestocks.length > 0;

  return (
    <motion.div initial="hidden" animate="visible" variants={containerVariants} className="dashboard-page">
      <div className="page-header" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '1rem' }}>
        <div>
          <h1 className="page-title gradient-text">Welcome back, {user?.first_name || 'Citizen'}</h1>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', margin: '0.2rem 0 0.5rem 0', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', background: 'rgba(32, 125, 255, 0.08)', border: '1px solid rgba(32, 125, 255, 0.2)', color: '#207dff', padding: '0.2rem 0.65rem', borderRadius: 20, fontWeight: 700 }}>
              📍 Local Body: {user?.zone || 'Kollam Corporation'}
            </span>
            <span style={{ fontSize: '0.78rem', background: 'rgba(34, 211, 238, 0.08)', border: '1px solid rgba(34, 211, 238, 0.2)', color: '#22d3ee', padding: '0.2rem 0.65rem', borderRadius: 20, fontWeight: 700 }}>
              🌐 Coordinates: {user?.latitude && user?.longitude ? `${user.latitude}, ${user.longitude}` : 'Not Set'}
            </span>
            <button 
              onClick={() => setShowLocationModal(true)}
              style={{
                fontSize: '0.75rem',
                background: 'rgba(74, 222, 128, 0.1)',
                border: '1px solid rgba(74, 222, 128, 0.3)',
                color: '#4ade80',
                padding: '0.2rem 0.65rem',
                borderRadius: 20,
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'background 0.2s'
              }}
              onMouseEnter={(e) => e.target.style.background = 'rgba(74, 222, 128, 0.2)'}
              onMouseLeave={(e) => e.target.style.background = 'rgba(74, 222, 128, 0.1)'}
            >
              ✏️ Update Location
            </button>
          </div>
          <p className="page-subtitle">Manage your digital profiles, adoptions, and monitor active alerts.</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <Link to="/pet/new?type=pet" className="btn btn-primary"><Heart size={18} /> Register Pet</Link>
          <Link to="/pet/new?type=livestock" className="btn btn-secondary"><Shield size={18} /> Register Livestock</Link>
        </div>
      </div>

      {/* Quick Action Cards */}
      <div className="quick-actions-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', width: '100%', marginBottom: '1.5rem' }}>
        <Link to="/appointments" className="glass-panel quick-action-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', textAlign: 'center', cursor: 'pointer', background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '12px' }}>
          <Calendar size={28} style={{ color: 'var(--primary)' }} />
          <span style={{ fontWeight: 'bold', fontSize: '0.9rem', color: '#fff' }}>Book Appointment</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Schedule clinic visits</span>
        </Link>
        <button onClick={() => navigate('/sos')} className="glass-panel quick-action-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', textAlign: 'center', cursor: 'pointer', background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '12px', width: '100%' }}>
          <AlertTriangle size={28} style={{ color: '#ef4444' }} />
          <span style={{ fontWeight: 'bold', fontSize: '0.9rem', color: '#fff' }}>Report SOS Alert</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Emergency dispatch request</span>
        </button>
        <Link to="/adopt" className="glass-panel quick-action-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', textAlign: 'center', cursor: 'pointer', background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '12px' }}>
          <Heart size={28} style={{ color: '#10b981' }} />
          <span style={{ fontWeight: 'bold', fontSize: '0.9rem', color: '#fff' }}>Adoption Portal</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Adopt or foster animals</span>
        </Link>
        <Link to="/medical/all" className="glass-panel quick-action-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', textAlign: 'center', cursor: 'pointer', background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: '12px' }}>
          <FileText size={28} style={{ color: '#22d3ee' }} />
          <span style={{ fontWeight: 'bold', fontSize: '0.9rem', color: '#fff' }}>Medical Records</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Passports & clinical logs</span>
        </Link>
      </div>

      <div className="dashboard-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* If No Animals */}
          {!hasAnimals && !loading && (
            <motion.div variants={itemVariants} className="glass-panel dashboard-card" style={{ textAlign: 'center', padding: '3rem 1rem' }}>
              <Activity size={48} color="rgba(0,0,0,0.15)" style={{ margin: '0 auto 1rem' }} />
              <h2 style={{ marginBottom: '1rem' }}>You haven't registered any animals yet.</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', maxWidth: '400px', margin: '0 auto 2rem' }}>
                As a citizen without registered animals, you can still play a vital role in animal welfare and public health.
              </p>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                <button onClick={() => navigate('/sos')} className="btn btn-primary" style={{ background: 'var(--danger)', borderColor: 'var(--danger)' }}>
                  <AlertTriangle size={18} /> Report Disease Alert
                </button>
                <button onClick={() => navigate('/sos')} className="btn btn-secondary">
                  <Shield size={18} /> Send Rescue SOS
                </button>
              </div>
            </motion.div>
          )}

          {hasAnimals && (
            <motion.div variants={itemVariants} className="glass-panel dashboard-card">
              <div className="card-header" style={{ borderBottom: 'none', paddingBottom: 0 }}>
                <div style={{ display: 'flex', gap: '1.5rem', cursor: 'pointer', flexWrap: 'wrap' }}>
                  <h2
                    onClick={() => setActiveTab('pets')}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.5rem',
                      opacity: activeTab === 'pets' ? 1 : 0.4,
                      borderBottom: activeTab === 'pets' ? '3px solid var(--primary)' : '3px solid transparent',
                      paddingBottom: '1rem',
                      transition: 'all 0.3s ease'
                    }}
                  >
                    <Heart size={20} className={activeTab === 'pets' ? "icon-accent" : ""} /> Active Pet Profiles
                  </h2>
                  <h2
                    onClick={() => setActiveTab('livestocks')}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.5rem',
                      opacity: activeTab === 'livestocks' ? 1 : 0.4,
                      borderBottom: activeTab === 'livestocks' ? '3px solid var(--secondary)' : '3px solid transparent',
                      paddingBottom: '1rem',
                      transition: 'all 0.3s ease'
                    }}
                  >
                    <Shield size={20} style={{ color: activeTab === 'livestocks' ? 'var(--secondary)' : 'inherit' }} /> Active Livestock Herds
                  </h2>
                </div>
              </div>

              <div className="pet-list" style={{ marginTop: '1rem' }}>
                {activeTab === 'pets' && (
                  pets.length > 0 ? pets.map(pet => {
                    const adoptedApp = applications.find(a => a.status === 'Approved' && a.animal_detail?.name === pet.name);
                    const isAdopted = !!adoptedApp;
                    return (
                      <div key={pet.id} className="pet-item">
                        {pet.media_url ? (
                          <img src={pet.media_url} alt={pet.name} className="pet-avatar" />
                        ) : (
                          <div className="pet-avatar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-tertiary)', fontSize: '0.65rem', textAlign: 'center', color: 'var(--text-tertiary)' }}>No Image</div>
                        )}
                        <div className="pet-info">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <h3>{pet.name}</h3>
                            {isAdopted && <span style={{ fontSize: '10px', background: 'var(--success-bg)', color: 'var(--success)', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>ADOPTED</span>}
                          </div>
                          <p>{pet.breed || pet.species || 'Unknown Breed'}</p>
                        </div>
                        <div className="pet-actions">
                          <Link to={`/pet/edit/${pet.id}?type=pet`} className="action-btn" title="Edit Pet"><Edit2 size={18} /></Link>
                          <Link to={`/medical/${pet.id}`} className="action-btn" title="View Medical Records"><FileText size={18} /></Link>
                          <button onClick={() => handleDeletePet(pet.id)} className="action-btn" style={{ color: '#e74c3c' }} title="Delete Pet"><Trash2 size={18} /></button>
                        </div>
                      </div>
                    );
                  }) : <p style={{ color: 'var(--text-tertiary)', padding: '2rem', textAlign: 'center' }}>No active pet profiles found.</p>
                )}

                {activeTab === 'livestocks' && (
                  livestocks.length > 0 ? livestocks.map(ls => (
                    <div key={ls.id} className="pet-item" style={{ borderLeft: '4px solid var(--secondary)' }}>
                      {ls.media_url ? (
                        <img src={ls.media_url} alt={ls.name} className="pet-avatar" />
                      ) : (
                        <div className="pet-avatar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--md-secondary-container)', color: 'var(--secondary)' }}>
                          <Activity size={24} />
                        </div>
                      )}
                      <div className="pet-info">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <h3>{ls.name}</h3>
                        </div>
                        <p>{ls.livestock_type} • {ls.species}</p>
                        <div className="pet-badges">
                          {ls.farm_location && <span className="badge badge-secondary">{ls.farm_location}</span>}
                        </div>
                      </div>
                      <div className="pet-actions">
                        <Link to={`/pet/edit/${ls.id}?type=livestock`} className="action-btn" title="Edit Livestock"><Edit2 size={18} /></Link>
                        <Link to={`/medical/${ls.id}?type=livestock`} className="action-btn" title="View Medical Records"><FileText size={18} /></Link>
                        <button onClick={() => handleDeleteLivestock(ls.id)} className="action-btn" style={{ color: '#e74c3c' }} title="Delete Livestock"><Trash2 size={18} /></button>
                      </div>
                    </div>
                  )) : <p style={{ color: 'var(--text-tertiary)', padding: '2rem', textAlign: 'center' }}>No active livestock herds found.</p>
                )}
              </div>
            </motion.div>
          )}

          {/* Pet Health Summary */}
          {hasAnimals && (
            <motion.div variants={itemVariants} className="glass-panel dashboard-card">
              <div className="card-header" style={{ marginBottom: '1rem' }}>
                <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Heart size={20} className="icon-accent" /> Pet Health Summary</h2>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', padding: '0.5rem 1rem 1.5rem 1rem' }}>
                {pets.concat(livestocks).map(item => {
                  const itemIns = insurance.find(ins => ins.pet === item.id || ins.livestock === item.id);
                  const lastWeight = item.growth_weight_history && item.growth_weight_history.length > 0 
                    ? `${item.growth_weight_history[item.growth_weight_history.length - 1].weight} kg` 
                    : 'N/A';
                  return (
                    <div key={`${item.id}-${item.name}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.9rem', color: '#fff' }}>{item.name}</h4>
                        <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          {item.breed || item.species || item.livestock_type} • Weight: {lastWeight}
                        </p>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                          {item.microchip_info ? (
                            <span style={{ fontSize: '0.65rem', background: 'rgba(75, 163, 227, 0.1)', color: '#207dff', padding: '2px 6px', borderRadius: '4px' }}>
                              📟 Microchip: {item.microchip_info}
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.65rem', color: 'var(--text-tertiary)' }}>
                              📟 No Microchip
                            </span>
                          )}
                          {itemIns && (
                            <span style={{ fontSize: '0.65rem', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', padding: '2px 6px', borderRadius: '4px' }}>
                              🛡️ Insured: {itemIns.provider}
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end' }}>
                        <span className={`badge ${item.health_status === 'Healthy' ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '0.68rem', padding: '2px 8px' }}>
                          {item.health_status}
                        </span>
                        <span className={`badge ${item.ownership_verified ? 'badge-success' : 'badge-secondary'}`} style={{ fontSize: '0.68rem', padding: '2px 8px', background: item.ownership_verified ? undefined : 'rgba(255,255,255,0.05)' }}>
                          {item.ownership_verified ? 'Verified Owner' : 'Pending Verification'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Recent Medical Timeline */}
          <motion.div variants={itemVariants} className="glass-panel dashboard-card">
            <div className="card-header" style={{ marginBottom: '1rem' }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Clock size={20} className="icon-accent" /> Recent Medical Timeline</h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', padding: '0.5rem 1rem 1.5rem 1rem' }}>
              {appointments.filter(a => a.status === 'Completed').length === 0 ? (
                <p style={{ color: 'var(--text-tertiary)', fontSize: '0.8rem', textAlign: 'center', margin: '1rem 0' }}>No recent completed clinical encounters.</p>
              ) : (
                appointments.filter(a => a.status === 'Completed').slice(0, 4).map(appt => {
                  const name = appt.pet_detail?.name || appt.livestock_detail?.name || 'Animal';
                  return (
                    <div key={appt.id} style={{ display: 'flex', gap: '12px', padding: '12px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(74, 222, 128, 0.1)', color: '#4ade80', flexShrink: 0 }}>
                        <CheckCircle size={18} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.88rem', color: '#fff' }}>Clinical Visit: {name}</h4>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>{new Date(appt.date).toLocaleDateString()}</span>
                        </div>
                        <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                          Attending Vet: Dr. {appt.vet_name}
                        </p>
                        <p style={{ margin: '4px 0 0 0', fontSize: '0.75rem', color: 'var(--text-tertiary)', fontStyle: 'italic', background: 'rgba(0,0,0,0.15)', padding: '6px 10px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.02)' }}>
                          Reason: {appt.reason || 'Routine Checkup'}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>

        <div className="dashboard-sidebar">
          {/* Adoptions */}
          <motion.div variants={itemVariants} className="glass-panel dashboard-card">
            <div className="card-header">
              <h2><Clock size={20} className="icon-accent" /> Adoption Status</h2>
              {applications.some(a => a.status === 'Cancelled' || a.status === 'Rejected' || a.status === 'Accepted') && (
                <button onClick={handleClearFinishedApps} className="btn btn-secondary btn-sm" style={{ fontSize: '0.65rem', padding: '0.2rem 0.6rem' }}>Clear Finished</button>
              )}
            </div>
            <div className="adoption-status-list" style={{ padding: '1rem', minHeight: '100px' }}>
              {applications.length > 0 ? (
                applications.map(app => (
                  <div key={app.id} className="status-item" style={{ marginBottom: '1rem', paddingBottom: '0.8rem', borderBottom: '1px solid rgba(45, 37, 34, 0.06)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 'bold' }}>{app.animal_detail?.name || 'Animal'}</span>
                      <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                        <span className={`badge ${app.status === 'Approved' ? 'badge-success' : app.status === 'Rejected' ? 'badge-danger' : app.status === 'Cancelled' ? 'badge-secondary' : app.status === 'Interview Scheduled' ? 'badge-primary' : 'badge-primary'}`} style={{ fontSize: '0.7rem', background: app.status === 'Interview Scheduled' ? (app.applicant_confirmed ? 'var(--success)' : 'var(--warning)') : undefined, color: app.status === 'Interview Scheduled' ? 'white' : undefined }}>
                          {app.status === 'Interview Scheduled' ? (app.applicant_confirmed ? 'Interview Confirmed' : 'Interview Scheduled') : app.status}
                        </span>
                        {(app.status === 'Pending' || app.status === 'Under Review') && (
                          <button onClick={() => handleCancelAdoption(app.id)} className="action-btn" style={{ color: 'var(--text-tertiary)', padding: '2px' }} title="Cancel Application"><X size={14} /></button>
                        )}
                        {(app.status === 'Cancelled' || app.status === 'Rejected' || app.status === 'Accepted') && (
                          <button onClick={() => handleClearSingleApp(app.id)} className="action-btn" style={{ color: 'var(--text-tertiary)', padding: '2px' }} title="Clear Record"><X size={14} /></button>
                        )}
                      </div>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '4px 0 0' }}>Applied on: {new Date(app.timestamp).toLocaleDateString()}</p>
                    
                    {/* Adoption Progress Step Indicator */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '12px 0 8px 0', fontSize: '0.62rem', color: 'var(--text-tertiary)', position: 'relative', padding: '0 4px' }}>
                      <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: '2px', background: 'rgba(255,255,255,0.06)', zIndex: 1, transform: 'translateY(-50%)' }}></div>
                      <div style={{ position: 'absolute', top: '50%', left: 0, width: app.status === 'Accepted' ? '100%' : app.status === 'Approved' ? '75%' : app.status === 'Interview Scheduled' ? '50%' : app.status === 'Under Review' ? '25%' : '0%', height: '2px', background: 'var(--success)', zIndex: 2, transform: 'translateY(-50%)', transition: 'width 0.3s ease' }}></div>
                      <span style={{ position: 'relative', zIndex: 3, background: '#131211', padding: '2px 4px', borderRadius: '4px', color: ['Pending', 'Under Review', 'Interview Scheduled', 'Approved', 'Accepted'].includes(app.status) ? 'var(--success)' : undefined, fontWeight: app.status === 'Pending' ? 'bold' : 'normal' }}>Submitted</span>
                      <span style={{ position: 'relative', zIndex: 3, background: '#131211', padding: '2px 4px', borderRadius: '4px', color: ['Under Review', 'Interview Scheduled', 'Approved', 'Accepted'].includes(app.status) ? 'var(--success)' : undefined, fontWeight: app.status === 'Under Review' ? 'bold' : 'normal' }}>Review</span>
                      <span style={{ position: 'relative', zIndex: 3, background: '#131211', padding: '2px 4px', borderRadius: '4px', color: ['Interview Scheduled', 'Approved', 'Accepted'].includes(app.status) ? 'var(--success)' : undefined, fontWeight: app.status === 'Interview Scheduled' ? 'bold' : 'normal' }}>Interview</span>
                      <span style={{ position: 'relative', zIndex: 3, background: '#131211', padding: '2px 4px', borderRadius: '4px', color: ['Approved', 'Accepted'].includes(app.status) ? 'var(--success)' : undefined, fontWeight: app.status === 'Approved' ? 'bold' : 'normal' }}>Approved</span>
                      <span style={{ position: 'relative', zIndex: 3, background: '#131211', padding: '2px 4px', borderRadius: '4px', color: app.status === 'Accepted' ? 'var(--success)' : undefined, fontWeight: app.status === 'Accepted' ? 'bold' : 'normal' }}>Adopted</span>
                    </div>
                    {app.status === 'Interview Scheduled' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.75rem', padding: '0.5rem', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255, 126, 103, 0.2)' }}>
                        <p style={{ fontSize: '0.72rem', color: 'var(--warning)', margin: 0, fontWeight: 'bold' }}>Interview Scheduled: {app.feedback || 'At Shelter Facility'}</p>
                        {app.applicant_confirmed ? (
                          <p style={{ fontSize: '0.72rem', color: 'var(--success)', margin: 0, fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: 'var(--success)' }}></span>
                            Interview Confirmed! The shelter admin has been notified.
                          </p>
                        ) : (
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button onClick={() => handleReplyInterview(app.id, 'accept')} className="btn btn-primary" style={{ flex: 1, padding: '0.4rem', fontSize: '0.75rem', background: 'var(--success)', borderColor: 'var(--success)', borderRadius: 'var(--radius-md)' }}>Accept</button>
                            <button onClick={() => handleReplyInterview(app.id, 'reject')} className="btn btn-secondary" style={{ flex: 1, padding: '0.4rem', fontSize: '0.75rem', borderColor: 'var(--danger)', color: 'var(--danger)', borderRadius: 'var(--radius-md)' }}>Reject</button>
                          </div>
                        )}
                      </div>
                    )}
                    {app.status === 'Approved' && (
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                        <button onClick={() => handleAcceptAdoption(app.id)} className="btn btn-primary" style={{ flex: 1, padding: '0.4rem', fontSize: '0.75rem', background: 'var(--success)', borderColor: 'var(--success)', borderRadius: 'var(--radius-md)' }}>Confirm</button>
                        <button onClick={() => handleRejectAdoption(app.id)} className="btn btn-secondary" style={{ flex: 1, padding: '0.4rem', fontSize: '0.75rem', borderColor: 'var(--danger)', color: 'var(--danger)', borderRadius: 'var(--radius-md)' }}>Decline</button>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div style={{ padding: '1rem', textAlign: 'center' }}><p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>No pending adoption applications.</p></div>
              )}
            </div>
          </motion.div>

          {/* Recent Alerts */}
          <motion.div variants={itemVariants} className="glass-panel dashboard-card">
            <div className="card-header">
              <h2><AlertTriangle size={20} className="icon-danger" /> Recent Alerts</h2>
              {alerts.filter(a => !hiddenAlertIds.includes(a.id)).some(a => a.status === 'Resolved') && (
                <button 
                  onClick={handleClearResolvedAlerts} 
                  className="btn btn-secondary btn-sm" 
                  style={{ fontSize: '0.65rem', padding: '0.2rem 0.6rem' }}
                >
                  Clear Resolved
                </button>
              )}
            </div>
            <div className="alerts-list" style={{ padding: '1rem', minHeight: '100px' }}>
              {alerts.filter(a => !hiddenAlertIds.includes(a.id)).length > 0 ? (
                alerts.filter(a => !hiddenAlertIds.includes(a.id)).map(alert => {
                  const isOwnReport = alert.reporter === user?.id;
                  return (
                    <div 
                      key={alert.id} 
                      onClick={() => setSelectedAlert(alert)}
                      className="alert-item" 
                      style={{ 
                        display: 'flex', 
                        flexDirection: 'column',
                        gap: '4px',
                        cursor: 'pointer',
                        padding: '10px', 
                        borderRadius: '8px', 
                        border: '1px solid rgba(255,255,255,0.05)', 
                        background: 'rgba(255,255,255,0.02)',
                        marginBottom: '8px',
                        transition: 'all 0.2s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
                        e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
                        e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)';
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: '700', fontSize: '0.85rem', color: '#fff' }}>
                          {alert.animal_description.split(':')[0] || 'SOS Alert'}
                        </span>
                        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                          <span className={`badge ${alert.status === 'Resolved' ? 'badge-success' : alert.status === 'Accepted' ? 'badge-warning' : 'badge-danger'}`} style={{ fontSize: '0.65rem' }}>
                            {alert.status}
                          </span>
                          <button 
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              handleHideAlert(alert.id); 
                            }} 
                            className="action-btn" 
                            style={{ color: 'var(--text-tertiary)', padding: '2px', display: 'flex', alignItems: 'center', justifyContent: 'center' }} 
                            title="Clear Alert"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      </div>
                      <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', margin: 0 }}>
                        {alert.animal_description.substring(alert.animal_description.indexOf(':') + 1 || 0).trim() || alert.animal_description}
                      </p>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                        <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.4)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                          <MapPin size={10} style={{ color: 'var(--danger)' }} /> {alert.location}
                        </span>
                        {isOwnReport && (
                          <span style={{ fontSize: '0.68rem', color: 'var(--accent)', fontWeight: 'bold' }}>
                            My Report
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div style={{ padding: '2rem 1rem', textAlign: 'center' }}>
                  <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.85rem', margin: 0 }}>No active alerts in your zone.</p>
                </div>
              )}
            </div>
          </motion.div>

          {/* SOS Status Widget */}
          <motion.div variants={itemVariants} className="glass-panel dashboard-card">
            <div className="card-header">
              <h2><AlertTriangle size={20} className="icon-danger" /> My SOS Reports</h2>
            </div>
            <div style={{ padding: '0.5rem 1rem 1rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {alerts.filter(a => a.reporter === user?.id).length === 0 ? (
                <p style={{ color: 'var(--text-tertiary)', fontSize: '0.8rem', textAlign: 'center', margin: '1rem 0' }}>You haven't submitted any SOS reports.</p>
              ) : (
                alerts.filter(a => a.reporter === user?.id).map(sos => (
                  <div key={sos.id} onClick={() => setSelectedAlert(sos)} style={{ cursor: 'pointer', padding: '10px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 'bold', fontSize: '0.8rem', color: '#fff' }}>SOS #{sos.id} - {sos.alert_type === 'rescue' ? 'Rescue' : 'Disease'}</span>
                      <span className={`badge ${sos.status === 'Resolved' ? 'badge-success' : sos.status === 'Accepted' ? 'badge-warning' : 'badge-danger'}`} style={{ fontSize: '0.65rem', padding: '2px 6px' }}>
                        {sos.status}
                      </span>
                    </div>
                    <p style={{ margin: '4px 0 0 0', fontSize: '0.75rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sos.animal_description}</p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '0.65rem', color: 'var(--text-tertiary)' }}>
                      <span>📍 {sos.location}</span>
                      <span>📅 {new Date(sos.timestamp).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>

          {/* Emergency Contacts Widget */}
          <motion.div variants={itemVariants} className="glass-panel dashboard-card">
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Phone size={20} className="icon-accent" /> Emergency Contacts</h2>
              <button onClick={() => setShowAddContactModal(true)} className="btn btn-secondary" style={{ fontSize: '0.65rem', padding: '0.2rem 0.6rem' }}>
                <Plus size={12} style={{ marginRight: '2px' }} /> Add
              </button>
            </div>
            <div style={{ padding: '0.5rem 1rem 1rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {emergencyContacts.length === 0 ? (
                <p style={{ color: 'var(--text-tertiary)', fontSize: '0.8rem', textAlign: 'center', margin: '0.5rem 0' }}>No emergency contacts registered.</p>
              ) : (
                emergencyContacts.map(contact => (
                  <div key={contact.id} style={{ padding: '10px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)', fontSize: '0.8rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', color: '#fff', marginBottom: '4px' }}>
                      <span>{contact.name}</span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--secondary)' }}>{contact.relationship}</span>
                    </div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                      📞 {contact.phone_number} {contact.email && ` • 📧 ${contact.email}`}
                    </div>
                    {contact.address && (
                      <div style={{ color: 'var(--text-tertiary)', fontSize: '0.7rem', marginTop: '2px' }}>
                        📍 {contact.address}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Selected Alert Live tracking Modal */}
      {selectedAlert && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.85)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000,
          backdropFilter: 'blur(8px)',
        }}>
          <div style={{
            background: 'linear-gradient(135deg, #18181b, #09090b)',
            border: '1px solid rgba(255,255,255,0.1)',
            width: '90%',
            maxWidth: '550px',
            borderRadius: '16px',
            padding: '24px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
            maxHeight: '85vh',
            overflowY: 'auto',
            position: 'relative'
          }}>
            <button 
              onClick={() => setSelectedAlert(null)}
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                background: 'none',
                border: 'none',
                color: 'rgba(255,255,255,0.4)',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '50%',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => e.currentTarget.style.color = '#fff'}
              onMouseLeave={(e) => e.currentTarget.style.color = 'rgba(255,255,255,0.4)'}
            >
              <X size={20} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <span className={`badge ${selectedAlert.status === 'Resolved' ? 'badge-success' : selectedAlert.status === 'Accepted' ? 'badge-warning' : 'badge-danger'}`} style={{ fontSize: '0.75rem', padding: '4px 8px' }}>
                {selectedAlert.status}
              </span>
              <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem' }}>
                • SOS #{selectedAlert.id}
              </span>
            </div>

            <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#fff', marginBottom: '8px', lineHeight: '1.2' }}>
              {selectedAlert.animal_description}
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '24px', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)' }}>
                <MapPin size={14} style={{ color: 'var(--danger)' }} />
                <span><strong>Location:</strong> {selectedAlert.location}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)' }}>
                <Clock size={14} style={{ color: 'var(--accent)' }} />
                <span><strong>Reported on:</strong> {new Date(selectedAlert.timestamp).toLocaleString()}</span>
              </div>
              {selectedAlert.assigned_shelter_name && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)' }}>
                  <Building size={14} style={{ color: '#10b981' }} />
                  <span><strong>Assigned Responder:</strong> {selectedAlert.assigned_shelter_name}</span>
                </div>
              )}
            </div>

            <h4 style={{ fontSize: '0.85rem', fontWeight: '900', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', tracking: '0.05em', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Activity size={16} style={{ color: 'var(--accent)' }} /> Live Rescue Progress Tracker
            </h4>

            {/* Timeline */}
            <div style={{ borderLeft: '2px solid rgba(255,255,255,0.08)', marginLeft: '8px', paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '20px', textAlign: 'left' }}>
              {selectedAlert.rescue_updates && selectedAlert.rescue_updates.length > 0 ? (
                selectedAlert.rescue_updates.map((update, uIdx) => (
                  <div key={update.id || uIdx} style={{ position: 'relative' }}>
                    <div style={{
                      position: 'absolute',
                      left: '-26px',
                      top: '4px',
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--accent)',
                      border: '2px solid #000',
                      boxShadow: '0 0 8px var(--accent)',
                    }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--accent)', background: 'rgba(139,92,246,0.1)', padding: '2px 6px', borderRadius: '4px', border: '1px solid rgba(139,92,246,0.2)' }}>
                        {update.status}
                      </span>
                      <span style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.3)' }}>
                        {new Date(update.timestamp).toLocaleString()}
                      </span>
                    </div>
                    {update.details && (
                      <p style={{ margin: '6px 0 0 0', fontSize: '0.82rem', color: 'rgba(255,255,255,0.7)', lineHeight: '1.4', background: 'rgba(0,0,0,0.2)', padding: '8px 12px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.03)' }}>
                        {update.details}
                      </p>
                    )}
                    <span style={{ display: 'block', fontSize: '0.65rem', color: 'rgba(255,255,255,0.4)', marginTop: '4px', textTransform: 'uppercase', fontWeight: 'bold' }}>
                      Logged by {update.author_name} ({update.author_role})
                    </span>
                  </div>
                ))
              ) : (
                <div style={{ position: 'relative', paddingLeft: '8px' }}>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'rgba(255,255,255,0.4)', fontStyle: 'italic' }}>
                    {selectedAlert.status === 'Pending' 
                      ? 'SOS broadcasted to nearby shelters. Awaiting shelter acceptance...'
                      : 'Mission accepted. Responder is preparing dispatch details...'}
                  </p>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '32px' }}>
              <button 
                onClick={() => setSelectedAlert(null)}
                className="btn btn-secondary"
                style={{ padding: '8px 20px', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 'bold' }}
              >
                Close Tracking
              </button>
            </div>
          </div>
        </div>
      )}

      {showLocationModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95), rgba(30, 41, 59, 0.95))',
            border: '1px solid rgba(255,255,255,0.1)',
            padding: '2rem',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '450px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
            position: 'relative'
          }}>
            <button 
              onClick={() => setShowLocationModal(false)}
              style={{
                position: 'absolute', top: '16px', right: '16px',
                background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.4)',
                cursor: 'pointer', transition: 'color 0.2s'
              }}
              onMouseEnter={(e) => e.currentTarget.style.color = '#fff'}
              onMouseLeave={(e) => e.currentTarget.style.color = 'rgba(255,255,255,0.4)'}
            >
              <X size={20} />
            </button>

            <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#fff', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🌐 Update Profile Geolocation
            </h3>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem', marginBottom: '20px' }}>
              Your coordinate markers are integrated into the civic surveillance and disease alert architecture, allowing for automated, zone-based public health notifications.
            </p>

            {locationError && (
              <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#ef4444', padding: '10px', borderRadius: '8px', fontSize: '0.8rem', marginBottom: '16px' }}>
                ⚠️ {locationError}
              </div>
            )}

            <form onSubmit={handleUpdateLocation} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'rgba(255,255,255,0.8)' }}>Latitude</label>
                <div style={{ display: 'flex', alignItems: 'center', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', padding: '0px 12px' }}>
                  <MapPin size={15} style={{ color: 'rgba(255,255,255,0.4)', marginRight: '8px' }} />
                  <input 
                    type="number" 
                    step="any" 
                    value={editLatitude}
                    onChange={(e) => setEditLatitude(e.target.value)}
                    style={{ background: 'transparent', border: 'none', color: '#fff', outline: 'none', width: '100%', padding: '10px 0', fontSize: '0.9rem' }}
                    placeholder="e.g. 8.8932"
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'rgba(255,255,255,0.8)' }}>Longitude</label>
                <div style={{ display: 'flex', alignItems: 'center', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', padding: '0px 12px' }}>
                  <MapPin size={15} style={{ color: 'rgba(255,255,255,0.4)', marginRight: '8px' }} />
                  <input 
                    type="number" 
                    step="any" 
                    value={editLongitude}
                    onChange={(e) => setEditLongitude(e.target.value)}
                    style={{ background: 'transparent', border: 'none', color: '#fff', outline: 'none', width: '100%', padding: '10px 0', fontSize: '0.9rem' }}
                    placeholder="e.g. 76.6141"
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button 
                  type="button" 
                  onClick={detectUserLocation}
                  style={{
                    flex: 1,
                    background: 'rgba(34, 211, 238, 0.1)',
                    border: '1px solid rgba(34, 211, 238, 0.3)',
                    color: '#22d3ee',
                    padding: '10px',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    transition: 'background 0.2s'
                  }}
                  onMouseEnter={(e) => e.target.style.background = 'rgba(34, 211, 238, 0.2)'}
                  onMouseLeave={(e) => e.target.style.background = 'rgba(34, 211, 238, 0.1)'}
                >
                  <MapPin size={14} /> Detect Location
                </button>
                <button 
                  type="submit" 
                  disabled={savingLocation}
                  style={{
                    flex: 1,
                    background: 'var(--primary)',
                    color: '#fff',
                    border: 'none',
                    padding: '10px',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    transition: 'opacity 0.2s'
                  }}
                >
                  {savingLocation ? "Saving..." : "Save Location"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Emergency Contact Modal */}
      {showAddContactModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          zIndex: 1000
        }}>
          <div className="glass-panel" style={{
            padding: '2rem',
            width: '100%',
            maxWidth: '450px',
            position: 'relative',
            background: 'var(--glass-bg)',
            border: '1px solid var(--glass-border)',
          }}>
            <button 
              onClick={() => setShowAddContactModal(false)}
              style={{
                position: 'absolute', top: '16px', right: '16px',
                background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.4)',
                cursor: 'pointer'
              }}
            >
              <X size={20} />
            </button>

            <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#fff', marginBottom: '1.5rem' }}>
              📞 Add Emergency Contact
            </h3>

            <form onSubmit={handleAddContact} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Name</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={contactForm.name}
                  onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                  style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '10px', borderRadius: '8px' }}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Relationship (e.g. Vet, Clinic, Neighbor)</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={contactForm.relationship}
                  onChange={(e) => setContactForm({ ...contactForm, relationship: e.target.value })}
                  style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '10px', borderRadius: '8px' }}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Phone Number</label>
                <input 
                  type="tel" 
                  className="form-control" 
                  value={contactForm.phone_number}
                  onChange={(e) => setContactForm({ ...contactForm, phone_number: e.target.value })}
                  style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '10px', borderRadius: '8px' }}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Email (Optional)</label>
                <input 
                  type="email" 
                  className="form-control" 
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '10px', borderRadius: '8px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Address (Optional)</label>
                <textarea 
                  className="form-control" 
                  rows="2"
                  value={contactForm.address}
                  onChange={(e) => setContactForm({ ...contactForm, address: e.target.value })}
                  style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '10px', borderRadius: '8px', resize: 'none' }}
                />
              </div>

              <button 
                type="submit" 
                className="btn btn-primary" 
                style={{ marginTop: '10px', padding: '12px' }}
                disabled={submittingContact}
              >
                {submittingContact ? "Adding..." : "Add Emergency Contact"}
              </button>
            </form>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default Dashboard;
