import { pool, query } from '../config/database.js';
import { sendSuccess, sendError } from '../utils/response.js';
import {
  CREDIT_REWARD,
  FRAUD_PENALTY,
  REVERSAL_AMOUNT,
  TRANSACTION_TYPES,
  CREDIT_DECISIONS,
  getBadgeForCredits,
  getBadgeProgress,
  BADGE_TIERS
} from '../config/greenCreditConstants.js';

/**
 * Get current citizen's Green Credits, Badge Level, Progress, and Transaction Ledger
 */
export const getMyGreenCredits = async (req, res, next) => {
  try {
    const citizenId = req.user.id;

    // Fetch user current balance
    const userRes = await query(
      `SELECT id, user_code, name, email, green_credits, created_at FROM users WHERE id = $1`,
      [citizenId]
    );

    if (userRes.rows.length === 0) {
      return sendError(res, 'User not found', 404);
    }

    const user = userRes.rows[0];
    const currentCredits = parseInt(user.green_credits, 10) || 0;
    const badge = getBadgeForCredits(currentCredits);
    const progress = getBadgeProgress(currentCredits);

    // Fetch transactions history
    const txnRes = await query(
      `
      SELECT t.*, 
             c.complaint_number, c.category AS complaint_category, c.address AS complaint_address,
             u.name AS admin_name
      FROM green_credit_transactions t
      LEFT JOIN complaints c ON t.complaint_id = c.id
      LEFT JOIN users u ON t.admin_id = u.id
      WHERE t.citizen_id = $1
      ORDER BY t.created_at DESC
      LIMIT 100
    `,
      [citizenId]
    );

    // Calculate aggregated stats
    const statsRes = await query(
      `
      SELECT 
        COUNT(CASE WHEN transaction_type = 'EARNED' THEN 1 END) AS approved_count,
        COALESCE(SUM(CASE WHEN transaction_type = 'EARNED' THEN amount ELSE 0 END), 0) AS total_earned,
        COUNT(CASE WHEN transaction_type = 'PENALTY' THEN 1 END) AS penalty_count,
        COALESCE(SUM(CASE WHEN transaction_type = 'PENALTY' THEN ABS(amount) ELSE 0 END), 0) AS total_penalized,
        COUNT(CASE WHEN transaction_type = 'REVERSAL' THEN 1 END) AS reversal_count
      FROM green_credit_transactions
      WHERE citizen_id = $1
    `,
      [citizenId]
    );

    const stats = statsRes.rows[0] || {
      approved_count: 0,
      total_earned: 0,
      penalty_count: 0,
      total_penalized: 0,
      reversal_count: 0
    };

    const formattedTransactions = txnRes.rows.map((t) => ({
      id: t.id,
      transactionCode: t.transaction_code,
      complaintId: t.complaint_number || (t.complaint_id ? `#CM${t.complaint_id}` : 'General Adjustment'),
      rawComplaintId: t.complaint_id,
      complaintCategory: t.complaint_category,
      complaintAddress: t.complaint_address,
      transactionType: t.transaction_type,
      amount: parseInt(t.amount, 10),
      previousBalance: parseInt(t.previous_balance, 10),
      newBalance: parseInt(t.new_balance, 10),
      reason: t.reason,
      adminName: t.admin_name || 'Municipal Control Admin',
      createdAt: t.created_at,
      date: new Date(t.created_at).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }),
      time: new Date(t.created_at).toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      })
    }));

    return sendSuccess(
      res,
      {
        balance: currentCredits,
        badge,
        progress,
        stats: {
          approvedCleanups: parseInt(stats.approved_count, 10) || 0,
          totalCreditsEarned: parseInt(stats.total_earned, 10) || 0,
          penaltiesIncurred: parseInt(stats.penalty_count, 10) || 0,
          totalPenaltiesDeducted: parseInt(stats.total_penalized, 10) || 0,
          reversalsCount: parseInt(stats.reversal_count, 10) || 0
        },
        transactions: formattedTransactions,
        badgeTiers: BADGE_TIERS
      },
      'Green Credits and Badge summary retrieved successfully'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Get Green Credit history for a specific citizen (Admin only)
 */
export const getCitizenGreenCredits = async (req, res, next) => {
  try {
    const { id } = req.params;

    const userRes = await query(
      `SELECT id, user_code, name, email, phone, green_credits, created_at FROM users WHERE id = $1 OR user_code ILIKE $1`,
      [id]
    );

    if (userRes.rows.length === 0) {
      return sendError(res, 'Citizen user not found', 404);
    }

    const user = userRes.rows[0];
    const currentCredits = parseInt(user.green_credits, 10) || 0;

    const txnRes = await query(
      `
      SELECT t.*, 
             c.complaint_number, c.category AS complaint_category, c.address AS complaint_address,
             u.name AS admin_name
      FROM green_credit_transactions t
      LEFT JOIN complaints c ON t.complaint_id = c.id
      LEFT JOIN users u ON t.admin_id = u.id
      WHERE t.citizen_id = $1
      ORDER BY t.created_at DESC
    `,
      [user.id]
    );

    return sendSuccess(
      res,
      {
        citizen: {
          id: user.user_code || `USR-${user.id}`,
          dbId: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          balance: currentCredits,
          badge: getBadgeForCredits(currentCredits),
          progress: getBadgeProgress(currentCredits)
        },
        transactions: txnRes.rows.map((t) => ({
          id: t.id,
          transactionCode: t.transaction_code,
          complaintId: t.complaint_number || (t.complaint_id ? `#CM${t.complaint_id}` : 'General Adjustment'),
          transactionType: t.transaction_type,
          amount: parseInt(t.amount, 10),
          previousBalance: parseInt(t.previous_balance, 10),
          newBalance: parseInt(t.new_balance, 10),
          reason: t.reason,
          adminName: t.admin_name || 'Admin',
          createdAt: t.created_at
        }))
      },
      'Citizen Green Credit details retrieved successfully'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Record Admin Final Decision (APPROVED, REJECTED, FRAUD) with atomic transactional guarantees
 */
export const recordCreditDecision = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { complaintId, decision, reason, notes } = req.body;
    const adminId = req.user.id;

    if (!complaintId || !decision) {
      return sendError(res, 'Complaint ID and decision are required', 400);
    }

    const cleanDecision = decision.toUpperCase().trim();
    if (!['APPROVED', 'REJECTED', 'FRAUD'].includes(cleanDecision)) {
      return sendError(res, 'Invalid decision. Allowed values: APPROVED, REJECTED, FRAUD', 400);
    }

    const cleanId = String(complaintId).trim();
    const withHash = cleanId.startsWith('#') ? cleanId : `#${cleanId}`;
    const withoutHash = cleanId.startsWith('#') ? cleanId.substring(1) : cleanId;

    await client.query('BEGIN');

    // 1. Lock and fetch complaint row
    const complaintRes = await client.query(
      `
      SELECT c.*, u.name AS citizen_name, u.email AS citizen_email
      FROM complaints c
      LEFT JOIN users u ON c.citizen_id = u.id
      WHERE c.complaint_number ILIKE $1 
         OR c.complaint_number ILIKE $2 
         OR c.complaint_number ILIKE $3
         OR CAST(c.id AS TEXT) = $1
      FOR UPDATE OF c
    `,
      [cleanId, withHash, withoutHash]
    );

    if (complaintRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, `Complaint ${cleanId} not found`, 404);
    }

    const complaint = complaintRes.rows[0];

    // 2. Prevent duplicate processing
    if (complaint.credit_decision && complaint.credit_decision !== 'REVERSED') {
      await client.query('ROLLBACK');
      return sendError(
        res,
        `This complaint has already been processed with decision: ${complaint.credit_decision}. Use credit reversal if you need to correct an approved reward.`,
        409
      );
    }

    const citizenId = complaint.citizen_id;
    if (!citizenId) {
      await client.query('ROLLBACK');
      return sendError(res, 'No citizen is associated with this complaint report', 400);
    }

    // 3. Lock and fetch citizen row
    const citizenRes = await client.query(
      `SELECT id, name, green_credits FROM users WHERE id = $1 FOR UPDATE`,
      [citizenId]
    );

    if (citizenRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Associated citizen account was not found', 404);
    }

    const citizen = citizenRes.rows[0];
    const prevBalance = parseInt(citizen.green_credits, 10) || 0;

    let amount = 0;
    let txnType = null;
    let notificationTitle = '';
    let notificationMessage = '';
    const finalReason = reason ? `${reason}${notes ? ` - ${notes}` : ''}` : (notes || `Admin verified: ${cleanDecision}`);

    if (cleanDecision === 'APPROVED') {
      amount = CREDIT_REWARD; // +20
      txnType = TRANSACTION_TYPES.EARNED;
      notificationTitle = '🎉 Waste Report Approved (+20 Green Credits)';
      notificationMessage = `Your waste report ${complaint.complaint_number} has been verified and approved by Municipal Control! +${CREDIT_REWARD} Green Credits added to your balance.`;
    } else if (cleanDecision === 'REJECTED') {
      amount = 0;
      txnType = null;
      notificationTitle = 'Waste Report Verification Notice';
      notificationMessage = `Your waste report ${complaint.complaint_number} was reviewed and rejected. Reason: ${finalReason}. No Green Credits were awarded.`;
    } else if (cleanDecision === 'FRAUD') {
      amount = -FRAUD_PENALTY; // -40
      txnType = TRANSACTION_TYPES.PENALTY;
      notificationTitle = '⚠️ Green Credit Penalty Notice (-40 Credits)';
      notificationMessage = `Your submission ${complaint.complaint_number} was marked as suspicious/fraudulent. Reason: ${finalReason}. ${FRAUD_PENALTY} Green Credits were deducted from your account.`;
    }

    const newBalance = prevBalance + amount;
    let transactionId = null;

    // 4. Update Citizen balance if amount != 0
    if (amount !== 0) {
      await client.query(
        `UPDATE users SET green_credits = $1, updated_at = NOW() WHERE id = $2`,
        [newBalance, citizenId]
      );
    }

    // 5. Create immutable Transaction Ledger record if balance changed
    if (txnType) {
      const txnCode = `TXN-GC-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
      const txnRes = await client.query(
        `
        INSERT INTO green_credit_transactions (
          transaction_code, citizen_id, complaint_id, transaction_type, amount, previous_balance, new_balance, reason, admin_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id, transaction_code, created_at
      `,
        [txnCode, citizenId, complaint.id, txnType, amount, prevBalance, newBalance, finalReason, adminId]
      );
      transactionId = txnRes.rows[0].id;
    }

    // 6. Update complaint with decision metadata
    await client.query(
      `
      UPDATE complaints
      SET credit_decision = $1,
          credit_decision_reason = $2,
          credit_decision_by = $3,
          credit_decision_at = NOW(),
          credit_transaction_id = COALESCE($4, credit_transaction_id),
          updated_at = NOW()
      WHERE id = $5
    `,
      [cleanDecision, finalReason, adminId, transactionId, complaint.id]
    );

    // 7. Add entry to complaint status history for audit
    await client.query(
      `
      INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by)
      VALUES ($1, $2, $3, $4)
    `,
      [complaint.id, `Credit: ${cleanDecision}`, `Admin decision: ${cleanDecision} (${amount >= 0 ? `+${amount}` : amount} credits). Reason: ${finalReason}`, adminId]
    );

    // 8. Dispatch notification to citizen
    await client.query(
      `
      INSERT INTO notifications (user_id, sender_id, title, message, type, action_url)
      VALUES ($1, $2, $3, $4, $5, $6)
    `,
      [
        citizenId,
        adminId,
        notificationTitle,
        notificationMessage,
        cleanDecision === 'APPROVED' ? 'reward' : (cleanDecision === 'FRAUD' ? 'alert' : 'info'),
        '/citizen/green-badges'
      ]
    );

    await client.query('COMMIT');

    return sendSuccess(
      res,
      {
        decision: cleanDecision,
        amount,
        previousBalance: prevBalance,
        newBalance,
        transactionId,
        complaintId: complaint.complaint_number,
        citizenName: citizen.name,
        badge: getBadgeForCredits(newBalance),
        progress: getBadgeProgress(newBalance)
      },
      `Decision '${cleanDecision}' recorded successfully (${amount >= 0 ? `+${amount}` : amount} credits)`
    );
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
};

/**
 * Reverse an approved reward (Admin only)
 */
export const reverseCreditDecision = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { complaintId, reason } = req.body;
    const adminId = req.user.id;

    if (!complaintId) {
      return sendError(res, 'Complaint ID is required', 400);
    }

    if (!reason || !reason.trim()) {
      return sendError(res, 'A clear reason is required to execute a credit reversal', 400);
    }

    const cleanId = String(complaintId).trim();
    const withHash = cleanId.startsWith('#') ? cleanId : `#${cleanId}`;
    const withoutHash = cleanId.startsWith('#') ? cleanId.substring(1) : cleanId;

    await client.query('BEGIN');

    // 1. Lock and fetch complaint
    const complaintRes = await client.query(
      `
      SELECT c.*, u.name AS citizen_name 
      FROM complaints c
      LEFT JOIN users u ON c.citizen_id = u.id
      WHERE c.complaint_number ILIKE $1 
         OR c.complaint_number ILIKE $2 
         OR c.complaint_number ILIKE $3
         OR CAST(c.id AS TEXT) = $1
      FOR UPDATE OF c
    `,
      [cleanId, withHash, withoutHash]
    );

    if (complaintRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, `Complaint ${cleanId} not found`, 404);
    }

    const complaint = complaintRes.rows[0];

    if (complaint.credit_decision !== 'APPROVED') {
      await client.query('ROLLBACK');
      return sendError(
        res,
        `Cannot reverse complaint with decision '${complaint.credit_decision || 'PENDING'}'. Only APPROVED rewards can be reversed.`,
        400
      );
    }

    const citizenId = complaint.citizen_id;
    if (!citizenId) {
      await client.query('ROLLBACK');
      return sendError(res, 'No citizen associated with this complaint', 400);
    }

    // 2. Lock citizen row
    const citizenRes = await client.query(
      `SELECT id, name, green_credits FROM users WHERE id = $1 FOR UPDATE`,
      [citizenId]
    );

    if (citizenRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Citizen user not found', 404);
    }

    const citizen = citizenRes.rows[0];
    const prevBalance = parseInt(citizen.green_credits, 10) || 0;
    const amount = REVERSAL_AMOUNT; // -20
    const newBalance = prevBalance + amount;

    // 3. Find original transaction id
    const origTxnRes = await client.query(
      `
      SELECT id FROM green_credit_transactions
      WHERE complaint_id = $1 AND transaction_type = 'EARNED'
      ORDER BY created_at DESC LIMIT 1
    `,
      [complaint.id]
    );
    const origTxnId = origTxnRes.rows[0]?.id || complaint.credit_transaction_id || null;

    // 4. Update citizen balance
    await client.query(
      `UPDATE users SET green_credits = $1, updated_at = NOW() WHERE id = $2`,
      [newBalance, citizenId]
    );

    // 5. Create immutable REVERSAL transaction
    const txnCode = `TXN-GC-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const reversalTxnRes = await client.query(
      `
      INSERT INTO green_credit_transactions (
        transaction_code, citizen_id, complaint_id, transaction_type, amount, previous_balance, new_balance, reason, admin_id, reference_transaction_id
      ) VALUES ($1, $2, $3, 'REVERSAL', $4, $5, $6, $7, $8, $9)
      RETURNING id, transaction_code, created_at
    `,
      [txnCode, citizenId, complaint.id, amount, prevBalance, newBalance, `Reversal: ${reason.trim()}`, adminId, origTxnId]
    );

    // 6. Update complaint status
    await client.query(
      `
      UPDATE complaints
      SET credit_decision = 'REVERSED',
          credit_decision_reason = $1,
          credit_decision_by = $2,
          credit_decision_at = NOW(),
          credit_transaction_id = $3,
          updated_at = NOW()
      WHERE id = $4
    `,
      [`Reversed: ${reason.trim()}`, adminId, reversalTxnRes.rows[0].id, complaint.id]
    );

    // 7. Add history entry
    await client.query(
      `
      INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by)
      VALUES ($1, 'Credit: REVERSED', $2, $3)
    `,
      [complaint.id, `Reward reversed (-20 credits). Reason: ${reason.trim()}`, adminId]
    );

    // 8. Notify citizen
    await client.query(
      `
      INSERT INTO notifications (user_id, sender_id, title, message, type, action_url)
      VALUES ($1, $2, 'Credit Reversal Notice', $3, 'alert', '/citizen/green-badges')
    `,
      [
        citizenId,
        adminId,
        `Your +20 reward for complaint ${complaint.complaint_number} was reversed. Reason: ${reason.trim()}. 20 credits deducted.`
      ]
    );

    await client.query('COMMIT');

    return sendSuccess(
      res,
      {
        decision: 'REVERSED',
        amount,
        previousBalance: prevBalance,
        newBalance,
        transactionId: reversalTxnRes.rows[0].id,
        complaintId: complaint.complaint_number,
        badge: getBadgeForCredits(newBalance),
        progress: getBadgeProgress(newBalance)
      },
      'Credit reward reversed successfully (-20 credits)'
    );
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
};

export default {
  getMyGreenCredits,
  getCitizenGreenCredits,
  recordCreditDecision,
  reverseCreditDecision
};
