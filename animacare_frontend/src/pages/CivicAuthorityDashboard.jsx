import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutDashboard, Map as MapIcon, Activity, Stethoscope, AlertTriangle, Building2, Truck, ShieldAlert, FileText, Bell, Search, User, ClipboardList, Database, HeartPulse } from 'lucide-react';
import LegacyCivicFeatures from './LegacyCivicFeatures';

// Mock Data & New Enterprise Features components
import EnterpriseDashboard from './civic/EnterpriseDashboard';
import AdvancedGIS from './civic/AdvancedGIS';
import DiseaseManagement from './civic/DiseaseManagement';
import PublicHealth from './civic/PublicHealth';
import RescueEmergency from './civic/RescueEmergency';
import ShelterVetOversight from './civic/ShelterVetOversight';
import RegionManagement from './civic/RegionManagement';
import AlertManagement from './civic/AlertManagement';
import InspectionManagement from './civic/InspectionManagement';
import ReportsAnalytics from './civic/ReportsAnalytics';

import './CivicAuthorityDashboard.css';

const CivicAuthorityDashboard = () => {
  const [activeTab, setActiveTab] = useState('dashboard');

  const tabs = [
    { id: 'dashboard', label: 'Enterprise Dashboard', icon: LayoutDashboard },
    { id: 'legacy', label: 'Legacy Alerts (Core)', icon: ShieldAlert },
    { id: 'gis', label: 'Advanced GIS', icon: MapIcon },
    { id: 'disease', label: 'Disease Monitoring', icon: Activity },
    { id: 'public_health', label: 'Public Health', icon: HeartPulse },
    { id: 'rescue', label: 'Emergency & Rescue', icon: AlertTriangle },
    { id: 'shelter_vet', label: 'Shelters & Vets', icon: Building2 },
    { id: 'region', label: 'Region Management', icon: Database },
    { id: 'alerts', label: 'Public Alerts', icon: Bell },
    { id: 'inspections', label: 'Inspections', icon: ClipboardList },
    { id: 'reports', label: 'Reports & Analytics', icon: FileText },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <EnterpriseDashboard />;
      case 'legacy': return <LegacyCivicFeatures />;
      case 'gis': return <AdvancedGIS />;
      case 'disease': return <DiseaseManagement />;
      case 'public_health': return <PublicHealth />;
      case 'rescue': return <RescueEmergency />;
      case 'shelter_vet': return <ShelterVetOversight />;
      case 'region': return <RegionManagement />;
      case 'alerts': return <AlertManagement />;
      case 'inspections': return <InspectionManagement />;
      case 'reports': return <ReportsAnalytics />;
      default: return <EnterpriseDashboard />;
    }
  };

  return (
    <div className="civic-authority-layout">
      {/* Sidebar */}
      <aside className="civic-sidebar-extended">
        <div className="sidebar-header">
          <ShieldAlert size={28} className="text-blue-500" />
          <h2>Civic Authority Module</h2>
        </div>
        <nav className="sidebar-nav">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={`sidebar-nav-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <tab.icon size={18} />
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="civic-main-content">
        <header className="civic-top-header">
          <div className="search-bar">
            <Search size={18} className="text-gray-400" />
            <input type="text" placeholder="Advanced Search across cases, municipalities, reports..." />
          </div>
          <div className="header-actions">
            <button className="icon-btn relative">
              <Bell size={20} />
              <span className="notification-badge">3</span>
            </button>
            <div className="profile-btn">
              <User size={20} />
              <span>Officer Profile</span>
            </div>
          </div>
        </header>

        <div className="civic-scrollable-content">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
};

export default CivicAuthorityDashboard;
