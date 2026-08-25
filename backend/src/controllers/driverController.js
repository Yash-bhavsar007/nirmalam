import { query } from '../config/database.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { formatComplaint } from './complaintController.js';

const generateDriverCode = async (prefix = 'WRK') => {
  const existingDrivers = await query(`SELECT driver_code FROM drivers WHERE driver_code LIKE 'WRK-%' OR driver_code LIKE 'DRV-%'`);
  let maxSeq = 0;
  for (const d of existingDrivers.rows) {
    const match = (d.driver_code || '').match(/^(?:WRK|DRV)-(\d+)/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxSeq) maxSeq = num;
    }
  }
  let nextNum = maxSeq + 1;
  let code = `${prefix}-${String(nextNum).padStart(3, '0')}`;
  let unique = false;
  while (!unique) {
    const chk = await query(`SELECT 1 FROM drivers WHERE driver_code = $1`, [code]);
    if (chk.rows.length === 0) {
      unique = true;
    } else {
      nextNum += 1;
      code = `${prefix}-${String(nextNum).padStart(3, '0')}`;
    }
  }
  return code;
};

export const getAllDrivers = async (req, res, next) => {
  try {
    const driversRes = await query(`
      SELECT d.*, 
             u.user_code, u.name, u.email, u.phone, u.profile_image,
             COUNT(CASE WHEN dt.task_status != 'Completed' AND dt.task_status != 'Resolved' THEN 1 END) AS dynamic_active_tasks,
             COUNT(CASE WHEN dt.task_status = 'Completed' OR dt.task_status = 'Resolved' THEN 1 END) AS dynamic_completed_tasks
      FROM drivers d
      JOIN users u ON d.user_id = u.id
      LEFT JOIN driver_tasks dt ON d.id = dt.driver_id
      GROUP BY d.id, u.id
      ORDER BY d.id ASC
    `);

    const now = Date.now();
    const result = driversRes.rows.map(d => {
      const lat = d.current_latitude ? parseFloat(d.current_latitude) : (d.latitude ? parseFloat(d.latitude) : null);
      const lng = d.current_longitude ? parseFloat(d.current_longitude) : (d.longitude ? parseFloat(d.longitude) : null);
      
      let locationFreshness = 'unavailable';
      let locationMinutesAgo = null;
      if (d.last_location_update && lat && lng) {
        const diffMs = now - new Date(d.last_location_update).getTime();
        locationMinutesAgo = Math.round(diffMs / (1000 * 60));
        locationFreshness = locationMinutesAgo <= 15 ? 'live' : 'outdated';
      }

      return {
        id: d.driver_code || `DRV-${d.id}`,
        dbId: d.id,
        userId: d.user_code || `USR-${d.user_id}`,
        name: d.name,
        email: d.email,
        phone: d.phone,
        zone: d.zone,
        vehicleId: d.vehicle_id || 'VEH-001',
        vehicleNumber: d.vehicle_number,
        vehicleType: d.vehicle_type,
        status: d.availability_status,
        rating: parseFloat(d.rating) || 4.8,
        completedTasks: parseInt(d.completed_tasks, 10) + parseInt(d.dynamic_completed_tasks, 10),
        activeTasks: parseInt(d.dynamic_active_tasks, 10) || parseInt(d.active_tasks, 10) || 0,
        latitude: lat,
        longitude: lng,
        currentLatitude: lat,
        currentLongitude: lng,
        locationAccuracy: d.location_accuracy ? parseFloat(d.location_accuracy) : null,
        lastLocationUpdate: d.last_location_update,
        locationFreshness,
        locationMinutesAgo,
        avatar: d.profile_image
      };
    });

    return sendSuccess(res, result, 'Drivers retrieved successfully');
  } catch (error) {
    next(error);
  }
};

export const getDriverById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const driverRes = await query(`
      SELECT d.*, u.user_code, u.name, u.email, u.phone, u.profile_image
      FROM drivers d
      JOIN users u ON d.user_id = u.id
      WHERE d.driver_code ILIKE $1 
         OR CAST(d.id AS TEXT) = $1 
         OR CAST(d.user_id AS TEXT) = $1
    `, [id]);

    if (driverRes.rows.length === 0) {
      return sendError(res, 'Driver not found', 404);
    }

    const d = driverRes.rows[0];
    const lat = d.current_latitude ? parseFloat(d.current_latitude) : (d.latitude ? parseFloat(d.latitude) : null);
    const lng = d.current_longitude ? parseFloat(d.current_longitude) : (d.longitude ? parseFloat(d.longitude) : null);
    
    let locationFreshness = 'unavailable';
    let locationMinutesAgo = null;
    if (d.last_location_update && lat && lng) {
      const diffMs = Date.now() - new Date(d.last_location_update).getTime();
      locationMinutesAgo = Math.round(diffMs / (1000 * 60));
      locationFreshness = locationMinutesAgo <= 15 ? 'live' : 'outdated';
    }

    const formatted = {
      id: d.driver_code || `DRV-${d.id}`,
      dbId: d.id,
      userId: d.user_code || `USR-${d.user_id}`,
      name: d.name,
      email: d.email,
      phone: d.phone,
      zone: d.zone,
      vehicleId: d.vehicle_id || 'VEH-001',
      vehicleNumber: d.vehicle_number,
      vehicleType: d.vehicle_type,
      status: d.availability_status,
      rating: parseFloat(d.rating) || 4.8,
      completedTasks: parseInt(d.completed_tasks, 10) || 0,
      activeTasks: parseInt(d.active_tasks, 10) || 0,
      latitude: lat,
      longitude: lng,
      currentLatitude: lat,
      currentLongitude: lng,
      locationAccuracy: d.location_accuracy ? parseFloat(d.location_accuracy) : null,
      lastLocationUpdate: d.last_location_update,
      locationFreshness,
      locationMinutesAgo,
      avatar: d.profile_image
    };

    return sendSuccess(res, formatted, 'Driver retrieved successfully');
  } catch (error) {
    next(error);
  }
};

export const updateDriverStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const authUserId = req.user ? req.user.id : null;

    if (!status) {
      return sendError(res, 'Status is required', 400);
    }

    let updateRes;
    if (!id || id === 'my' || id === 'me' || id === 'self') {
      updateRes = await query(`
        UPDATE drivers
        SET availability_status = $1, updated_at = NOW()
        WHERE user_id = $2
        RETURNING *
      `, [status, authUserId]);
    } else {
      updateRes = await query(`
        UPDATE drivers
        SET availability_status = $1, updated_at = NOW()
        WHERE driver_code ILIKE $2 OR CAST(id AS TEXT) = $2 OR CAST(user_id AS TEXT) = $2
        RETURNING *
      `, [status, id]);
    }

    if (updateRes.rows.length === 0 && authUserId) {
      updateRes = await query(`
        UPDATE drivers
        SET availability_status = $1, updated_at = NOW()
        WHERE user_id = $2
        RETURNING *
      `, [status, authUserId]);
    }

    if (updateRes.rows.length === 0 && authUserId) {
      const driverCode = await generateDriverCode('WRK');
      updateRes = await query(`
        INSERT INTO drivers (driver_code, user_id, zone, availability_status, rating, completed_tasks, active_tasks)
        VALUES ($1, $2, 'Central Municipal Sanitation Zone', $3, 5.0, 0, 0)
        RETURNING *
      `, [driverCode, authUserId, status]);
    }

    if (updateRes.rows.length === 0) {
      return sendError(res, 'Sanitation Worker record not found', 404);
    }

    const updated = updateRes.rows[0];
    return sendSuccess(res, {
      id: updated.driver_code || `WRK-${updated.id}`,
      dbId: updated.id,
      status: updated.availability_status,
      availabilityStatus: updated.availability_status
    }, 'Sanitation Worker duty status updated successfully');
  } catch (error) {
    next(error);
  }
};

export const updateDriverLocation = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { latitude, longitude, accuracy } = req.body;

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    const acc = accuracy ? parseFloat(accuracy) : null;

    if (isNaN(lat) || isNaN(lng)) {
      return sendError(res, 'Valid latitude and longitude coordinates are required', 400);
    }

    const updateRes = await query(`
      UPDATE drivers
      SET current_latitude = $1,
          current_longitude = $2,
          location_accuracy = $3,
          latitude = $1,
          longitude = $2,
          last_location_update = NOW(),
          updated_at = NOW()
      WHERE driver_code ILIKE $4 OR CAST(id AS TEXT) = $4 OR CAST(user_id AS TEXT) = $4
      RETURNING id, current_latitude, current_longitude, location_accuracy, last_location_update
    `, [lat, lng, acc, id]);

    if (updateRes.rows.length === 0) {
      return sendError(res, 'Driver not found', 404);
    }

    const driverDbId = updateRes.rows[0].id;

    // Record breadcrumb in driver_locations history table
    await query(`
      INSERT INTO driver_locations (driver_id, latitude, longitude, accuracy)
      VALUES ($1, $2, $3, $4)
    `, [driverDbId, lat, lng, acc]);

    return sendSuccess(res, {
      driverId: id,
      latitude: lat,
      longitude: lng,
      accuracy: acc,
      lastLocationUpdate: updateRes.rows[0].last_location_update,
      locationFreshness: 'live'
    }, 'Driver real-time location updated successfully');
  } catch (error) {
    next(error);
  }
};

export const updateMyLocation = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { latitude, longitude, accuracy } = req.body;

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    const acc = accuracy ? parseFloat(accuracy) : null;

    if (isNaN(lat) || isNaN(lng)) {
      return sendError(res, 'Valid latitude and longitude coordinates are required', 400);
    }

    let updateRes = await query(`
      UPDATE drivers
      SET current_latitude = $1,
          current_longitude = $2,
          location_accuracy = $3,
          latitude = $1,
          longitude = $2,
          last_location_update = NOW(),
          updated_at = NOW()
      WHERE user_id = $4
      RETURNING id, driver_code, current_latitude, current_longitude, location_accuracy, last_location_update
    `, [lat, lng, acc, userId]);

    if (updateRes.rows.length === 0) {
      const driverCode = await generateDriverCode('DRV');
      updateRes = await query(`
        INSERT INTO drivers (driver_code, user_id, zone, availability_status, rating, completed_tasks, active_tasks, latitude, longitude, current_latitude, current_longitude, location_accuracy, last_location_update)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $8, $9, $10, NOW())
        RETURNING id, driver_code, current_latitude, current_longitude, location_accuracy, last_location_update
      `, [driverCode, userId, 'Central Municipal Zone', 'Active', 5.0, 0, 0, lat, lng, acc]);
    }

    const driverDbId = updateRes.rows[0].id;

    // Record in driver_locations history
    await query(`
      INSERT INTO driver_locations (driver_id, latitude, longitude, accuracy)
      VALUES ($1, $2, $3, $4)
    `, [driverDbId, lat, lng, acc]);

    return sendSuccess(res, {
      driverCode: updateRes.rows[0].driver_code,
      latitude: lat,
      longitude: lng,
      accuracy: acc,
      lastLocationUpdate: updateRes.rows[0].last_location_update,
      locationFreshness: 'live'
    }, 'Live location synced');
  } catch (error) {
    next(error);
  }
};

export const getDriverTasks = async (req, res, next) => {
  try {
    const { id } = req.params;
    const tasksRes = await query(`
      SELECT dt.*, 
             c.complaint_number, c.category AS waste_type, c.description, c.address AS location, 
             c.latitude, c.longitude, c.priority, c.status AS complaint_status, c.image AS photo_url, c.proof_image AS proof_url,
             u.name AS citizen_name, u.phone AS citizen_phone
      FROM driver_tasks dt
      JOIN complaints c ON dt.complaint_id = c.id
      JOIN drivers d ON dt.driver_id = d.id
      LEFT JOIN users u ON c.citizen_id = u.id
      WHERE d.driver_code ILIKE $1 
         OR CAST(d.id AS TEXT) = $1 
         OR CAST(d.user_id AS TEXT) = $1
      ORDER BY dt.assigned_at DESC
    `, [id]);

    const result = tasksRes.rows.map(t => ({
      taskId: t.id,
      id: t.complaint_number,
      dbId: t.complaint_id,
      wasteType: t.waste_type,
      description: t.description,
      location: t.location,
      latitude: parseFloat(t.latitude) || 23.0784,
      longitude: parseFloat(t.longitude) || 72.5081,
      priority: t.priority,
      status: t.complaint_status,
      taskStatus: t.task_status,
      assignedAt: t.assigned_at,
      completedAt: t.completed_at,
      remarks: t.remarks,
      photoUrl: t.photo_url,
      proofUrl: t.proof_url,
      citizenName: t.citizen_name,
      citizenPhone: t.citizen_phone
    }));

    return sendSuccess(res, result, 'Driver tasks retrieved successfully');
  } catch (error) {
    next(error);
  }
};

export const getMyTasks = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Ensure driver record exists for this user
    let driverRes = await query('SELECT * FROM drivers WHERE user_id = $1', [userId]);
    if (driverRes.rows.length === 0) {
      const driverCode = await generateDriverCode('DRV');
      driverRes = await query(`
        INSERT INTO drivers (driver_code, user_id, zone, availability_status, rating, completed_tasks, active_tasks, latitude, longitude)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *
      `, [driverCode, userId, 'Central Municipal Zone', 'Active', 5.0, 0, 0, 23.0784, 72.5081]);
    }
    const driver = driverRes.rows[0];

    const tasksRes = await query(`
      SELECT DISTINCT c.*, 
             u.user_code AS citizen_code, u.name AS citizen_name, u.phone AS citizen_phone, u.email AS citizen_email,
             d.driver_code,
             du.name AS driver_name, du.phone AS driver_phone,
             dt.id AS task_id, dt.task_status, dt.assigned_at AS task_assigned_at, dt.remarks AS task_remarks
      FROM complaints c
      LEFT JOIN drivers d ON (c.assigned_driver_id = d.id OR c.assigned_driver_id = d.user_id)
      LEFT JOIN users du ON d.user_id = du.id
      LEFT JOIN users u ON c.citizen_id = u.id
      LEFT JOIN driver_tasks dt ON (c.id = dt.complaint_id AND (dt.driver_id = d.id OR dt.driver_id = $2))
      WHERE (c.assigned_driver_id = $1 OR c.assigned_driver_id = $2 OR dt.driver_id = $1 OR dt.driver_id = $2)
      ORDER BY c.created_at DESC
    `, [driver.id, userId]);

    const historyRes = await query(`
      SELECT h.*, u.name AS updater_name
      FROM complaint_status_history h
      LEFT JOIN users u ON h.updated_by = u.id
      ORDER BY h.created_at ASC
    `);

    const historyMap = {};
    historyRes.rows.forEach(h => {
      if (!historyMap[h.complaint_id]) historyMap[h.complaint_id] = [];
      historyMap[h.complaint_id].push(h);
    });

    const result = tasksRes.rows.map(row => formatComplaint(row, historyMap[row.id] || []));
    return sendSuccess(res, result, 'Assigned complaints retrieved successfully');
  } catch (error) {
    next(error);
  }
};
