import { query } from '../config/database.js';
import { sendSuccess, sendError } from '../utils/response.js';

/**
 * Get notifications for authenticated user
 */
export const getMyNotifications = async (req, res, next) => {
  try {
    const user = req.user;
    const notifsRes = await query(`
      SELECT n.*, 
             u.name AS sender_name, u.role AS sender_role
      FROM notifications n
      LEFT JOIN users u ON n.sender_id = u.id
      WHERE n.user_id = $1 
      ORDER BY n.created_at DESC 
      LIMIT 50
    `, [user.id]);

    const formatted = notifsRes.rows.map(n => {
      const createdDate = new Date(n.created_at);
      const diffMs = Date.now() - createdDate.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      let timeAgo = 'Just now';
      if (diffDays > 0) timeAgo = `${diffDays}d ago`;
      else if (diffHours > 0) timeAgo = `${diffHours}h ago`;
      else if (diffMins > 0) timeAgo = `${diffMins}m ago`;

      return {
        id: n.id,
        userId: n.user_id,
        senderId: n.sender_id,
        senderName: n.sender_name || (n.sender_id ? 'Admin Control Room' : 'Municipal Control Desk'),
        title: n.title,
        message: n.message,
        type: n.type || 'info',
        priority: n.priority || 'Normal',
        targetType: n.target_type || 'individual',
        actionUrl: n.action_url || null,
        broadcastId: n.broadcast_id || null,
        isRead: Boolean(n.is_read),
        readAt: n.read_at,
        createdAt: n.created_at,
        date: createdDate.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }),
        time: createdDate.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }),
        timeAgo
      };
    });

    return sendSuccess(res, formatted, 'Notifications retrieved');
  } catch (error) {
    next(error);
  }
};

/**
 * Mark a single notification as read
 */
export const markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = req.user;

    const updateRes = await query(`
      UPDATE notifications 
      SET is_read = TRUE,
          read_at = COALESCE(read_at, NOW())
      WHERE id = $1 AND user_id = $2
      RETURNING id, is_read, read_at
    `, [id, user.id]);

    if (updateRes.rows.length === 0) {
      return sendError(res, 'Notification not found', 404);
    }

    return sendSuccess(res, updateRes.rows[0], 'Notification marked as read');
  } catch (error) {
    next(error);
  }
};

/**
 * Mark all notifications as read for the current user
 */
export const markAllAsRead = async (req, res, next) => {
  try {
    const user = req.user;

    await query(`
      UPDATE notifications 
      SET is_read = TRUE,
          read_at = COALESCE(read_at, NOW())
      WHERE user_id = $1 AND (is_read = FALSE OR is_read IS NULL)
    `, [user.id]);

    return sendSuccess(res, true, 'All notifications marked as read');
  } catch (error) {
    next(error);
  }
};

/**
 * Send broadcast notification to all workers or a filtered group (Admin only)
 */
export const sendBroadcastNotification = async (req, res, next) => {
  try {
    const adminUser = req.user;
    const {
      title,
      message,
      priority = 'Normal',
      actionUrl,
      targetGroup = 'all',
      zone,
      workerIds
    } = req.body;

    if (!title || !title.trim()) {
      return sendError(res, 'Notification title is required', 400);
    }
    if (!message || !message.trim()) {
      return sendError(res, 'Notification message body is required', 400);
    }

    const cleanTitle = title.trim();
    const cleanMessage = message.trim();
    const cleanActionUrl = actionUrl && actionUrl.trim() ? actionUrl.trim() : null;

    // Resolve target worker users
    let targetWorkers = [];

    if (Array.isArray(workerIds) && workerIds.length > 0) {
      // Custom selected workers by IDs / Codes
      const idsParams = workerIds.map(w => String(w).trim());
      const workersRes = await query(`
        SELECT DISTINCT u.id, u.user_code, u.name, u.email, u.phone, d.driver_code, d.zone
        FROM users u
        LEFT JOIN drivers d ON u.id = d.user_id
        WHERE (u.role = 'sanitation_worker' OR u.role = 'driver')
          AND (
            CAST(u.id AS TEXT) = ANY($1)
            OR u.user_code = ANY($1)
            OR CAST(d.id AS TEXT) = ANY($1)
            OR d.driver_code = ANY($1)
          )
      `, [idsParams]);
      targetWorkers = workersRes.rows;
    } else if (zone && zone.trim() !== 'all' && zone.trim() !== 'All') {
      // Filter by zone
      const workersRes = await query(`
        SELECT DISTINCT u.id, u.user_code, u.name, u.email, u.phone, d.driver_code, d.zone
        FROM users u
        JOIN drivers d ON u.id = d.user_id
        WHERE (u.role = 'sanitation_worker' OR u.role = 'driver')
          AND d.zone ILIKE $1
      `, [`%${zone.trim()}%`]);
      targetWorkers = workersRes.rows;
    } else {
      // All sanitation workers
      const workersRes = await query(`
        SELECT DISTINCT u.id, u.user_code, u.name, u.email, u.phone, d.driver_code, d.zone
        FROM users u
        LEFT JOIN drivers d ON u.id = d.user_id
        WHERE u.role = 'sanitation_worker' OR u.role = 'driver'
      `);
      targetWorkers = workersRes.rows;
    }

    if (targetWorkers.length === 0) {
      return sendError(res, 'No sanitation workers found matching the selected broadcast audience.', 404);
    }

    const broadcastId = `BC-${Date.now()}-${Math.round(Math.random() * 1000)}`;
    const notificationType = priority.toLowerCase() === 'urgent' ? 'urgent_broadcast' : 'broadcast';
    const targetType = targetGroup === 'selected' ? 'group' : 'broadcast';

    // Batch insert notifications
    for (const worker of targetWorkers) {
      await query(`
        INSERT INTO notifications (
          user_id, sender_id, title, message, type, priority, target_type, broadcast_id, action_url, is_read
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, FALSE)
      `, [
        worker.id,
        adminUser.id,
        cleanTitle,
        cleanMessage,
        notificationType,
        priority,
        targetType,
        broadcastId,
        cleanActionUrl
      ]);
    }

    return sendSuccess(res, {
      broadcastId,
      title: cleanTitle,
      message: cleanMessage,
      priority,
      actionUrl: cleanActionUrl,
      targetType,
      totalRecipients: targetWorkers.length,
      recipients: targetWorkers.map(w => ({
        userId: w.id,
        userCode: w.driver_code || w.user_code || `WRK-${w.id}`,
        name: w.name,
        email: w.email,
        zone: w.zone
      })),
      sentAt: new Date().toISOString()
    }, `Broadcast notification sent successfully to ${targetWorkers.length} sanitation workers!`, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Send direct notification to an individual worker (Admin only)
 */
export const sendDirectNotification = async (req, res, next) => {
  try {
    const adminUser = req.user;
    const {
      workerId,
      title,
      message,
      priority = 'Normal',
      actionUrl
    } = req.body;

    if (!workerId) {
      return sendError(res, 'Sanitation Worker ID is required', 400);
    }
    if (!title || !title.trim()) {
      return sendError(res, 'Notification title is required', 400);
    }
    if (!message || !message.trim()) {
      return sendError(res, 'Notification message body is required', 400);
    }

    const cleanWorkerId = String(workerId).trim();
    const cleanTitle = title.trim();
    const cleanMessage = message.trim();
    const cleanActionUrl = actionUrl && actionUrl.trim() ? actionUrl.trim() : null;

    // Find the worker
    const workerRes = await query(`
      SELECT u.id, u.user_code, u.name, u.email, u.phone, d.driver_code, d.zone
      FROM users u
      LEFT JOIN drivers d ON u.id = d.user_id
      WHERE (u.role = 'sanitation_worker' OR u.role = 'driver')
        AND (
          CAST(u.id AS TEXT) = $1
          OR u.user_code = $1
          OR CAST(d.id AS TEXT) = $1
          OR d.driver_code = $1
        )
      LIMIT 1
    `, [cleanWorkerId]);

    if (workerRes.rows.length === 0) {
      return sendError(res, `Sanitation worker '${cleanWorkerId}' not found`, 404);
    }

    const targetWorker = workerRes.rows[0];
    const notifType = priority.toLowerCase() === 'urgent' ? 'urgent_direct' : 'direct_message';

    const insertRes = await query(`
      INSERT INTO notifications (
        user_id, sender_id, title, message, type, priority, target_type, broadcast_id, action_url, is_read
      ) VALUES ($1, $2, $3, $4, $5, $6, 'individual', NULL, $7, FALSE)
      RETURNING id, user_id, sender_id, title, message, type, priority, target_type, action_url, is_read, created_at
    `, [
      targetWorker.id,
      adminUser.id,
      cleanTitle,
      cleanMessage,
      notifType,
      priority,
      cleanActionUrl
    ]);

    const createdNotif = insertRes.rows[0];

    return sendSuccess(res, {
      notificationId: createdNotif.id,
      recipient: {
        userId: targetWorker.id,
        userCode: targetWorker.driver_code || targetWorker.user_code || `WRK-${targetWorker.id}`,
        name: targetWorker.name,
        email: targetWorker.email,
        phone: targetWorker.phone,
        zone: targetWorker.zone
      },
      title: cleanTitle,
      message: cleanMessage,
      priority,
      actionUrl: cleanActionUrl,
      sentAt: createdNotif.created_at
    }, `Direct notification sent to ${targetWorker.name}!`, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Get admin notification sent history with aggregated read / delivery status (Admin only)
 */
export const getAdminNotificationHistory = async (req, res, next) => {
  try {
    // 1. Fetch all notifications sent by admin or marked with target_type
    const rawHistory = await query(`
      SELECT n.*,
             u_rec.name AS recipient_name, u_rec.email AS recipient_email, u_rec.user_code AS recipient_user_code,
             u_send.name AS sender_name,
             d.driver_code AS recipient_worker_code, d.zone AS recipient_zone
      FROM notifications n
      JOIN users u_rec ON n.user_id = u_rec.id
      LEFT JOIN users u_send ON n.sender_id = u_send.id
      LEFT JOIN drivers d ON u_rec.id = d.user_id
      WHERE (n.sender_id IS NOT NULL OR n.broadcast_id IS NOT NULL OR n.target_type IN ('broadcast', 'group', 'individual'))
      ORDER BY n.created_at DESC
    `);

    // 2. Group broadcasts and keep individual messages distinct
    const groupedMap = new Map();
    const historyList = [];

    for (const row of rawHistory.rows) {
      if (row.broadcast_id) {
        if (!groupedMap.has(row.broadcast_id)) {
          const groupObj = {
            id: row.broadcast_id,
            broadcastId: row.broadcast_id,
            title: row.title,
            message: row.message,
            priority: row.priority || 'Normal',
            targetType: row.target_type || 'broadcast',
            actionUrl: row.action_url || null,
            senderName: row.sender_name || 'Admin Control Room',
            senderId: row.sender_id,
            createdAt: row.created_at,
            date: new Date(row.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }),
            time: new Date(row.created_at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }),
            totalRecipients: 0,
            readCount: 0,
            recipients: []
          };
          groupedMap.set(row.broadcast_id, groupObj);
          historyList.push(groupObj);
        }

        const group = groupedMap.get(row.broadcast_id);
        group.totalRecipients += 1;
        if (row.is_read) group.readCount += 1;

        group.recipients.push({
          notificationId: row.id,
          userId: row.user_id,
          userCode: row.recipient_worker_code || row.recipient_user_code || `WRK-${row.user_id}`,
          name: row.recipient_name,
          email: row.recipient_email,
          zone: row.recipient_zone,
          isRead: Boolean(row.is_read),
          readAt: row.read_at
        });
      } else {
        // Individual Direct Message
        historyList.push({
          id: `DIR-${row.id}`,
          notificationId: row.id,
          broadcastId: null,
          title: row.title,
          message: row.message,
          priority: row.priority || 'Normal',
          targetType: 'individual',
          actionUrl: row.action_url || null,
          senderName: row.sender_name || 'Admin Control Room',
          senderId: row.sender_id,
          createdAt: row.created_at,
          date: new Date(row.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }),
          time: new Date(row.created_at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }),
          totalRecipients: 1,
          readCount: row.is_read ? 1 : 0,
          recipient: {
            notificationId: row.id,
            userId: row.user_id,
            userCode: row.recipient_worker_code || row.recipient_user_code || `WRK-${row.user_id}`,
            name: row.recipient_name,
            email: row.recipient_email,
            zone: row.recipient_zone,
            isRead: Boolean(row.is_read),
            readAt: row.read_at
          },
          recipients: [{
            notificationId: row.id,
            userId: row.user_id,
            userCode: row.recipient_worker_code || row.recipient_user_code || `WRK-${row.user_id}`,
            name: row.recipient_name,
            email: row.recipient_email,
            zone: row.recipient_zone,
            isRead: Boolean(row.is_read),
            readAt: row.read_at
          }]
        });
      }
    }

    // Sort by latest createdAt
    historyList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return sendSuccess(res, historyList, 'Admin notification history retrieved');
  } catch (error) {
    next(error);
  }
};
