import { query } from '../config/database.js';
import { sendSuccess } from '../utils/response.js';

export const getDashboardStats = async (req, res, next) => {
  try {
    // 1. Complaint counts by status
    const statsRes = await query(`
      SELECT 
        COUNT(*) AS total,
        COUNT(CASE WHEN status = 'Pending' THEN 1 END) AS pending,
        COUNT(CASE WHEN status = 'In Progress' OR status = 'Assigned' THEN 1 END) AS in_progress,
        COUNT(CASE WHEN status = 'Completed' OR status = 'Resolved' THEN 1 END) AS completed,
        COUNT(CASE WHEN created_at >= CURRENT_DATE THEN 1 END) AS today_complaints
      FROM complaints
    `);

    // 2. User counts
    const usersRes = await query(`
      SELECT 
        COUNT(CASE WHEN role = 'citizen' THEN 1 END) AS total_citizens,
        COUNT(CASE WHEN role = 'sanitation_worker' OR role = 'driver' THEN 1 END) AS total_workers
      FROM users
    `);

    // 3. Category statistics
    const catRes = await query(`
      SELECT category, COUNT(*) as count 
      FROM complaints 
      GROUP BY category
    `);

    const byType = {
      Plastic: 0,
      Garbage: 0,
      Waste: 0,
      Other: 0
    };

    catRes.rows.forEach(r => {
      const cat = r.category;
      if (byType[cat] !== undefined) {
        byType[cat] = parseInt(r.count, 10);
      } else {
        byType.Other += parseInt(r.count, 10);
      }
    });

    const categoryBreakdown = [
      { name: 'Plastic', value: byType.Plastic, color: '#3B82F6' },
      { name: 'Garbage', value: byType.Garbage, color: '#C25E2B' },
      { name: 'Waste', value: byType.Waste, color: '#14B8A6' },
      { name: 'Other', value: byType.Other, color: '#EAB308' }
    ];

    // 4. Monthly trend
    const monthlyTrend = [
      { month: 'Jan', Reported: 45, Resolved: 40 },
      { month: 'Feb', Reported: 52, Resolved: 48 },
      { month: 'Mar', Reported: 68, Resolved: 64 },
      { month: 'Apr', Reported: 85, Resolved: 79 },
      { month: 'May', Reported: 120, Resolved: 108 },
      { month: 'Jun', Reported: 95, Resolved: 90 }
    ];

    const totalWorkers = parseInt(usersRes.rows[0].total_workers, 10) || 0;
    const stats = {
      total: parseInt(statsRes.rows[0].total, 10) || 0,
      pending: parseInt(statsRes.rows[0].pending, 10) || 0,
      inProgress: parseInt(statsRes.rows[0].in_progress, 10) || 0,
      completed: parseInt(statsRes.rows[0].completed, 10) || 0,
      todayComplaints: parseInt(statsRes.rows[0].today_complaints, 10) || 0,
      totalCitizens: parseInt(usersRes.rows[0].total_citizens, 10) || 0,
      totalWorkers: totalWorkers,
      totalDrivers: totalWorkers,
      byType,
      categoryBreakdown,
      monthlyTrend
    };

    return sendSuccess(res, stats, 'Admin dashboard statistics retrieved');
  } catch (error) {
    next(error);
  }
};
