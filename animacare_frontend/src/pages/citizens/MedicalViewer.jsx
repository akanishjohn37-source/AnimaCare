import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Download, ShieldCheck, Activity, Image as ImageIcon, Plus, Syringe, 
  User as UserIcon, X, FileText, Clock, Trash2, Heart, Shield,
  Calendar, DollarSign, UploadCloud, Edit2, CheckCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './MedicalViewer.css';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const MedicalViewer = () => {
  const { petId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const initialType = queryParams.get('type') || 'pet';

  const { authFetch, user } = useAuth();

  const [pets, setPets] = useState([]);
  const [livestocks, setLivestocks] = useState([]);
  const [activeTab, setActiveTab] = useState(initialType);
  const [subTab, setSubTab] = useState('clinical'); // clinical, profile, medications, growth_gallery
  const [selectedPetData, setSelectedPetData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [activeConsultation, setActiveConsultation] = useState(null);

  // Additional feature states
  const [insuranceData, setInsuranceData] = useState(null);
  const [galleryData, setGalleryData] = useState([]);
  const [medications, setMedications] = useState([]);
  const [microchipInput, setMicrochipInput] = useState('');
  const [isEditingMicrochip, setIsEditingMicrochip] = useState(false);
  const [isSavingMicrochip, setIsSavingMicrochip] = useState(false);

  // Forms state
  const [insuranceForm, setInsuranceForm] = useState({ provider: '', policy_number: '', coverage_details: '', start_date: '', end_date: '' });
  const [submittingInsurance, setSubmittingInsurance] = useState(false);
  
  const [medicationForm, setMedicationForm] = useState({ medication_name: '', dosage: '', frequency: 'Daily', start_date: '', end_date: '', time: '', notes: '' });
  const [submittingMedication, setSubmittingMedication] = useState(false);

  const [weightForm, setWeightForm] = useState({ date: new Date().toISOString().split('T')[0], weight: '' });
  const [submittingWeight, setSubmittingWeight] = useState(false);

  const [galleryCaption, setGalleryCaption] = useState('');
  const [dragOver, setDragOver] = useState(false);

  // Owner self-report state
  const [showModal, setShowModal] = useState(false);
  const [reportForm, setReportForm] = useState({ title: '', date: '', description: '' });

  useEffect(() => {
    Promise.all([
      authFetch('http://localhost:8000/api/citizens/pets/'),
      authFetch('http://localhost:8000/api/citizens/livestocks/')
    ])
      .then(async ([petsRes, lsRes]) => {
        let pData = [];
        let lData = [];
        if (petsRes.ok) { const d = await petsRes.json(); pData = d.results || (Array.isArray(d) ? d : []); }
        if (lsRes.ok) { const d = await lsRes.json(); lData = d.results || (Array.isArray(d) ? d : []); }

        const livestockIds = new Set(lData.map(l => l.id));
        const justPets = pData.filter(p => !livestockIds.has(p.id));

        setPets(justPets);
        setLivestocks(lData);

        const allAnimals = activeTab === 'livestock' ? lData : justPets;

        if (allAnimals.length > 0) {
          const activePetId = (petId && petId !== 'all') ? petId : allAnimals[0].id;
          fetchMedicalReport(activePetId);
        } else {
          setIsLoading(false);
        }
      })
      .catch(err => {
        console.error(err);
        setIsLoading(false);
      });
  }, [petId, activeTab, authFetch]);

  const currentPet = selectedPetData?.pet;
  const activeList = activeTab === 'livestock' ? livestocks : pets;

  // Fetch sub-tab data when active pet changes
  useEffect(() => {
    if (!currentPet?.id) return;
    setMicrochipInput(currentPet.microchip_info || '');
    setIsEditingMicrochip(false);
    
    // Fetch Insurance
    authFetch(`http://localhost:8000/api/citizens/insurance/?${activeTab === 'livestock' ? 'livestock' : 'pet'}=${currentPet.id}`)
      .then(res => res.json())
      .then(data => {
        const list = data.results || (Array.isArray(data) ? data : []);
        setInsuranceData(list.length > 0 ? list[0] : null);
      })
      .catch(console.error);

    // Fetch Medications
    authFetch(`http://localhost:8000/api/citizens/medications/?${activeTab === 'livestock' ? 'livestock' : 'pet'}=${currentPet.id}`)
      .then(res => res.json())
      .then(data => {
        setMedications(data.results || (Array.isArray(data) ? data : []));
      })
      .catch(console.error);

    // Fetch Gallery
    authFetch(`http://localhost:8000/api/citizens/gallery/?${activeTab === 'livestock' ? 'livestock' : 'pet'}=${currentPet.id}`)
      .then(res => res.json())
      .then(data => {
        setGalleryData(data.results || (Array.isArray(data) ? data : []));
      })
      .catch(console.error);

  }, [currentPet?.id, activeTab]);

  const fetchMedicalReport = async (id, type = activeTab) => {
    setIsLoading(true);
    try {
      const endpoint = type === 'livestock' ? 'livestocks' : 'pets';
      const res = await authFetch(`http://localhost:8000/api/citizens/${endpoint}/${id}/medical_report/`);
      if (res.ok) {
        const data = await res.json();
        setSelectedPetData(data);
        if (data.medical_history && data.medical_history.length > 0) {
          setActiveConsultation(data.medical_history[0]);
        } else {
          setActiveConsultation(null);
        }
      }
    } catch (err) {
      console.error("Medical Report Fetch Error", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddSelfReport = async (e) => {
    e.preventDefault();
    if (!selectedPetData) return;
    try {
      const isLivestock = activeTab === 'livestock';
      const body = {
        title: reportForm.title,
        date: reportForm.date,
        description: reportForm.description
      };
      if (isLivestock) {
        body.livestock = selectedPetData.pet.id;
      } else {
        body.pet = selectedPetData.pet.id;
      }

      const res = await authFetch('http://localhost:8000/api/clinical/self-reports/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        fetchMedicalReport(selectedPetData.pet.id, activeTab);
        setShowModal(false);
        setReportForm({ title: '', date: '', description: '' });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const deleteSelfReport = async (reportId) => {
    if (!window.confirm("Are you sure you want to delete this self-reported detail?")) return;
    try {
      const res = await authFetch(`http://localhost:8000/api/clinical/self-reports/${reportId}/`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setSelectedPetData(prev => ({
          ...prev,
          self_reports: prev.self_reports.filter(r => r.id !== reportId)
        }));
      } else {
        alert("Failed to delete self-report.");
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting self-report.");
    }
  };

  const deleteConsultation = async (logId) => {
    if (!window.confirm("Are you sure you want to delete this old consultation record?")) return;
    setIsDeleting(true);
    try {
      const res = await authFetch(`http://localhost:8000/api/clinical/consultations/${logId}/`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setSelectedPetData(prev => ({
          ...prev,
          medical_history: prev.medical_history.filter(log => log.id !== logId)
        }));
      } else {
        alert("Failed to delete record.");
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting record.");
    } finally {
      setIsDeleting(false);
    }
  };

  // Profile enhancement functions
  const handleSaveMicrochip = async () => {
    if (!currentPet) return;
    setIsSavingMicrochip(true);
    try {
      const endpoint = activeTab === 'livestock' ? 'livestocks' : 'pets';
      const res = await authFetch(`http://localhost:8000/api/citizens/${endpoint}/${currentPet.id}/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ microchip_info: microchipInput })
      });
      if (res.ok) {
        const updated = await res.json();
        setSelectedPetData(prev => ({
          ...prev,
          pet: { ...prev.pet, microchip_info: updated.microchip_info }
        }));
        setIsEditingMicrochip(false);
      } else {
        alert('Failed to update microchip info.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingMicrochip(false);
    }
  };

  const handleRegisterInsurance = async (e) => {
    e.preventDefault();
    if (!currentPet) return;
    setSubmittingInsurance(true);
    try {
      const body = {
        provider: insuranceForm.provider,
        policy_number: insuranceForm.policy_number,
        coverage_details: insuranceForm.coverage_details,
        start_date: insuranceForm.start_date || null,
        end_date: insuranceForm.end_date || null
      };
      if (activeTab === 'livestock') {
        body.livestock = currentPet.id;
      } else {
        body.pet = currentPet.id;
      }

      const res = await authFetch('http://localhost:8000/api/citizens/insurance/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        const data = await res.json();
        setInsuranceData(data);
        setInsuranceForm({ provider: '', policy_number: '', coverage_details: '', start_date: '', end_date: '' });
      } else {
        alert('Failed to register insurance.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingInsurance(false);
    }
  };

  const handleDeleteInsurance = async () => {
    if (!insuranceData) return;
    if (!window.confirm("Are you sure you want to remove this insurance policy?")) return;
    try {
      const res = await authFetch(`http://localhost:8000/api/citizens/insurance/${insuranceData.id}/`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setInsuranceData(null);
      } else {
        alert('Failed to remove insurance policy.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleRegisterMedication = async (e) => {
    e.preventDefault();
    if (!currentPet) return;
    setSubmittingMedication(true);
    try {
      const body = {
        medication_name: medicationForm.medication_name,
        dosage: medicationForm.dosage,
        frequency: medicationForm.frequency,
        start_date: medicationForm.start_date,
        end_date: medicationForm.end_date,
        time: medicationForm.time || null,
        notes: medicationForm.notes
      };
      if (activeTab === 'livestock') {
        body.livestock = currentPet.id;
      } else {
        body.pet = currentPet.id;
      }

      const res = await authFetch('http://localhost:8000/api/citizens/medications/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        const data = await res.json();
        setMedications(prev => [data, ...prev]);
        setMedicationForm({ medication_name: '', dosage: '', frequency: 'Daily', start_date: '', end_date: '', time: '', notes: '' });
      } else {
        alert('Failed to schedule medication.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingMedication(false);
    }
  };

  const handleDeleteMedication = async (medId) => {
    if (!window.confirm("Are you sure you want to remove this medication schedule?")) return;
    try {
      const res = await authFetch(`http://localhost:8000/api/citizens/medications/${medId}/`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setMedications(prev => prev.filter(m => m.id !== medId));
      } else {
        alert('Failed to remove medication schedule.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddWeightRecord = async (e) => {
    e.preventDefault();
    if (!currentPet) return;
    setSubmittingWeight(true);
    try {
      const newRecord = {
        date: weightForm.date,
        weight: parseFloat(weightForm.weight)
      };
      const updatedHistory = [...(currentPet.growth_weight_history || []), newRecord].sort(
        (a, b) => new Date(a.date) - new Date(b.date)
      );

      const endpoint = activeTab === 'livestock' ? 'livestocks' : 'pets';
      const res = await authFetch(`http://localhost:8000/api/citizens/${endpoint}/${currentPet.id}/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ growth_weight_history: updatedHistory })
      });
      if (res.ok) {
        const updated = await res.json();
        setSelectedPetData(prev => ({
          ...prev,
          pet: { ...prev.pet, growth_weight_history: updated.growth_weight_history }
        }));
        setWeightForm({ date: new Date().toISOString().split('T')[0], weight: '' });
      } else {
        alert('Failed to add weight record.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingWeight(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      uploadGalleryFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files[0]) {
      uploadGalleryFile(e.target.files[0]);
    }
  };

  const uploadGalleryFile = (file) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onloadend = async () => {
      const base64Data = reader.result;
      try {
        const body = {
          image_url: base64Data,
          caption: galleryCaption || 'Pet Picture'
        };
        if (activeTab === 'livestock') {
          body.livestock = currentPet.id;
        } else {
          body.pet = currentPet.id;
        }
        const res = await authFetch('http://localhost:8000/api/citizens/gallery/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        if (res.ok) {
          const newImg = await res.json();
          setGalleryData(prev => [newImg, ...prev]);
          setGalleryCaption('');
        } else {
          alert('Failed to upload image.');
        }
      } catch (err) {
        console.error(err);
      }
    };
  };

  const handleDeleteGalleryItem = async (imgId) => {
    if (!window.confirm("Are you sure you want to remove this photo?")) return;
    try {
      const res = await authFetch(`http://localhost:8000/api/citizens/gallery/${imgId}/`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setGalleryData(prev => prev.filter(img => img.id !== imgId));
      } else {
        alert('Failed to delete image.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (isLoading && !selectedPetData) {
    return <div style={{ color: 'white', padding: '2rem', textAlign: 'center' }}>Loading Medical Records...</div>;
  }

  if (pets.length === 0 && livestocks.length === 0) {
    return (
      <div style={{ color: 'white', padding: '3rem', textAlign: 'center' }}>
        <h2>No Animals Found</h2>
        <p>You haven't added any pets or livestocks yet. Register an animal to view their medical records.</p>
      </div>
    );
  }

  // QR Code generator config
  const passportUrl = `${window.location.origin}/medical/${currentPet?.id}?type=${activeTab}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(passportUrl)}`;

  const handleDownloadQR = async () => {
    try {
      const response = await fetch(qrCodeUrl);
      const blob = await response.blob();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${currentPet.name}_QR_Passport.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      window.open(qrCodeUrl, '_blank');
    }
  };

  // Weight history sorting & config
  const sortedWeightHistory = [...(currentPet?.growth_weight_history || [])].sort(
    (a, b) => new Date(a.date) - new Date(b.date)
  );

  const chartData = {
    labels: sortedWeightHistory.map(h => new Date(h.date).toLocaleDateString()),
    datasets: [
      {
        label: 'Weight (kg)',
        data: sortedWeightHistory.map(h => h.weight),
        fill: true,
        backgroundColor: 'rgba(32, 211, 238, 0.1)',
        borderColor: activeTab === 'livestock' ? '#207dff' : '#00bd56',
        pointBackgroundColor: activeTab === 'livestock' ? '#207dff' : '#00bd56',
        pointBorderColor: '#fff',
        pointHoverBackgroundColor: '#fff',
        pointHoverBorderColor: activeTab === 'livestock' ? '#207dff' : '#00bd56',
        tension: 0.4
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: {
        grid: {
          color: 'rgba(255,255,255,0.05)'
        },
        ticks: {
          color: 'rgba(255,255,255,0.6)'
        }
      },
      x: {
        grid: {
          color: 'rgba(255,255,255,0.05)'
        },
        ticks: {
          color: 'rgba(255,255,255,0.6)'
        }
      }
    },
    plugins: {
      legend: {
        labels: {
          color: 'rgba(255,255,255,0.8)'
        }
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="medical-container"
    >
      <div className="print-only document-header">
        <div className="header-top">
          <div className="brand"><span className="brand-icon">AnimaCare</span></div>
          <div className="document-info">
            <p>Official Medical Record</p>
            <p>Generated: {new Date().toLocaleDateString()}</p>
          </div>
        </div>
        <div className="header-divider"></div>
      </div>

      {/* Tabs */}
      <div className="no-print" style={{ display: 'flex', gap: '2rem', borderBottom: '1px solid rgba(0,0,0,0.1)', marginBottom: '1.5rem' }}>
        <h2
          onClick={() => { setActiveTab('pet'); navigate('/medical/all?type=pet', { replace: true }); }}
          style={{
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem',
            paddingBottom: '0.5rem', borderBottom: activeTab === 'pet' ? '2px solid #00bd56' : '2px solid transparent',
            opacity: activeTab === 'pet' ? 1 : 0.4, transition: 'all 0.3s ease'
          }}
        >
          <Heart size={20} className={activeTab === 'pet' ? "icon-accent" : ""} /> Pets Record
        </h2>
        <h2
          onClick={() => { setActiveTab('livestock'); navigate('/medical/all?type=livestock', { replace: true }); }}
          style={{
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem',
            paddingBottom: '0.5rem', borderBottom: activeTab === 'livestock' ? '2px solid #207dff' : '2px solid transparent',
            opacity: activeTab === 'livestock' ? 1 : 0.4, transition: 'all 0.3s ease'
          }}
        >
          <Shield size={20} style={{ color: activeTab === 'livestock' ? '#207dff' : 'inherit' }} /> Livestocks Record
        </h2>
      </div>

      {/* Animal Selector */}
      <div className="no-print" style={{ display: 'flex', gap: '1rem', overflowX: 'auto', marginBottom: '2rem', paddingBottom: '1rem' }}>
        {activeList.map(p => (
          <div
            key={p.id}
            onClick={() => navigate(`/medical/${p.id}?type=${activeTab}`)}
            style={{
              padding: '0.5rem 1.5rem', borderRadius: '20px', cursor: 'pointer',
              background: currentPet?.id === p.id ? (activeTab === 'livestock' ? '#207dff' : '#00bd56') : 'rgba(0,0,0,0.05)',
              color: 'white', whiteSpace: 'nowrap', fontWeight: currentPet?.id === p.id ? 'bold' : 'normal'
            }}>
            {p.name}
          </div>
        ))}
        {activeList.length === 0 && (
          <div style={{ color: 'rgba(0,0,0,0.4)', fontStyle: 'italic', padding: '0.5rem 0' }}>
            No {activeTab}s registered.
          </div>
        )}
      </div>

      {selectedPetData && activeList.some(p => p.id === selectedPetData.pet.id) && (
        <>
          <div className="medical-header glass-panel">
            <div className="pet-identity">
              <img src={currentPet.media_url || "https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=150&h=150&fit=crop"} alt={currentPet.name} className="profile-img-lg" />
              <div>
                <h1 className="page-title">{currentPet.name}'s Medical History</h1>
                <div className="auth-badge">
                  <ShieldCheck size={16} /> Authenticated Veterinary Record
                </div>
              </div>
            </div>
            <button className="btn btn-secondary no-print" onClick={() => window.print()}>
              <Download size={18} /> Export PDF
            </button>
          </div>

          {/* Sub-Tab Navigation */}
          <div className="no-print" style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid rgba(255,255,255,0.08)', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            {[
              { id: 'clinical', label: 'Clinical Encounters', icon: Activity },
              { id: 'profile', label: 'Profile & Passport', icon: ShieldCheck },
              { id: 'medications', label: 'Medications', icon: Syringe },
              { id: 'growth_gallery', label: 'Growth & Gallery', icon: ImageIcon }
            ].map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setSubTab(tab.id)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    borderBottom: subTab === tab.id ? `3px solid ${activeTab === 'livestock' ? '#207dff' : '#00bd56'}` : '3px solid transparent',
                    color: subTab === tab.id ? '#fff' : 'var(--text-secondary)',
                    padding: '0.75rem 1rem',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    fontSize: '0.9rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    transition: 'all 0.3s ease'
                  }}
                >
                  <Icon size={16} />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {subTab === 'clinical' && (
            <div className="medical-grid">
              <div className="logs-section">
                {/* Doctor Records */}
                <h2 className="section-title"><Activity size={20} className="icon-accent" /> Clinical Encounters (Veterinarian)</h2>
                {selectedPetData.medical_history.length === 0 ? (
                  <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', color: 'rgba(255,255,255,0.3)', marginBottom: '2rem' }}>
                    No clinical encounters recorded yet.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '2rem' }}>
                    {selectedPetData.medical_history.map((log, index) => (
                      <div
                        key={log.id}
                        className="glass-panel log-card"
                        onClick={() => setActiveConsultation(log)}
                        style={{
                          borderLeft: activeConsultation?.id === log.id ? '4px solid #22d3ee' : '4px solid #4ade80',
                          position: 'relative',
                          cursor: 'pointer',
                          background: activeConsultation?.id === log.id ? 'rgba(34, 211, 238, 0.05)' : 'rgba(0,0,0,0.02)'
                        }}
                      >
                        <div className="log-header">
                          <h3 style={{ color: '#4ade80' }}>Clinical Consultation</h3>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <span className="log-date">{new Date(log.date).toLocaleDateString()}</span>
                            {index !== 0 && (
                              <button
                                onClick={() => deleteConsultation(log.id)}
                                disabled={isDeleting}
                                className="btn btn-secondary no-print"
                                style={{ padding: '0.2rem 0.5rem', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)' }}
                                title="Delete old record"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="log-body">
                          <p><strong>Attending Vet:</strong> Dr. {log.vet_name}</p>
                          <p><strong>Vitals:</strong> {log.vital_signs ? `Weight: ${log.vital_signs.weight}kg, Temp: ${log.vital_signs.temp}°C` : 'N/A'}</p>
                          <p style={{ marginTop: '0.5rem', lineHeight: 1.5 }}>{log.consultation_notes}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Self Reports */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <h2 className="section-title" style={{ margin: 0 }}><UserIcon size={20} className="icon-accent" /> Self-Reported Details (Owner)</h2>
                  {user.role === 'citizen' && (
                    <button className="btn btn-primary" onClick={() => setShowModal(true)} style={{ fontSize: '0.75rem', padding: '0.4rem 0.8rem' }}>
                      <Plus size={16} /> Add Report
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {selectedPetData.self_reports.map(report => (
                    <div key={report.id} className="glass-panel log-card" style={{ borderLeft: '4px solid #00bd56', position: 'relative' }}>
                      <div className="log-header">
                        <h3 style={{ color: '#fff' }}>{report.title}</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <span className="log-date">{new Date(report.date).toLocaleDateString()}</span>
                          {user.role === 'citizen' && (
                            <button
                              onClick={() => deleteSelfReport(report.id)}
                              className="btn btn-secondary no-print"
                              style={{ padding: '0.2rem 0.5rem', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)' }}
                              title="Delete self-report"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="log-body">
                        <p style={{ color: 'rgba(255,255,255,0.6)', lineHeight: 1.4 }}>{report.description}</p>
                      </div>
                    </div>
                  ))}
                  {selectedPetData.self_reports.length === 0 && (
                    <p style={{ color: 'rgba(255,255,255,0.2)', fontSize: '0.85rem' }}>No self-reported medical details.</p>
                  )}
                </div>
              </div>

              <div className="media-section">
                <h2 className="section-title"><ImageIcon size={20} className="icon-accent" /> Diagnostic Media</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {!activeConsultation ? (
                    <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', opacity: 0.5 }}>
                      <p>Select a clinical encounter to view associated media.</p>
                    </div>
                  ) : activeConsultation.media && activeConsultation.media.length > 0 ? (
                    activeConsultation.media.map(m => (
                      <div key={m.id} className="glass-panel media-card">
                        <div className="media-image-container">
                          <img src={m.media_url} alt="Diagnostic" />
                          <div className="media-overlay">
                            <button className="btn btn-primary" onClick={() => window.open(m.media_url, '_blank')}><Download size={16} /> View Full Size</button>
                          </div>
                        </div>
                        <div className="media-info">
                          <h4>{m.diagnostic_tags ? m.diagnostic_tags[0] : 'Diagnostic Scan'}</h4>
                          <p>{new Date(activeConsultation.date).toLocaleDateString()}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', opacity: 0.3 }}>
                      <ImageIcon size={32} style={{ margin: '0 auto 1rem' }} />
                      <p>No diagnostic images uploaded for this consultation.</p>
                    </div>
                  )}
                </div>

                <div className="readonly-notice glass-panel no-print" style={{ marginTop: '2rem' }}>
                  <ShieldCheck size={24} className="icon-success" />
                  <p>Clinical Records are cryptographically secured and read-only for Citizens. Modifications must be made by authorized Veterinarians.</p>
                </div>
              </div>
            </div>
          )}

          {subTab === 'profile' && (
            <div className="medical-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                {/* QR Code Passport Generator */}
                <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                  <h3 style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                    📱 Digital Passport QR Code
                  </h3>
                  <div style={{ background: '#fff', display: 'inline-block', padding: '12px', borderRadius: '12px', marginBottom: '1rem' }}>
                    <img src={qrCodeUrl} alt="Passport QR Code" style={{ display: 'block', width: '180px', height: '180px' }} />
                  </div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '1.25rem', maxWidth: '320px', margin: '0 auto 1.25rem' }}>
                    Scan QR code to quickly access {currentPet.name}'s verified medical record and vaccine passport.
                  </p>
                  <button className="btn btn-primary" onClick={handleDownloadQR} style={{ width: '100%', maxWidth: '240px', margin: '0 auto' }}>
                    <Download size={16} /> Download QR Code
                  </button>
                </div>

                {/* Microchip Info */}
                <div className="glass-panel" style={{ padding: '1.5rem' }}>
                  <h3 style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    📟 Microchip Registry
                  </h3>
                  {isEditingMicrochip ? (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={microchipInput} 
                        onChange={(e) => setMicrochipInput(e.target.value)}
                        placeholder="Enter Microchip Number"
                        style={{ flex: 1, background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px' }}
                      />
                      <button className="btn btn-primary" onClick={handleSaveMicrochip} disabled={isSavingMicrochip}>
                        {isSavingMicrochip ? 'Saving...' : 'Save'}
                      </button>
                      <button className="btn btn-secondary" onClick={() => setIsEditingMicrochip(false)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                      <div>
                        <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Registered Microchip ID</span>
                        <span style={{ fontSize: '1rem', fontWeight: 'bold', color: currentPet.microchip_info ? '#fff' : 'var(--text-tertiary)' }}>
                          {currentPet.microchip_info || 'No microchip registered'}
                        </span>
                      </div>
                      {user.role === 'citizen' && (
                        <button className="action-btn" onClick={() => { setMicrochipInput(currentPet.microchip_info || ''); setIsEditingMicrochip(true); }} title="Update Microchip">
                          <Edit2 size={16} style={{ color: 'var(--primary)' }} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div>
                {/* Insurance Status & Registration */}
                <div className="glass-panel" style={{ padding: '1.5rem' }}>
                  <h3 style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    🛡️ Medical Insurance Policy
                  </h3>
                  {insuranceData ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ background: 'rgba(255,255,255,0.02)', padding: '16px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                          <span style={{ fontWeight: 'bold', fontSize: '1rem', color: '#fff' }}>{insuranceData.provider}</span>
                          <span style={{ fontSize: '0.75rem', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', padding: '2px 8px', borderRadius: '4px', height: 'fit-content' }}>Active</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          <span><strong>Policy Number:</strong> {insuranceData.policy_number}</span>
                          <span><strong>Coverage Details:</strong> {insuranceData.coverage_details || 'N/A'}</span>
                          <span><strong>Term Dates:</strong> {insuranceData.start_date ? new Date(insuranceData.start_date).toLocaleDateString() : 'N/A'} - {insuranceData.end_date ? new Date(insuranceData.end_date).toLocaleDateString() : 'N/A'}</span>
                        </div>
                      </div>
                      {user.role === 'citizen' && (
                        <button className="btn btn-secondary" onClick={handleDeleteInsurance} style={{ alignSelf: 'flex-start', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.2)' }}>
                          <Trash2 size={14} style={{ marginRight: '6px' }} /> Remove Policy
                        </button>
                      )}
                    </div>
                  ) : (
                    <div>
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
                        Register an active insurance policy to bind claims, manage medical coverage records, and fast-track veterinary billing.
                      </p>
                      {user.role === 'citizen' ? (
                        <form onSubmit={handleRegisterInsurance} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Provider Name</label>
                            <input 
                              required 
                              type="text" 
                              className="form-control" 
                              value={insuranceForm.provider} 
                              onChange={(e) => setInsuranceForm({ ...insuranceForm, provider: e.target.value })}
                              style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px' }}
                              placeholder="e.g. PetPlan, Nationwide"
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Policy Number</label>
                            <input 
                              required 
                              type="text" 
                              className="form-control" 
                              value={insuranceForm.policy_number} 
                              onChange={(e) => setInsuranceForm({ ...insuranceForm, policy_number: e.target.value })}
                              style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px' }}
                              placeholder="e.g. PP-99381-AZ"
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Coverage / Deductibles</label>
                            <textarea 
                              className="form-control" 
                              rows="2"
                              value={insuranceForm.coverage_details} 
                              onChange={(e) => setInsuranceForm({ ...insuranceForm, coverage_details: e.target.value })}
                              style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px', resize: 'none' }}
                              placeholder="e.g. 90% accident coverage, $250 deductible"
                            />
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                            <div>
                              <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Start Date</label>
                              <input 
                                type="date" 
                                className="form-control" 
                                value={insuranceForm.start_date} 
                                onChange={(e) => setInsuranceForm({ ...insuranceForm, start_date: e.target.value })}
                                style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px', colorScheme: 'dark' }}
                              />
                            </div>
                            <div>
                              <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>End Date</label>
                              <input 
                                type="date" 
                                className="form-control" 
                                value={insuranceForm.end_date} 
                                onChange={(e) => setInsuranceForm({ ...insuranceForm, end_date: e.target.value })}
                                style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px', colorScheme: 'dark' }}
                              />
                            </div>
                          </div>
                          <button type="submit" className="btn btn-primary" style={{ marginTop: '10px' }} disabled={submittingInsurance}>
                            {submittingInsurance ? 'Registering...' : 'Register Policy'}
                          </button>
                        </form>
                      ) : (
                        <p style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', fontSize: '0.8rem' }}>Only the registered owner can submit insurance policy details.</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {subTab === 'medications' && (
            <div className="medical-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div>
                {/* Active medication schedules */}
                <h2 className="section-title"><Syringe size={20} className="icon-accent" /> Active Schedules</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {medications.length === 0 ? (
                    <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', color: 'rgba(255,255,255,0.3)' }}>
                      No active medication schedules logged.
                    </div>
                  ) : (
                    medications.map(med => (
                      <div key={med.id} className="glass-panel" style={{ padding: '1.25rem', borderLeft: '4px solid var(--primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <h4 style={{ color: '#fff', fontSize: '0.95rem', fontWeight: 'bold', margin: '0 0 6px 0' }}>{med.medication_name}</h4>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <span><strong>Dosage & Route:</strong> {med.dosage}</span>
                            <span><strong>Frequency:</strong> {med.frequency} {med.time && `at ${med.time}`}</span>
                            <span><strong>Duration:</strong> {new Date(med.start_date).toLocaleDateString()} - {new Date(med.end_date).toLocaleDateString()}</span>
                            {med.notes && <span style={{ fontStyle: 'italic', fontSize: '0.75rem', marginTop: '4px', background: 'rgba(0,0,0,0.1)', padding: '4px 8px', borderRadius: '4px' }}>Note: {med.notes}</span>}
                          </div>
                        </div>
                        {user.role === 'citizen' && (
                          <button className="action-btn" onClick={() => handleDeleteMedication(med.id)} style={{ color: '#ef4444' }} title="Delete schedule">
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div>
                {/* Add Medication Schedule Form */}
                <div className="glass-panel" style={{ padding: '1.5rem' }}>
                  <h3 style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    🗓️ Add Medication Reminder
                  </h3>
                  {user.role === 'citizen' ? (
                    <form onSubmit={handleRegisterMedication} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Medication Name</label>
                        <input 
                          required 
                          type="text" 
                          className="form-control" 
                          value={medicationForm.medication_name} 
                          onChange={(e) => setMedicationForm({ ...medicationForm, medication_name: e.target.value })}
                          style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px' }}
                          placeholder="e.g. Amoxicillin, Dewormer Pill"
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Dosage (e.g. 5ml, 1 tablet)</label>
                          <input 
                            required 
                            type="text" 
                            className="form-control" 
                            value={medicationForm.dosage} 
                            onChange={(e) => setMedicationForm({ ...medicationForm, dosage: e.target.value })}
                            style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px' }}
                            placeholder="e.g. 10mg"
                          />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Frequency</label>
                          <select 
                            className="form-control" 
                            value={medicationForm.frequency} 
                            onChange={(e) => setMedicationForm({ ...medicationForm, frequency: e.target.value })}
                            style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px', colorScheme: 'dark' }}
                          >
                            <option value="Daily">Daily</option>
                            <option value="Twice Daily">Twice Daily</option>
                            <option value="Weekly">Weekly</option>
                            <option value="Monthly">Monthly</option>
                          </select>
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Start Date</label>
                          <input 
                            required
                            type="date" 
                            className="form-control" 
                            value={medicationForm.start_date} 
                            onChange={(e) => setMedicationForm({ ...medicationForm, start_date: e.target.value })}
                            style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px', colorScheme: 'dark' }}
                          />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>End Date</label>
                          <input 
                            required
                            type="date" 
                            className="form-control" 
                            value={medicationForm.end_date} 
                            onChange={(e) => setMedicationForm({ ...medicationForm, end_date: e.target.value })}
                            style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px', colorScheme: 'dark' }}
                          />
                        </div>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Time (Optional)</label>
                        <input 
                          type="time" 
                          className="form-control" 
                          value={medicationForm.time} 
                          onChange={(e) => setMedicationForm({ ...medicationForm, time: e.target.value })}
                          style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px', colorScheme: 'dark' }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Instructions / Notes</label>
                        <textarea 
                          className="form-control" 
                          rows="2"
                          value={medicationForm.notes} 
                          onChange={(e) => setMedicationForm({ ...medicationForm, notes: e.target.value })}
                          style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px', resize: 'none' }}
                          placeholder="e.g. Give with dinner or food"
                        />
                      </div>
                      <button type="submit" className="btn btn-primary" style={{ marginTop: '10px' }} disabled={submittingMedication}>
                        {submittingMedication ? 'Scheduling...' : 'Schedule Medication'}
                      </button>
                    </form>
                  ) : (
                    <p style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', fontSize: '0.8rem' }}>Only the registered owner can set medication schedules.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {subTab === 'growth_gallery' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              <div className="medical-grid" style={{ gridTemplateColumns: '2fr 1fr' }}>
                {/* Weight Tracking Chart */}
                <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <h3 style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    📈 Growth & Weight curve
                  </h3>
                  <div style={{ height: '240px', position: 'relative', width: '100%' }}>
                    {sortedWeightHistory.length > 0 ? (
                      <Line data={chartData} options={chartOptions} />
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-tertiary)', fontStyle: 'italic', fontSize: '0.85rem' }}>
                        No weight logs recorded yet. Add weight below to populate chart.
                      </div>
                    )}
                  </div>
                </div>

                {/* Add Weight Form */}
                <div className="glass-panel" style={{ padding: '1.5rem' }}>
                  <h3 style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '1rem' }}>
                    ⚖️ Record Weight
                  </h3>
                  {user.role === 'citizen' ? (
                    <form onSubmit={handleAddWeightRecord} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Date</label>
                        <input 
                          required
                          type="date" 
                          className="form-control" 
                          max={new Date().toISOString().split('T')[0]}
                          value={weightForm.date} 
                          onChange={(e) => setWeightForm({ ...weightForm, date: e.target.value })}
                          style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px', colorScheme: 'dark' }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Weight (kg)</label>
                        <input 
                          required
                          type="number" 
                          step="any"
                          className="form-control" 
                          value={weightForm.weight} 
                          onChange={(e) => setWeightForm({ ...weightForm, weight: e.target.value })}
                          style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '8px 12px', borderRadius: '8px' }}
                          placeholder="e.g. 14.5"
                        />
                      </div>
                      <button type="submit" className="btn btn-primary" style={{ marginTop: '10px' }} disabled={submittingWeight}>
                        {submittingWeight ? 'Saving...' : 'Add Weight Log'}
                      </button>
                    </form>
                  ) : (
                    <p style={{ color: 'var(--text-tertiary)', fontStyle: 'italic', fontSize: '0.8rem' }}>Only the registered owner can submit growth records.</p>
                  )}
                </div>
              </div>

              {/* Pet Gallery Grid */}
              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <h3 style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  🖼️ Photo Gallery
                </h3>
                
                {user.role === 'citizen' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem', marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Photo Caption / Tag</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={galleryCaption} 
                        onChange={(e) => setGalleryCaption(e.target.value)}
                        placeholder="e.g. Playing in the park"
                        style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '10px', borderRadius: '8px' }}
                      />
                    </div>
                    {/* Drag-and-Drop Area */}
                    <div 
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      style={{
                        border: dragOver ? '2px dashed var(--primary)' : '2px dashed rgba(255,255,255,0.15)',
                        background: dragOver ? 'rgba(32, 211, 238, 0.05)' : 'rgba(0,0,0,0.15)',
                        borderRadius: '12px',
                        padding: '1.5rem',
                        textAlign: 'center',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        transition: 'all 0.3s ease'
                      }}
                      onClick={() => document.getElementById('gallery-file-input').click()}
                    >
                      <UploadCloud size={28} style={{ color: dragOver ? 'var(--primary)' : 'var(--text-secondary)' }} />
                      <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#fff' }}>Drag & Drop photo here, or click to browse</span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Supports PNG, JPG, GIF</span>
                      <input 
                        type="file" 
                        id="gallery-file-input" 
                        style={{ display: 'none' }} 
                        accept="image/*" 
                        onChange={handleFileSelect} 
                      />
                    </div>
                  </div>
                )}

                {galleryData.length === 0 ? (
                  <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-tertiary)', fontStyle: 'italic', fontSize: '0.85rem' }}>
                    No photos uploaded to {currentPet.name}'s gallery yet.
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '1rem' }}>
                    {galleryData.map(img => (
                      <div 
                        key={img.id} 
                        style={{ 
                          position: 'relative', 
                          borderRadius: '8px', 
                          overflow: 'hidden', 
                          height: '140px',
                          border: '1px solid rgba(255,255,255,0.05)',
                          background: '#000'
                        }}
                        className="gallery-item-container"
                      >
                        <img 
                          src={img.image_url} 
                          alt={img.caption || 'Pet Pic'} 
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                        />
                        {/* Hover Overlay */}
                        <div style={{
                          position: 'absolute',
                          inset: 0,
                          background: 'linear-gradient(to top, rgba(0,0,0,0.8), rgba(0,0,0,0.2))',
                          opacity: 0,
                          transition: 'opacity 0.2s ease',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          padding: '10px',
                          pointerEvents: 'none'
                        }} className="gallery-hover-overlay">
                          <div style={{ alignSelf: 'flex-end', pointerEvents: 'auto' }}>
                            {user.role === 'citizen' && (
                              <button 
                                onClick={(e) => { e.stopPropagation(); handleDeleteGalleryItem(img.id); }} 
                                style={{ background: 'rgba(239, 68, 68, 0.8)', border: 'none', color: '#fff', borderRadius: '4px', padding: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                title="Remove photo"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                          <span style={{ color: '#fff', fontSize: '0.72rem', fontWeight: 'bold', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {img.caption}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Add Report Modal */}
      {showModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(8px)' }}>
          <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} className="glass-panel" style={{ padding: '2.5rem', width: '450px', maxWidth: '90%', position: 'relative' }}>
            <button onClick={() => setShowModal(false)} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer' }}><X size={24} /></button>
            <h3 style={{ marginBottom: '1.5rem', color: '#fff' }}>Add Self-Reported Detail</h3>
            <form onSubmit={handleAddSelfReport} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Title (e.g. Vaccination, Deworming)</label>
                <input required type="text" className="form-control" value={reportForm.title} onChange={e => setReportForm({ ...reportForm, title: e.target.value })} style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '0.75rem', borderRadius: '8px' }} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Event Date</label>
                <input required type="date" className="form-control" value={reportForm.date} onChange={e => setReportForm({ ...reportForm, date: e.target.value })} style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '0.75rem', borderRadius: '8px', colorScheme: 'dark' }} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Description / Notes</label>
                <textarea rows="3" className="form-control" value={reportForm.description} onChange={e => setReportForm({ ...reportForm, description: e.target.value })} style={{ width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '0.75rem', borderRadius: '8px', resize: 'none' }} />
              </div>
              <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem', padding: '0.8rem' }}>Save Report</button>
            </form>
          </motion.div>
        </div>
      )}

      <div className="print-only document-footer">
        <div className="header-divider"></div>
        <p>AnimaCare Unified Veterinary Network | Confidential Medical Record</p>
      </div>
    </motion.div>
  );
};

export default MedicalViewer;

