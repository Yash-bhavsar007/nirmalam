import { query, pool } from '../config/database.js';
import { hashPassword } from './hash.js';

export const seedDatabase = async () => {
  console.log('[Seed] Starting database seeding...');

  try {
    // Truncate tables first to ensure clean seed without conflicts
    await query(`
      TRUNCATE TABLE complaint_status_history, driver_tasks, waste_reports, notifications, complaints, vehicles, drivers, users RESTART IDENTITY CASCADE;
    `);

    // 1. Hash passwords
    const fixedAdminPass = await hashPassword('mrs@123');
    const adminPassExample = await hashPassword('Admin@123');
    const standardPass = await hashPassword('123456');
    const citizenPassExample = await hashPassword('Citizen@123');
    const driverPassExample = await hashPassword('Driver@123');

    // 2. Insert Users
    const usersData = [
      // Admins
      ['ADM-001', 'Marmik Suthar', 'sutharmarmik1511@gmail.com', '+91 98000 15110', fixedAdminPass, 'admin', 'Municipal Corporation HQ, Danapith', 'Ahmedabad', 'Solid Waste Management Dept.', null],
      ['ADM-002', 'System Administrator', 'admin@example.com', '+91 98000 15111', adminPassExample, 'admin', 'Municipal Control Room, Danapith', 'Ahmedabad', 'Solid Waste Management Dept.', null],
      ['ADM-003', 'Municipal Admin', 'admin@gmail.com', '+91 98000 15112', standardPass, 'admin', 'Municipal Control Room, Danapith', 'Ahmedabad', 'Solid Waste Management Dept.', null],
      
      // Citizens (no preset photos - customizable by user)
      ['USR-001', 'Rahul Patel', 'citizen@example.com', '+91 98765 43210', citizenPassExample, 'citizen', '102, Green Meadows, SG Highway', 'Ahmedabad', null, null],
      ['USR-002', 'Rahul Patel', 'citizen@gmail.com', '+91 98765 43210', standardPass, 'citizen', '102, Green Meadows, SG Highway', 'Ahmedabad', null, null],
      ['USR-003', 'Pooja Dave', 'pooja.citizen@gmail.com', '+91 97234 11223', standardPass, 'citizen', 'B-404, Shivalik Residency, Bopal', 'Ahmedabad', null, null],

      // Drivers (no preset photos - customizable by user)
      ['USR-004', 'Mahesh Sharma', 'driver@example.com', '+91 94231 77889', driverPassExample, 'driver', 'Sector 4, GIDC Colony', 'Ahmedabad', null, null],
      ['USR-005', 'Mahesh Sharma', 'driver@gmail.com', '+91 94231 77889', standardPass, 'driver', 'Sector 4, GIDC Colony', 'Ahmedabad', null, null],
      ['USR-006', 'Suresh Verma', 'suresh.driver@gmail.com', '+91 93120 44556', standardPass, 'driver', 'Ranip, Ahmedabad', 'Ahmedabad', null, null],
      ['USR-007', 'Ramesh Solanki', 'ramesh.driver@gmail.com', '+91 98111 22334', standardPass, 'driver', 'Maninagar, Ahmedabad', 'Ahmedabad', null, null],
      ['USR-008', 'Vikram Singh', 'vikram.driver@gmail.com', '+91 99222 33445', standardPass, 'driver', 'Naroda, Ahmedabad', 'Ahmedabad', null, null],
    ];

    for (const u of usersData) {
      await query(`
        INSERT INTO users (user_code, name, email, phone, password, role, address, city, department, profile_image)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (email) DO UPDATE SET
          name = EXCLUDED.name,
          phone = EXCLUDED.phone,
          password = EXCLUDED.password,
          role = EXCLUDED.role,
          address = EXCLUDED.address,
          city = EXCLUDED.city,
          department = EXCLUDED.department,
          profile_image = EXCLUDED.profile_image
      `, u);
    }
    console.log('[Seed] Users seeded successfully.');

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
      ['DRV-004', userMap['vikram.driver@gmail.com'], 'GJ-01-GH-3456', 'Electric Auto Tipper', 'VEH-004', 'East Zone (Naroda / Odhav)', 'On Leave', 4.5, 64, 0, 23.0650, 72.5500]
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
          longitude = EXCLUDED.longitude
      `, d);
    }
    console.log('[Seed] Drivers seeded successfully.');

    // Fetch driver IDs
    const driverRes = await query(`SELECT id, driver_code FROM drivers`);
    const driverMap = {};
    driverRes.rows.forEach(r => {
      driverMap[r.driver_code] = r.id;
    });

    // 4. Insert Vehicles
    const vehiclesData = [
      ['VEH-001', 'GJ-01-AB-1234', 'Compactor Truck (Heavy)', '8.5 Tonnes', 'CNG', driverMap['DRV-001'], 'In Transit', '15 Apr 2024', 'GPS-TRK-8821'],
      ['VEH-002', 'GJ-01-CD-5678', 'Dumper Tipper (Medium)', '5.0 Tonnes', 'Diesel', driverMap['DRV-002'], 'In Transit', '20 Mar 2024', 'GPS-TRK-4412'],
      ['VEH-003', 'GJ-01-EF-9012', 'Mini Waste Truck (Light)', '2.5 Tonnes', 'Electric', driverMap['DRV-003'], 'Available', '02 May 2024', 'GPS-TRK-1092'],
      ['VEH-004', 'GJ-01-GH-3456', 'Electric Auto Tipper', '1.2 Tonnes', 'Electric', driverMap['DRV-004'], 'Under Maintenance', '10 May 2024', 'GPS-TRK-3341'],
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
          gps_device_id = EXCLUDED.gps_device_id
      `, v);
    }
    console.log('[Seed] Vehicles seeded successfully.');

    // 5. Insert Complaints
    const citizenId1 = userMap['citizen@gmail.com'] || userMap['citizen@example.com'];
    const citizenId2 = userMap['pooja.citizen@gmail.com'] || citizenId1;
    const adminId = userMap['admin@gmail.com'] || userMap['admin@example.com'];

    const complaintsData = [
      {
        num: '#CM2024001',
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
          { status: 'Reported', remarks: 'Complaint submitted by citizen', by: citizenId1, date: '2024-05-12T09:30:00Z' }
        ]
      },
      {
        num: '#CM2024002',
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
          { status: 'Reported', remarks: 'Complaint submitted by citizen', by: citizenId1, date: '2024-05-11T14:15:00Z' },
          { status: 'Admin Reviewed', remarks: 'Verified by Municipal Control Room', by: adminId, date: '2024-05-11T15:00:00Z' },
          { status: 'Driver Assigned', remarks: 'Assigned to Mahesh Sharma (GJ-01-AB-1234)', by: adminId, date: '2024-05-11T15:30:00Z' },
          { status: 'Driver Accepted', remarks: 'Driver acknowledged task', by: userMap['driver@gmail.com'], date: '2024-05-11T15:45:00Z' },
          { status: 'On The Way', remarks: 'Truck en route to Science City Rd', by: userMap['driver@gmail.com'], date: '2024-05-11T16:10:00Z' }
        ]
      },
      {
        num: '#CM2024003',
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
        history: [
          { status: 'Reported', remarks: 'Complaint submitted by citizen', by: citizenId1, date: '2024-05-10T11:00:00Z' },
          { status: 'Admin Reviewed', remarks: 'Reviewed by admin', by: adminId, date: '2024-05-10T11:30:00Z' },
          { status: 'Driver Assigned', remarks: 'Assigned to Mahesh Sharma', by: adminId, date: '2024-05-10T12:00:00Z' },
          { status: 'Driver Accepted', remarks: 'Driver accepted pickup', by: userMap['driver@gmail.com'], date: '2024-05-10T12:15:00Z' },
          { status: 'On The Way', remarks: 'Truck departed depot', by: userMap['driver@gmail.com'], date: '2024-05-10T12:45:00Z' },
          { status: 'Waste Collected', remarks: 'Waste loaded into compactor', by: userMap['driver@gmail.com'], date: '2024-05-10T13:20:00Z' },
          { status: 'Resolved', remarks: 'Site cleaned and verified', by: userMap['driver@gmail.com'], date: '2024-05-10T13:35:00Z' }
        ]
      },
      {
        num: '#CM2024004',
        citId: citizenId2,
        title: 'Plastic Waste and packaging bags',
        desc: 'Plastic Waste and polythene packaging bags dumped along highway fence.',
        cat: 'Plastic',
        prio: 'High',
        img: 'https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&q=80&w=600',
        proof: null,
        lat: 23.0525,
        lng: 72.5120,
        addr: 'SG Highway, Bodakdev, Ahmedabad',
        status: 'Pending',
        drvId: null,
        remarks: '',
        history: [
          { status: 'Reported', remarks: 'Reported by citizen Pooja Dave', by: citizenId2, date: '2024-05-09T08:20:00Z' }
        ]
      },
      {
        num: '#CM2024005',
        citId: citizenId2,
        title: 'Wet waste accumulation',
        desc: 'Accumulated food and vegetable market wet waste creating foul odor.',
        cat: 'Garbage',
        prio: 'Medium',
        img: 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&q=80&w=600',
        proof: null,
        lat: 23.0350,
        lng: 72.5290,
        addr: 'Vastrapur Lake Road, Ahmedabad',
        status: 'In Progress',
        drvId: driverMap['DRV-002'],
        remarks: 'Dumper tipper assigned, cleanup ongoing.',
        history: [
          { status: 'Reported', remarks: 'Submitted by citizen', by: citizenId2, date: '2024-05-08T10:00:00Z' },
          { status: 'Driver Assigned', remarks: 'Assigned to Suresh Verma', by: adminId, date: '2024-05-08T11:00:00Z' },
          { status: 'On The Way', remarks: 'Driver en route', by: userMap['suresh.driver@gmail.com'], date: '2024-05-08T11:30:00Z' }
        ]
      },
      {
        num: '#CM2024006',
        citId: citizenId1,
        title: 'Roadside construction debris & plastic',
        desc: 'Demolition rubble mixed with plastic waste dumped on road side.',
        cat: 'Other',
        prio: 'High',
        img: 'https://images.unsplash.com/photo-1591195853828-11db59a44f6b?auto=format&fit=crop&q=80&w=600',
        proof: null,
        lat: 23.0372,
        lng: 72.5510,
        addr: 'Navrangpura, Ahmedabad',
        status: 'Pending',
        drvId: null,
        remarks: '',
        history: [
          { status: 'Reported', remarks: 'Complaint submitted by citizen', by: citizenId1, date: '2024-05-07T14:30:00Z' }
        ]
      },
      {
        num: '#CM2024007',
        citId: citizenId1,
        title: 'Solid Waste in Public Garden',
        desc: 'Food boxes, disposable cups and bottles scattered in garden lawn.',
        cat: 'Plastic',
        prio: 'High',
        img: 'https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&q=80&w=600',
        proof: 'https://images.unsplash.com/photo-1591195853828-11db59a44f6b?auto=format&fit=crop&q=80&w=600',
        lat: 23.0090,
        lng: 72.5075,
        addr: 'Prahlad Nagar Garden, Ahmedabad',
        status: 'Completed',
        drvId: driverMap['DRV-001'],
        remarks: 'All plastic bottles and food containers cleared.',
        history: [
          { status: 'Reported', remarks: 'Complaint submitted', by: citizenId1, date: '2024-05-06T09:00:00Z' },
          { status: 'Driver Assigned', remarks: 'Assigned to Mahesh Sharma', by: adminId, date: '2024-05-06T09:45:00Z' },
          { status: 'Waste Collected', remarks: 'Garden lawn fully cleared', by: userMap['driver@gmail.com'], date: '2024-05-06T11:15:00Z' },
          { status: 'Resolved', remarks: 'Inspection approved', by: adminId, date: '2024-05-06T11:45:00Z' }
        ]
      },
      {
        num: '#CM2024008',
        citId: citizenId2,
        title: 'Overflowing Bin at Bus Stop',
        desc: 'City bus stand trash can overflowing onto passenger seating area.',
        cat: 'Garbage',
        prio: 'Medium',
        img: 'https://images.unsplash.com/photo-1528323273322-d81458248d40?auto=format&fit=crop&q=80&w=600',
        proof: null,
        lat: 23.0276,
        lng: 72.5180,
        addr: 'Satellite Road, Ahmedabad',
        status: 'In Progress',
        drvId: driverMap['DRV-003'],
        remarks: 'Driver accepted task and arriving with mini waste truck.',
        history: [
          { status: 'Reported', remarks: 'Submitted by citizen', by: citizenId2, date: '2024-05-05T16:00:00Z' },
          { status: 'Driver Assigned', remarks: 'Assigned to Ramesh Solanki', by: adminId, date: '2024-05-05T16:30:00Z' },
          { status: 'On The Way', remarks: 'En route to Satellite bus terminal', by: userMap['ramesh.driver@gmail.com'], date: '2024-05-05T17:00:00Z' }
        ]
      }
    ];

    for (const c of complaintsData) {
      const compRes = await query(`
        INSERT INTO complaints (complaint_number, citizen_id, title, description, category, priority, image, proof_image, latitude, longitude, address, status, assigned_driver_id, remarks)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        ON CONFLICT (complaint_number) DO UPDATE SET
          citizen_id = EXCLUDED.citizen_id,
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
          remarks = EXCLUDED.remarks
        RETURNING id
      `, [c.num, c.citId, c.title, c.desc, c.cat, c.prio, c.img, c.proof, c.lat, c.lng, c.addr, c.status, c.drvId, c.remarks]);

      const complaintId = compRes.rows[0].id;

      // Insert timeline / status history
      await query(`DELETE FROM complaint_status_history WHERE complaint_id = $1`, [complaintId]);
      for (const h of c.history) {
        await query(`
          INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by, created_at)
          VALUES ($1, $2, $3, $4, $5)
        `, [complaintId, h.status, h.remarks, h.by, h.date || new Date().toISOString()]);
      }

      // If assigned to a driver, create/update driver_tasks
      if (c.drvId) {
        await query(`DELETE FROM driver_tasks WHERE complaint_id = $1`, [complaintId]);
        await query(`
          INSERT INTO driver_tasks (complaint_id, driver_id, assigned_by, task_status, remarks)
          VALUES ($1, $2, $3, $4, $5)
        `, [complaintId, c.drvId, adminId, c.status === 'Completed' ? 'Completed' : 'Assigned', c.remarks]);
      }
    }
    console.log('[Seed] Complaints, history & driver tasks seeded successfully.');

    // 6. Insert Notifications
    const notifs = [
      [citizenId1, 'Complaint Registered', 'Your complaint #CM2024001 has been received and queued for review.', 'complaint_created', true],
      [citizenId1, 'Driver Dispatched', 'Sanitation truck (GJ-01-AB-1234) is on the way for #CM2024002.', 'complaint_assigned', false],
      [citizenId1, 'Waste Cleared & Resolved', 'Complaint #CM2024003 has been resolved with proof photo attached.', 'resolved', false],
      [adminId, 'New Complaint Lodged', 'High priority plastic waste complaint submitted at Gota.', 'alert', false],
      [userMap['driver@gmail.com'], 'New Task Assigned', 'You have been assigned complaint #CM2024002 on Science City Road.', 'task_assigned', false]
    ];

    await query(`DELETE FROM notifications`);
    for (const n of notifs) {
      await query(`
        INSERT INTO notifications (user_id, title, message, type, is_read)
        VALUES ($1, $2, $3, $4, $5)
      `, n);
    }
    console.log('[Seed] Notifications seeded successfully.');

    console.log('[Seed] Database seeding completed successfully! All accounts and records ready.');
  } catch (error) {
    console.error('[Seed Error]:', error.message);
    throw error;
  }
};

// Allow standalone execution: node src/utils/seed.js
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seedDatabase()
    .then(() => pool.end())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

export default seedDatabase;
