import { query, pool } from '../config/database.js';
import { hashPassword } from './hash.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const seedDatabase = async () => {
  console.log('[Seed] Starting clean database reset and seeding...');

  try {
    // 0. Ensure full schema exists
    const schemaPath = path.join(__dirname, '../config/schema.sql');
    if (fs.existsSync(schemaPath)) {
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      await pool.query(schemaSql);
      console.log('[Seed] ✓ Schema definitions synchronized.');
    }

    // Truncate all tables cleanly
    await query(`
      TRUNCATE TABLE 
        green_credit_transactions, 
        complaint_status_history, 
        driver_tasks, 
        driver_locations, 
        waste_reports, 
        notifications, 
        complaints, 
        vehicles, 
        drivers, 
        users 
      RESTART IDENTITY CASCADE;
    `);
    console.log('[Seed] ✓ All tables flushed cleanly.');

    // 1. Hash passwords
    const marmikAdminPass = await hashPassword('mrs@123');
    const yashAdminPass = await hashPassword('ykb@123');
    const adminPassExample = await hashPassword('Admin@123');
    const standardPass = await hashPassword('123456');
    const citizenPassExample = await hashPassword('Citizen@123');
    const driverPassExample = await hashPassword('Driver@123');
    const nirmalamDefaultPass = await hashPassword('Password@123');

    // 2. Insert Users
    const usersData = [
      // Admins
      ['ADM-001', 'Marmik Suthar', 'sutharmarmik1511@gmail.com', '+91 98000 15110', marmikAdminPass, 'admin', 'Municipal Corporation HQ, Danapith', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0],
      ['ADM-002', 'Yash Bhavsar', 'bhavsaryash823@gmail.com', '+91 98000 15111', yashAdminPass, 'admin', 'Municipal Corporation HQ, Danapith', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0],
      ['ADM-003', 'System Administrator', 'admin@example.com', '+91 98000 15112', adminPassExample, 'admin', 'Municipal Control Room, Danapith', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0],
      ['ADM-004', 'Municipal Admin', 'admin@gmail.com', '+91 98000 15113', standardPass, 'admin', 'Municipal Control Room, Danapith', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0],
      
      // Citizens
      ['USR-001', 'Rahul Patel', 'citizen@example.com', '+91 98765 43210', citizenPassExample, 'citizen', '102, Green Meadows, SG Highway', 'Ahmedabad', null, null, 20],
      ['USR-002', 'Rahul Patel', 'citizen@gmail.com', '+91 98765 43210', standardPass, 'citizen', '102, Green Meadows, SG Highway', 'Ahmedabad', null, null, 0],
      ['USR-003', 'Pooja Dave', 'pooja.citizen@gmail.com', '+91 97234 11223', standardPass, 'citizen', 'B-404, Shivalik Residency, Bopal', 'Ahmedabad', null, null, 20],
      ['USR-009', 'Aarav Mehta', 'aarav.mehta@nirmalam.in', '+91 98250 11223', nirmalamDefaultPass, 'citizen', '302, Palm Greens, Prahlad Nagar', 'Ahmedabad', null, null, 0],
      ['USR-010', 'Neha Shah', 'neha.shah@nirmalam.in', '+91 98251 44556', nirmalamDefaultPass, 'citizen', 'B-12, Surya Flats, Navrangpura', 'Ahmedabad', null, null, 0],
      ['USR-011', 'Karan Joshi', 'karan.joshi@nirmalam.in', '+91 98252 77889', nirmalamDefaultPass, 'citizen', '45, Shanti Sadan, Chandkheda', 'Ahmedabad', null, null, 0],
      ['USR-012', 'Priya Trivedi', 'priya.trivedi@nirmalam.in', '+91 98253 99001', nirmalamDefaultPass, 'citizen', 'C-501, Green Acre, Thaltej', 'Ahmedabad', null, null, 0],

      // Sanitation Workers & Drivers
      ['USR-004', 'Mahesh Sharma', 'driver@example.com', '+91 94231 77889', driverPassExample, 'driver', 'Sector 4, GIDC Colony', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0],
      ['USR-005', 'Mahesh Sharma', 'driver@gmail.com', '+91 94231 77889', standardPass, 'driver', 'Sector 4, GIDC Colony', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0],
      ['USR-006', 'Suresh Verma', 'suresh.driver@gmail.com', '+91 93120 44556', standardPass, 'driver', 'Ranip, Ahmedabad', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0],
      ['USR-007', 'Ramesh Solanki', 'ramesh.driver@gmail.com', '+91 98111 22334', standardPass, 'driver', 'Maninagar, Ahmedabad', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0],
      ['USR-008', 'Vikram Singh', 'vikram.driver@gmail.com', '+91 99222 33445', standardPass, 'driver', 'Naroda, Ahmedabad', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0],
      ['WRK-005', 'Anil Rathod', 'anil.worker@nirmalam.in', '+91 97120 12345', nirmalamDefaultPass, 'sanitation_worker', 'Worker Staff Colony, Danapith', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0],
      ['WRK-006', 'Dinesh Vaghela', 'dinesh.worker@nirmalam.in', '+91 97121 23456', nirmalamDefaultPass, 'sanitation_worker', 'Municipal Staff Quarters, Dudheshwar', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0],
      ['WRK-007', 'Rajesh Makwana', 'rajesh.worker@nirmalam.in', '+91 97122 34567', nirmalamDefaultPass, 'sanitation_worker', 'Sanitation Depot, Vasna', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0],
      ['WRK-008', 'Bharat Chavda', 'bharat.worker@nirmalam.in', '+91 97123 45678', nirmalamDefaultPass, 'sanitation_worker', 'GIDC Quarters, Naroda', 'Ahmedabad', 'Solid Waste Management Dept.', null, 0]
    ];

    for (const u of usersData) {
      await query(`
        INSERT INTO users (user_code, name, email, phone, password, role, address, city, department, profile_image, green_credits)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (email) DO UPDATE SET
          name = EXCLUDED.name,
          phone = EXCLUDED.phone,
          password = EXCLUDED.password,
          role = EXCLUDED.role,
          address = EXCLUDED.address,
          city = EXCLUDED.city,
          department = EXCLUDED.department,
          profile_image = EXCLUDED.profile_image,
          green_credits = EXCLUDED.green_credits;
      `, u);
    }
    console.log('[Seed] ✓ Users seeded successfully.');

    // Fetch user IDs for relations
    const usersRes = await query(`SELECT id, email, user_code FROM users`);
    const userMap = {};
    usersRes.rows.forEach(r => {
      userMap[r.email] = r.id;
      userMap[r.user_code] = r.id;
    });

    // 3. Insert Drivers
    const driversData = [
      ['DRV-001', userMap['driver@example.com'] || userMap['driver@gmail.com'], 'GJ-01-AB-1234', 'Compactor Truck', 'VEH-001', 'North-West Zone (Gota / Thaltej / SG Highway)', 'Active', 4.8, 142, 3, 23.0784, 72.5081],
      ['DRV-002', userMap['suresh.driver@gmail.com'], 'GJ-01-CD-5678', 'Dumper Tipper', 'VEH-002', 'West Zone (Bopal / Prahlad Nagar)', 'Active', 4.6, 98, 2, 23.0338, 72.4633],
      ['DRV-003', userMap['ramesh.driver@gmail.com'], 'GJ-01-EF-9012', 'Mini Waste Truck', 'VEH-003', 'South Zone (Maninagar / Isanpur)', 'Active', 4.9, 175, 1, 23.0090, 72.5075],
      ['DRV-004', userMap['vikram.driver@gmail.com'], 'GJ-01-GH-3456', 'Electric Auto Tipper', 'VEH-004', 'East Zone (Naroda / Odhav)', 'On Leave', 4.5, 64, 0, 23.0650, 72.5500],
      ['DRV-005', userMap['anil.worker@nirmalam.in'], 'GJ-01-JK-7890', 'Compactor Truck', 'VEH-005', 'Central Zone (Lal Darwaja / Danapith / Relief Road)', 'Active', 4.9, 210, 0, 23.0225, 72.5714],
      ['DRV-006', userMap['dinesh.worker@nirmalam.in'], 'GJ-01-LM-3456', 'Dumper Tipper', 'VEH-006', 'North Zone (Sabarmati / Chandkheda / Motera)', 'Active', 4.8, 185, 0, 23.0825, 72.5850],
      ['DRV-007', userMap['rajesh.worker@nirmalam.in'], 'GJ-01-NP-5678', 'Mini Waste Truck', 'VEH-007', 'South-West Zone (Vejalpur / Vasna / Paldi)', 'Active', 4.7, 160, 0, 23.0065, 72.5410],
      ['DRV-008', userMap['bharat.worker@nirmalam.in'], 'GJ-01-RS-9012', 'Electric Auto Tipper', 'VEH-008', 'North-East Zone (Nikol / Naroda / Bapunagar)', 'Active', 4.9, 220, 0, 23.0650, 72.6500]
    ];

    for (const d of driversData) {
      await query(`
        INSERT INTO drivers (driver_code, user_id, vehicle_number, vehicle_type, vehicle_id, zone, availability_status, rating, completed_tasks, active_tasks, latitude, longitude)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT (driver_code) DO UPDATE SET
          user_id = EXCLUDED.user_id,
          vehicle_number = EXCLUDED.vehicle_number,
          vehicle_type = EXCLUDED.vehicle_type,
          vehicle_id = EXCLUDED.vehicle_id,
          zone = EXCLUDED.zone,
          availability_status = EXCLUDED.availability_status,
          rating = EXCLUDED.rating,
          completed_tasks = EXCLUDED.completed_tasks,
          active_tasks = EXCLUDED.active_tasks,
          latitude = EXCLUDED.latitude,
          longitude = EXCLUDED.longitude;
      `, d);
    }
    console.log('[Seed] ✓ Drivers & Workers seeded successfully.');

    // Fetch driver IDs
    const driverRes = await query(`SELECT id, driver_code FROM drivers`);
    const driverMap = {};
    driverRes.rows.forEach(r => {
      driverMap[r.driver_code] = r.id;
    });

    // 4. Insert Vehicles
    const vehiclesData = [
      ['VEH-001', 'GJ-01-AB-1234', 'Compactor Truck (Heavy)', '8.5 Tonnes', 'CNG', driverMap['DRV-001'], 'In Transit', '15 Feb 2026', 'GPS-TRK-8821'],
      ['VEH-002', 'GJ-01-CD-5678', 'Dumper Tipper (Medium)', '5.0 Tonnes', 'Diesel', driverMap['DRV-002'], 'In Transit', '20 Feb 2026', 'GPS-TRK-4412'],
      ['VEH-003', 'GJ-01-EF-9012', 'Mini Waste Truck (Light)', '2.5 Tonnes', 'Electric', driverMap['DRV-003'], 'Available', '02 Feb 2026', 'GPS-TRK-1092'],
      ['VEH-004', 'GJ-01-GH-3456', 'Electric Auto Tipper', '1.2 Tonnes', 'Electric', driverMap['DRV-004'], 'Under Maintenance', '10 Feb 2026', 'GPS-TRK-3341'],
      ['VEH-005', 'GJ-01-JK-7890', 'Compactor Truck', '8.5 Tonnes', 'CNG', driverMap['DRV-005'], 'Available', '18 Feb 2026', 'GPS-TRK-5521'],
      ['VEH-006', 'GJ-01-LM-3456', 'Dumper Tipper', '5.0 Tonnes', 'Diesel', driverMap['DRV-006'], 'Available', '19 Feb 2026', 'GPS-TRK-6632'],
      ['VEH-007', 'GJ-01-NP-5678', 'Mini Waste Truck', '2.5 Tonnes', 'Electric', driverMap['DRV-007'], 'Available', '14 Feb 2026', 'GPS-TRK-7743'],
      ['VEH-008', 'GJ-01-RS-9012', 'Electric Auto Tipper', '1.2 Tonnes', 'Electric', driverMap['DRV-008'], 'Available', '21 Feb 2026', 'GPS-TRK-8854']
    ];

    for (const v of vehiclesData) {
      await query(`
        INSERT INTO vehicles (vehicle_code, vehicle_number, type, capacity, fuel_type, assigned_driver_id, status, last_service, gps_device_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (vehicle_number) DO UPDATE SET
          vehicle_code = EXCLUDED.vehicle_code,
          type = EXCLUDED.type,
          capacity = EXCLUDED.capacity,
          fuel_type = EXCLUDED.fuel_type,
          assigned_driver_id = EXCLUDED.assigned_driver_id,
          status = EXCLUDED.status,
          last_service = EXCLUDED.last_service,
          gps_device_id = EXCLUDED.gps_device_id;
      `, v);
    }
    console.log('[Seed] ✓ Vehicles seeded successfully.');

    // 5. Insert Base Complaints across Ahmedabad
    const citizenId1 = userMap['citizen@gmail.com'] || userMap['citizen@example.com'];
    const citizenId2 = userMap['pooja.citizen@gmail.com'] || citizenId1;
    const adminId = userMap['sutharmarmik1511@gmail.com'] || userMap['admin@gmail.com'];

    const complaintsData = [
      {
        num: '#CM20260001',
        citId: citizenId1,
        title: 'Plastic Waste near park',
        desc: 'Plastic Waste near park and jogging track, blocking rainwater drainage.',
        cat: 'Plastic',
        prio: 'High',
        img: 'https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&q=80&w=600',
        proof: null,
        lat: 23.1118,
        lng: 72.5350,
        addr: 'Gota, Ahmedabad',
        status: 'Pending',
        drvId: null,
        remarks: '',
        history: [
          { status: 'Reported', remarks: 'Complaint submitted by citizen', by: citizenId1, date: '2026-02-12T09:30:00Z' }
        ]
      },
      {
        num: '#CM20260002',
        citId: citizenId1,
        title: 'Garbage on Road corner',
        desc: 'Garbage on Road corner spilling over pedestrian walkway.',
        cat: 'Garbage',
        prio: 'Medium',
        img: 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&q=80&w=600',
        proof: null,
        lat: 23.0784,
        lng: 72.5081,
        addr: 'Science City Road, Sola, Ahmedabad',
        status: 'In Progress',
        drvId: driverMap['DRV-001'],
        remarks: 'Driver is on the way with compactor truck.',
        history: [
          { status: 'Reported', remarks: 'Complaint submitted by citizen', by: citizenId1, date: '2026-02-11T14:15:00Z' },
          { status: 'Admin Reviewed', remarks: 'Verified by Municipal Control Room', by: adminId, date: '2026-02-11T15:00:00Z' },
          { status: 'Driver Assigned', remarks: 'Assigned to Mahesh Sharma (GJ-01-AB-1234)', by: adminId, date: '2026-02-11T15:30:00Z' },
          { status: 'Driver Accepted', remarks: 'Driver acknowledged task', by: userMap['driver@gmail.com'], date: '2026-02-11T15:45:00Z' },
          { status: 'On The Way', remarks: 'Truck en route to Science City Rd', by: userMap['driver@gmail.com'], date: '2026-02-11T16:10:00Z' }
        ]
      },
      {
        num: '#CM20260003',
        citId: citizenId1,
        title: 'Overflowing Dustbin',
        desc: 'Overflowing Dustbin near commercial market complex.',
        cat: 'Waste',
        prio: 'Low',
        img: 'https://images.unsplash.com/photo-1528323273322-d81458248d40?auto=format&fit=crop&q=80&w=600',
        proof: 'https://images.unsplash.com/photo-1591195853828-11db59a44f6b?auto=format&fit=crop&q=80&w=600',
        lat: 23.0338,
        lng: 72.4633,
        addr: 'Bopal, Ahmedabad',
        status: 'Completed',
        drvId: driverMap['DRV-001'],
        remarks: 'Bin emptied completely and surrounding area sanitized.',
        creditDecision: 'APPROVED',
        creditDecisionReason: 'Verified and cleaned by municipal worker',
        history: [
          { status: 'Reported', remarks: 'Complaint submitted by citizen', by: citizenId1, date: '2026-02-10T11:00:00Z' },
          { status: 'Admin Reviewed', remarks: 'Reviewed by admin', by: adminId, date: '2026-02-10T11:30:00Z' },
          { status: 'Driver Assigned', remarks: 'Assigned to Mahesh Sharma', by: adminId, date: '2026-02-10T12:00:00Z' },
          { status: 'Driver Accepted', remarks: 'Driver accepted pickup', by: userMap['driver@gmail.com'], date: '2026-02-10T12:15:00Z' },
          { status: 'On The Way', remarks: 'Truck departed depot', by: userMap['driver@gmail.com'], date: '2026-02-10T12:45:00Z' },
          { status: 'Waste Collected', remarks: 'Waste loaded into compactor', by: userMap['driver@gmail.com'], date: '2026-02-10T13:20:00Z' },
          { status: 'Resolved', remarks: 'Site cleaned and verified', by: userMap['driver@gmail.com'], date: '2026-02-10T13:35:00Z' }
        ]
      },
      {
        num: '#CM20260004',
        citId: citizenId2,
        title: 'Mixed Waste in residential area',
        desc: 'Mixed Waste in residential area causing foul odor and health hazard.',
        cat: 'Mixed',
        prio: 'High',
        img: 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&q=80&w=600',
        proof: 'https://images.unsplash.com/photo-1591195853828-11db59a44f6b?auto=format&fit=crop&q=80&w=600',
        lat: 23.0090,
        lng: 72.5075,
        addr: 'Maninagar, Ahmedabad',
        status: 'Completed',
        drvId: driverMap['DRV-003'],
        remarks: 'Waste collected and area sanitized thoroughly.',
        creditDecision: 'APPROVED',
        creditDecisionReason: 'Verified cleanup completed',
        history: [
          { status: 'Reported', remarks: 'Reported via citizen mobile app', by: citizenId2, date: '2026-02-09T08:45:00Z' },
          { status: 'Resolved', remarks: 'Resolved by Ramesh Solanki', by: userMap['ramesh.driver@gmail.com'], date: '2026-02-09T11:15:00Z' }
        ]
      },
      {
        num: '#CM20260005',
        citId: citizenId1,
        title: 'E-Waste Dumped in open ground',
        desc: 'Old computer monitors and batteries dumped improperly near school.',
        cat: 'E-Waste',
        prio: 'High',
        img: 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&q=80&w=600',
        proof: null,
        lat: 23.0715,
        lng: 72.5180,
        addr: 'Thaltej, Ahmedabad',
        status: 'Pending',
        drvId: null,
        remarks: '',
        history: [
          { status: 'Reported', remarks: 'E-waste dump flagged by citizen', by: citizenId1, date: '2026-02-14T10:00:00Z' }
        ]
      },
      {
        num: '#CM20260006',
        citId: citizenId2,
        title: 'Organic Market Waste Dump',
        desc: 'Vegetable and fruit market waste rotting near residential gate.',
        cat: 'Organic',
        prio: 'Medium',
        img: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600',
        proof: null,
        lat: 23.0225,
        lng: 72.5714,
        addr: 'Lal Darwaja, Ahmedabad',
        status: 'Assigned',
        drvId: driverMap['DRV-005'],
        remarks: 'Assigned to Anil Rathod for immediate pickup.',
        history: [
          { status: 'Reported', remarks: 'Market waste report logged', by: citizenId2, date: '2026-02-14T11:30:00Z' },
          { status: 'Assigned', remarks: 'Assigned to Anil Rathod', by: adminId, date: '2026-02-14T11:45:00Z' }
        ]
      }
    ];

    for (const c of complaintsData) {
      let mlPayload = null;
      if (c.status === 'Completed') {
        mlPayload = JSON.stringify({
          proof_verification: {
            proof_captured_at: c.history?.[c.history.length - 1]?.date || '2026-02-10T13:30:00Z',
            proof_submitted_at: c.history?.[c.history.length - 1]?.date || '2026-02-10T13:35:00Z',
            submitted_by: 'Sanitation Worker',
            submitter_role: 'sanitation_worker',
            is_live_capture: true,
            latitude: c.lat,
            longitude: c.lng,
            location: c.addr
          }
        });
      }

      const compRes = await query(`
        INSERT INTO complaints (complaint_number, citizen_id, title, description, category, priority, image, proof_image, latitude, longitude, address, status, assigned_driver_id, remarks, credit_decision, credit_decision_reason, credit_decision_by, credit_decision_at, ml_data, resolved_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
        ON CONFLICT (complaint_number) DO UPDATE SET
          title = EXCLUDED.title,
          description = EXCLUDED.description,
          category = EXCLUDED.category,
          priority = EXCLUDED.priority,
          image = EXCLUDED.image,
          proof_image = EXCLUDED.proof_image,
          latitude = EXCLUDED.latitude,
          longitude = EXCLUDED.longitude,
          address = EXCLUDED.address,
          status = EXCLUDED.status,
          assigned_driver_id = EXCLUDED.assigned_driver_id,
          remarks = EXCLUDED.remarks,
          credit_decision = EXCLUDED.credit_decision,
          credit_decision_reason = EXCLUDED.credit_decision_reason,
          ml_data = EXCLUDED.ml_data,
          resolved_at = EXCLUDED.resolved_at
        RETURNING id;
      `, [
        c.num, c.citId, c.title, c.desc, c.cat, c.prio, c.img, c.proof, c.lat, c.lng, c.addr, c.status, c.drvId, c.remarks,
        c.creditDecision || null, c.creditDecisionReason || null, c.creditDecision ? adminId : null, c.creditDecision ? new Date() : null,
        mlPayload, c.status === 'Completed' ? new Date().toISOString() : null
      ]);

      const complaintId = compRes.rows[0]?.id;

      if (complaintId && c.creditDecision === 'APPROVED') {
        // Insert sample transaction for approved seeded complaint
        await query(`
          INSERT INTO green_credit_transactions (transaction_code, citizen_id, complaint_id, transaction_type, amount, previous_balance, new_balance, reason, admin_id)
          VALUES ($1, $2, $3, 'EARNED', 20, 0, 20, $4, $5)
          ON CONFLICT (transaction_code) DO NOTHING;
        `, [`TXN-GC-${c.num.replace('#', '')}`, c.citId, complaintId, 'Initial verified cleanup reward', adminId]);
      }

      if (complaintId && c.history) {
        for (const h of c.history) {
          await query(`
            INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by, created_at)
            VALUES ($1, $2, $3, $4, $5);
          `, [complaintId, h.status, h.remarks, h.by, h.date || new Date().toISOString()]);
        }
      }
    }
    console.log('[Seed] ✓ Complaints and transactions seeded successfully.');

    // 6. Insert initial notifications
    await query(`
      INSERT INTO notifications (user_id, title, message, type, action_url)
      VALUES 
        ($1, '🎉 Welcome to Nirmalam!', 'Earn Green Credits and achieve prestigious civic badges with every cleaned waste report.', 'reward', '/citizen/green-badges'),
        ($2, '🎉 Welcome to Nirmalam!', 'Earn Green Credits and achieve prestigious civic badges with every cleaned waste report.', 'reward', '/citizen/green-badges');
    `, [citizenId1, citizenId2]);
    console.log('[Seed] ✓ Notifications seeded successfully.');

    console.log('\n[Seed] ========================================================');
    console.log('[Seed]  DATABASE RESET AND SEEDING COMPLETED SUCCESSFULLY!   ');
    console.log('[Seed] ========================================================\n');
  } catch (error) {
    console.error('[Seed Error]:', error);
    throw error;
  }
};

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

export default seedDatabase;
