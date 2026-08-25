import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { query } from '../config/database.js';
import { hashPassword, comparePassword } from '../utils/hash.js';
import { sendSuccess, sendError } from '../utils/response.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '../../uploads');

if (!fs.existsSync(uploadsDir)) {
  try { fs.mkdirSync(uploadsDir, { recursive: true }); } catch {}
}

export const getAllUsers = async (req, res, next) => {
  try {
    const usersRes = await query(`
      SELECT id, user_code, name, email, phone, role, address, city, department, profile_image, created_at
      FROM users ORDER BY id ASC
    `);

    const users = usersRes.rows.map(u => ({
      id: u.user_code || `USR-${u.id}`,
      dbId: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      address: u.address,
      city: u.city,
      department: u.department,
      avatar: u.profile_image,
      joinedDate: new Date(u.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })
    }));

    return sendSuccess(res, users, 'Users retrieved successfully');
  } catch (error) {
    next(error);
  }
};

export const getCitizens = async (req, res, next) => {
  try {
    const citizensRes = await query(`
      SELECT u.id, u.user_code, u.name, u.email, u.phone, u.role, u.address, u.city, u.profile_image, u.created_at,
             COUNT(c.id) AS complaints_count
      FROM users u
      LEFT JOIN complaints c ON u.id = c.citizen_id
      WHERE u.role = 'citizen'
      GROUP BY u.id
      ORDER BY u.id ASC
    `);

    const citizens = citizensRes.rows.map(u => ({
      id: u.user_code || `USR-${u.id}`,
      dbId: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      address: u.address,
      city: u.city,
      avatar: u.profile_image,
      complaintsCount: parseInt(u.complaints_count, 10) || 0,
      joinedDate: new Date(u.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })
    }));

    return sendSuccess(res, citizens, 'Citizens retrieved successfully');
  } catch (error) {
    next(error);
  }
};

export const getProfile = async (req, res, next) => {
  try {
    const user = req.user;
    let driverData = null;

    if (user.role === 'driver' || user.role === 'sanitation_worker') {
      const driverRes = await query(`
        SELECT d.*,
               COUNT(CASE WHEN dt.task_status != 'Completed' AND dt.task_status != 'Resolved' THEN 1 END) AS dynamic_active_tasks,
               COUNT(CASE WHEN dt.task_status = 'Completed' OR dt.task_status = 'Resolved' THEN 1 END) AS dynamic_completed_tasks
        FROM drivers d
        LEFT JOIN driver_tasks dt ON d.id = dt.driver_id
        WHERE d.user_id = $1
        GROUP BY d.id
      `, [user.id]);

      if (driverRes.rows.length > 0) {
        const d = driverRes.rows[0];
        driverData = {
          driverCode: d.driver_code || `WRK-${d.id}`,
          driverId: d.id,
          workerCode: d.driver_code || `WRK-${d.id}`,
          workerId: d.id,
          zone: d.zone || 'Central Sanitation Zone',
          availabilityStatus: d.availability_status || 'Active',
          rating: parseFloat(d.rating) || 4.9,
          completedTasks: (parseInt(d.completed_tasks, 10) || 0) + (parseInt(d.dynamic_completed_tasks, 10) || 0),
          activeTasks: parseInt(d.dynamic_active_tasks, 10) || 0,
          currentLatitude: d.current_latitude ? parseFloat(d.current_latitude) : null,
          currentLongitude: d.current_longitude ? parseFloat(d.current_longitude) : null,
          lastLocationUpdate: d.last_location_update
        };
      } else {
        // Auto-provision worker record for sanitation_worker user
        const newDRes = await query(`
          INSERT INTO drivers (driver_code, user_id, zone, availability_status, rating, completed_tasks, active_tasks)
          VALUES ($1, $2, 'Central Sanitation Zone', 'Active', 4.9, 0, 0)
          RETURNING *
        `, [`WRK-${String(user.id).padStart(3, '0')}`, user.id]);

        if (newDRes.rows.length > 0) {
          const d = newDRes.rows[0];
          driverData = {
            driverCode: d.driver_code,
            driverId: d.id,
            workerCode: d.driver_code,
            workerId: d.id,
            zone: d.zone,
            availabilityStatus: d.availability_status,
            rating: parseFloat(d.rating) || 4.9,
            completedTasks: 0,
            activeTasks: 0,
            currentLatitude: d.current_latitude ? parseFloat(d.current_latitude) : null,
            currentLongitude: d.current_longitude ? parseFloat(d.current_longitude) : null,
            lastLocationUpdate: d.last_location_update
          };
        }
      }
    }

    const profile = {
      id: user.user_code || `USR-${user.id}`,
      dbId: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      address: user.address,
      city: user.city,
      department: user.department,
      avatar: user.profile_image,
      joinedDate: new Date(user.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }),
      driver: driverData,
      worker: driverData
    };
    return sendSuccess(res, profile, 'Profile retrieved');
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const user = req.user;
    const { name, phone, address, city, avatar } = req.body || {};
    let profileImage = user.profile_image;
    if (req.file) {
      profileImage = `/uploads/${req.file.filename}`;
    } else if (avatar && typeof avatar === 'string' && avatar.startsWith('data:image/')) {
      try {
        const matches = avatar.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
        if (matches && matches.length === 3) {
          const ext = matches[1].toLowerCase() === 'jpeg' ? 'jpg' : matches[1].toLowerCase();
          const avatarFilename = `avatar-${user.id}-${Date.now()}.${ext}`;
          const avatarFilePath = path.join(uploadsDir, avatarFilename);
          fs.writeFileSync(avatarFilePath, Buffer.from(matches[2], 'base64'));
          profileImage = `/uploads/${avatarFilename}`;
        }
      } catch (e) {
        console.warn('Failed to save base64 avatar to disk:', e.message);
      }
    } else if (avatar !== undefined) {
      profileImage = (avatar && typeof avatar === 'string' && avatar.trim() !== '') ? avatar : null;
    }

    const updateRes = await query(`
      UPDATE users 
      SET name = COALESCE($1, name),
          phone = COALESCE($2, phone),
          address = COALESCE($3, address),
          city = COALESCE($4, city),
          profile_image = $5,
          updated_at = NOW()
      WHERE id = $6
      RETURNING id, user_code, name, email, phone, role, address, city, department, profile_image, created_at
    `, [name || null, phone || null, address || null, city || null, profileImage, user.id]);

    const updated = updateRes.rows[0];

    const profile = {
      id: updated.user_code || `USR-${updated.id}`,
      dbId: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      role: updated.role,
      address: updated.address,
      city: updated.city,
      department: updated.department,
      avatar: updated.profile_image,
      joinedDate: new Date(updated.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })
    };

    return sendSuccess(res, profile, 'Profile updated successfully');
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const user = req.user;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return sendError(res, 'Current password and new password are required', 400);
    }

    if (newPassword.length < 6) {
      return sendError(res, 'New password must be at least 6 characters long', 400);
    }

    // Get user with password
    const userRes = await query(`SELECT password FROM users WHERE id = $1`, [user.id]);
    const isMatch = await comparePassword(currentPassword, userRes.rows[0].password);

    if (!isMatch) {
      return sendError(res, 'Current password does not match', 400);
    }

    const hashedNew = await hashPassword(newPassword);
    await query(`UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2`, [hashedNew, user.id]);

    return sendSuccess(res, true, 'Password changed successfully');
  } catch (error) {
    next(error);
  }
};
