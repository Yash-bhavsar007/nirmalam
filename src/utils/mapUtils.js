import L from 'leaflet';

export const createStatusIcon = (status, number = null) => {
  let bgColor = '#168A45'; // Completed green
  
  if (status === 'Pending') {
    bgColor = '#EA580C'; // Orange / Red
  } else if (status === 'In Progress' || status === 'Assigned' || status === 'Accepted' || status === 'On the Way') {
    bgColor = '#0284C7'; // Blue
  }

  const label = number !== null ? `<span style="color:white; font-size:11px; font-weight:bold;">${number}</span>` : '';

  const html = `
    <div style="position: relative; width: 34px; height: 42px; display: flex; align-items: center; justify-content: center;">
      <div style="
        position: absolute;
        top: 0;
        left: 0;
        width: 34px;
        height: 34px;
        border-radius: 50% 50% 50% 0;
        background: ${bgColor};
        transform: rotate(-45deg);
        border: 2px solid #FFFFFF;
        box-shadow: 0 4px 10px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
      </div>
      <div style="position: relative; z-index: 2; margin-top: -8px;">
        ${label || `<div style="width: 10px; height: 10px; background: white; border-radius: 50%;"></div>`}
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-leaflet-marker',
    iconSize: [34, 42],
    iconAnchor: [17, 42],
    popupAnchor: [0, -38]
  });
};

export const createFacilityIcon = (title, type = 'depot') => {
  const icon = type === 'depot' ? '🏢' : '♻️';
  const bgColor = type === 'depot' ? '#09252A' : '#168A45';

  const html = `
    <div style="
      background: ${bgColor};
      color: white;
      padding: 4px 8px;
      border-radius: 8px;
      font-size: 10px;
      font-weight: bold;
      display: flex;
      align-items: center;
      gap: 4px;
      border: 2px solid white;
      box-shadow: 0 4px 10px rgba(0,0,0,0.3);
      white-space: nowrap;
    ">
      <span>${icon}</span>
      <span>${title}</span>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-facility-marker',
    iconSize: [110, 26],
    iconAnchor: [55, 13],
    popupAnchor: [0, -15]
  });
};

export const createWorkerLiveIcon = (label = 'You') => {
  const html = `
    <div style="position: relative; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center;">
      <!-- Pulsing radar ring -->
      <div style="
        position: absolute;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: rgba(16, 185, 129, 0.35);
        animation: pulse 2s infinite ease-out;
      "></div>
      <!-- Center vehicle pin -->
      <div style="
        position: relative;
        z-index: 5;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: #09252A;
        border: 2.5px solid #10B981;
        box-shadow: 0 4px 12px rgba(0,0,0,0.35);
        display: flex;
        align-items: center;
        justify-content: center;
        color: #10B981;
        font-size: 15px;
      ">
        🚛
      </div>
      <!-- Label tooltip -->
      <div style="
        position: absolute;
        bottom: -18px;
        background: #09252A;
        color: #FFFFFF;
        font-size: 9px;
        font-weight: 700;
        padding: 2px 6px;
        border-radius: 4px;
        border: 1px solid rgba(16, 185, 129, 0.6);
        box-shadow: 0 2px 6px rgba(0,0,0,0.25);
        white-space: nowrap;
        z-index: 6;
      ">
        ${label}
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-worker-live-marker',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -22]
  });
};

export const createHotspotIcon = (riskLevel = 'high', label = '🔥') => {
  const level = (riskLevel || '').toLowerCase();
  let bgColor = '#EF4444'; // High risk red
  let pulseColor = 'rgba(239, 68, 68, 0.35)';

  if (level === 'medium') {
    bgColor = '#F59E0B'; // Medium risk amber
    pulseColor = 'rgba(245, 158, 11, 0.35)';
  } else if (level === 'low') {
    bgColor = '#10B981'; // Low risk green
    pulseColor = 'rgba(16, 185, 129, 0.35)';
  } else if (level === 'critical') {
    bgColor = '#991B1B'; // Critical dark red
    pulseColor = 'rgba(153, 27, 27, 0.45)';
  }

  const html = `
    <div style="position: relative; width: 38px; height: 38px; display: flex; align-items: center; justify-content: center;">
      <div style="
        position: absolute;
        width: 38px;
        height: 38px;
        border-radius: 50%;
        background: ${pulseColor};
        animation: pulse 2s infinite ease-out;
      "></div>
      <div style="
        position: relative;
        z-index: 5;
        width: 26px;
        height: 26px;
        border-radius: 50%;
        background: ${bgColor};
        border: 2px solid #FFFFFF;
        box-shadow: 0 3px 8px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-size: 13px;
      ">
        ${label}
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-hotspot-marker',
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    popupAnchor: [0, -18]
  });
};

