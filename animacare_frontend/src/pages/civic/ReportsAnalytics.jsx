import React from 'react';
import { Download } from 'lucide-react';

const ReportsAnalytics = () => {
  return (
    <div>
      <div className="civic-header" style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1.5rem', margin: 0 }}>Reports & Analytics</h2>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button className="export-btn"><Download size={18}/> PDF</button>
          <button className="export-btn"><Download size={18}/> Excel</button>
          <button className="export-btn"><Download size={18}/> CSV</button>
        </div>
      </div>
      
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-content">
            <h3>Disease Trends</h3>
            <p className="value">Stable</p>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-content">
            <h3>Rescue Analytics</h3>
            <p className="value">+12%</p>
          </div>
        </div>
      </div>
      <div className="panel mt-4">
        <h3>Municipality Comparison</h3>
        <p className="text-gray-400 mt-4">Comprehensive analytics charts and public health reports will load here with cached data for performance.</p>
      </div>
    </div>
  );
};

export default ReportsAnalytics;