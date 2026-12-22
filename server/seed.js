import { get, run, db } from './db.js';

export const BRANCHES = [
  ['CSE', 'Computer Science and Engineering'], ['CSM', 'Computer Science (AI&ML)'], ['CSD', 'Computer Science (Data Science)'],
  ['ECE', 'Electronics & Communication'], ['EEE', 'Electrical & Electronics'], ['MECH', 'Mechanical Engineering'], ['CIVIL', 'Civil Engineering']
];
export const CATEGORIES = [
  'AI & Machine Learning', 'Web Development', 'Mobile Apps', 'Data Science', 'Cybersecurity', 'IoT', 'Cloud & DevOps',
  'Blockchain', 'Embedded & VLSI', 'Robotics & Automation', 'Electrical & Power', 'Mechanical Design', 'Civil & Smart Cities',
  'AR / VR & Games', 'FinTech & EdTech'
];

// [category, subcategory, difficulty, domain, title, stack, overview, architecture, outcomes, monetization]
const PROJECTS = [
  [0,'Natural Language Processing','Intermediate','HRTech','AI Resume Analyzer','Python, FastAPI, spaCy, React','Recruiters filter resumes with software and most applicants never learn why they were rejected. This scores a resume against a job description and lists the missing skills.','Upload PDF > text extraction > skill entity recognition > similarity scoring > feedback report','Resume parsing, embeddings, explainable scoring','Free score, paid detailed report'],
  [0,'Conversational AI','Advanced','EdTech','Smart Interview Bot','Python, LLM API, WebRTC, PostgreSQL','Mock interviews with friends lack pressure. The bot asks role-specific questions, follows up on weak answers and scores the session.','Speech to text > question planner > LLM evaluator > session scorecard','Prompt design, speech pipelines, rubric evaluation','Per-interview credits'],
  [0,'Computer Vision','Intermediate','Security','Face Attendance System','Python, OpenCV, Flask, SQLite','Manual roll calls waste class time and allow proxy attendance. Marks attendance from a camera with consent-based enrolment and a manual correction path.','Camera > face detection > embedding match > attendance log > faculty dashboard','Face embeddings, thresholds, handling biometric data responsibly','Licensing to coaching centres'],
  [1,'Full Stack','Beginner','Campus','Campus Lost and Found','HTML, CSS, Node.js, SQLite','Lost ID cards and calculators get posted in scattered chat groups. One searchable board with claim verification.','Post item > moderation > search > private claim request','CRUD, auth, file uploads','Sponsored campus listings'],
  [1,'Full Stack','Intermediate','Commerce','College Marketplace','React, Express, PostgreSQL','Students buy and sell used books and drafters each semester with no trusted place to do it.','Verified college email > listings > chat > order status','Relational modelling, search, trust and safety','Small listing fee for featured items'],
  [1,'Real Time','Advanced','Collaboration','Collaborative Code Editor','React, WebSockets, Monaco, Redis','Pair programming over screen share is slow. Multiple users edit and run code together.','Client editor > WebSocket server > CRDT sync > sandboxed runner','CRDTs, presence, sandboxing','Paid private rooms'],
  [2,'Android','Beginner','Productivity','Timetable and Reminder App','Kotlin, Jetpack Compose, Room','Keeps class timetable and sends reminders before each period, fully offline.','Compose UI > ViewModel > Room > WorkManager notifications','Android architecture, local persistence','Ad-free upgrade'],
  [2,'Cross Platform','Intermediate','Transport','College Bus Tracker','Flutter, Firebase, Maps API','Students wait without knowing where the bus is. Shows live location and arrival estimate.','Driver app > realtime database > student map > ETA service','Location services, background updates','Per-college subscription'],
  [2,'Android','Advanced','Wellbeing','Focus Timer with App Blocker','Kotlin, Usage Access, Foreground Service','Phones break study sessions. Runs timed focus blocks and records how often the user leaves them.','Timer service > usage events > blocking screen > weekly report','Permissions, services, battery limits','One-time premium unlock'],
  [3,'Analytics','Beginner','Education','Student Performance Dashboard','Python, pandas, Plotly','Marks sit in spreadsheets where trends are invisible. Turns them into subject-wise insights.','CSV import > cleaning > aggregation > interactive charts','Data cleaning, visual storytelling','Reports for institutes'],
  [3,'Predictive Modelling','Intermediate','Real Estate','House Price Predictor','scikit-learn, Flask','Estimates a fair price from location and property features and shows what drives it.','Dataset > feature engineering > regression > API > form UI','Regression, validation, feature importance','Lead generation for agents'],
  [3,'Recommendation','Advanced','Media','Course Recommendation Engine','Python, implicit, FastAPI','Suggests electives and courses from interests and what similar students chose.','Interaction data > collaborative filtering > ranking > API','Cold start, ranking metrics','Affiliate course links'],
  [4,'Awareness','Beginner','Security','Password Strength Auditor','JavaScript, Web Crypto','Shows why a password is weak and checks it against a local list of common ones, without sending it anywhere.','Browser input > entropy estimate > local wordlist > advice','Hashing basics, privacy by design','Training workshops'],
  [4,'Network','Intermediate','Security','Intrusion Detection Dashboard','Python, scapy, Grafana','Monitors your own lab network and flags unusual traffic.','Packet capture > feature extraction > rules and anomaly model > alerts','Networking, detection tuning','Managed monitoring for small labs'],
  [4,'Web Security','Advanced','Security','Phishing URL Classifier','scikit-learn, browser extension','Warns users before they open a likely phishing link.','Extension > URL features > model API > warning banner','Feature engineering, false-positive handling','Team licences'],
  [5,'Home Automation','Beginner','Smart Home','Smart Irrigation System','ESP32, soil sensor, MQTT','Waters plants only when the soil is dry.','Sensor > ESP32 > relay pump > MQTT dashboard','Sensors, relays, calibration','Kits for home gardeners'],
  [5,'Monitoring','Intermediate','Environment','Air Quality Monitor','ESP32, PM sensor, InfluxDB','Tracks indoor air quality and alerts when it crosses safe limits.','Sensor node > Wi-Fi > time-series store > alerts','Time-series data, power design','Monitoring service for schools'],
  [5,'Industrial IoT','Advanced','Manufacturing','Predictive Maintenance Node','STM32, vibration sensor, Python','Detects motor faults from vibration before breakdown.','Sensor > FFT on edge > anomaly model > maintenance alert','Signal processing, edge ML','Per-machine subscription'],
  [6,'CI/CD','Beginner','DevTools','Auto Deploy Pipeline','Git, GitHub Actions, Docker','Manual deployment breaks at the worst time. Tests and ships on every push.','Push > tests > image build > deploy > health check','Containers, pipelines','Setup service for startups'],
  [6,'Serverless','Intermediate','Utilities','Serverless URL Shortener','AWS Lambda, DynamoDB','Short links with click analytics that scale to zero.','API gateway > function > key-value store > analytics','Serverless design, cost control','Custom domains as paid tier'],
  [6,'Observability','Advanced','DevTools','Uptime and Log Monitor','Go, Prometheus, Grafana','Alerts a team before users report an outage.','Probes > metrics store > alert rules > status page','SLOs, alert fatigue','Hosted monitoring plans'],
  [7,'Credentials','Intermediate','Education','Certificate Verification Ledger','Solidity, Hardhat, React','Fake certificates are hard to check. Stores certificate hashes for instant verification.','Issuer > hash on chain > verifier page','Smart contracts, gas costs','Per-certificate fee to issuers'],
  [7,'Governance','Intermediate','Campus','Club Election Voting','Solidity, ethers.js','Transparent tallying for student club elections on a test network.','Voter allow-list > vote contract > public tally','Access control, privacy limits of public chains','Event tooling for colleges'],
  [7,'Supply Chain','Advanced','Logistics','Produce Traceability','Solidity, IPFS, QR codes','Lets buyers trace produce from farm to shelf.','Batch registry > handoff events > QR lookup','On-chain versus off-chain storage','SaaS for producer groups'],
  [8,'VLSI','Intermediate','Semiconductor','UART Controller in Verilog','Verilog, ModelSim, FPGA','Implements and verifies a serial transmitter and receiver.','Baud generator > TX FSM > RX oversampling > testbench','RTL design, verification','Reusable IP for coursework'],
  [8,'Embedded','Beginner','Automotive','Reverse Parking Assistant','Arduino, ultrasonic sensor','Beeps faster as an obstacle gets closer.','Sensor > microcontroller > buzzer and display','Timers, interrupts','Low-cost retrofit kit'],
  [8,'VLSI','Advanced','Semiconductor','Pipelined RISC-V Core','SystemVerilog, Verilator','A five-stage processor with hazard handling.','Fetch > decode > execute > memory > write-back with forwarding','Computer architecture, timing','Portfolio for chip design roles'],
  [9,'Mobile Robots','Beginner','Automation','Line Follower Robot','Arduino, IR sensors, PID','Follows a track using tuned feedback control.','IR array > PID > motor driver','Control loops, tuning','Workshop kits'],
  [9,'Manipulators','Intermediate','Manufacturing','Sorting Robotic Arm','Raspberry Pi, OpenCV, servos','Sorts objects by colour with a camera-guided arm.','Camera > colour detection > inverse kinematics > servos','Kinematics, vision','Lab demo units'],
  [9,'Autonomy','Advanced','Logistics','Indoor Delivery Rover','ROS 2, LiDAR, Nav2','Carries items between rooms while avoiding obstacles.','LiDAR > SLAM > path planner > motor control','SLAM, navigation','Pilot for hospitals or libraries'],
  [10,'Renewables','Beginner','Energy','Solar Tracking Panel','Arduino, LDR, servo','Turns a panel toward the sun to raise output.','Light sensors > comparator logic > servo','Measurement, efficiency analysis','Small installer kits'],
  [10,'Metering','Intermediate','Energy','Smart Energy Meter','ESP32, current sensor, isolation','Shows live consumption so homes can cut waste. Use certified isolated modules for mains.','Isolated sensing > ESP32 > cloud dashboard','Power measurement, electrical safety','Audit service for hostels'],
  [10,'Protection','Advanced','Power Systems','Transmission Fault Simulator','MATLAB, Simulink','Simulates faults and classifies them from waveform data.','Grid model > fault injection > feature extraction > classifier','Protection, signal analysis','Teaching material'],
  [11,'CAD','Beginner','Product Design','Foldable Laptop Stand','Fusion 360, 3D printing','A light stand designed for printing and tested for load.','Sketch > CAD > stress study > prototype','Design for manufacture','Sell printed units'],
  [11,'Analysis','Intermediate','Automotive','Disc Brake Thermal Analysis','SolidWorks, ANSYS','Compares rotor designs for heat dissipation.','Geometry > mesh > thermal simulation > comparison','FEA, material selection','Consulting for student racing teams'],
  [11,'Mechatronics','Advanced','Agriculture','Seed Sowing Machine','CAD, motors, microcontroller','Places seeds at even spacing for small farms.','Hopper > metering wheel > drive control','Mechanism design, field testing','Rental to farmer groups'],
  [12,'Planning','Beginner','Construction','Building Estimate Calculator','Excel or JavaScript','Computes material quantities and cost for a small building.','Dimensions > quantity take-off > rates > report','Estimation, rate analysis','Tool for small contractors'],
  [12,'Transport','Intermediate','Smart City','Traffic Signal Optimiser','SUMO, Python','Adjusts signal timing from simulated traffic volume.','Road network > demand > controller > delay metrics','Traffic flow, simulation','Municipal pilot studies'],
  [12,'Structural Health','Advanced','Infrastructure','Bridge Vibration Monitor','Accelerometers, ESP32, Python','Watches for vibration changes that suggest damage in a scale model.','Sensors > gateway > modal analysis > alert','Structural dynamics','Inspection support service'],
  [13,'Games','Beginner','Entertainment','2D Campus Platformer','Godot','A small original platform game set on a campus.','Scenes > physics > levels > save data','Game loop, level design','Ads or paid levels'],
  [13,'Augmented Reality','Intermediate','Education','AR Lab Instrument Guide','Unity, AR Foundation','Point a phone at an instrument to see labelled steps.','Image tracking > overlay content > quiz','AR tracking, instructional design','Content packs for colleges'],
  [13,'Virtual Reality','Advanced','Training','VR Fire Safety Drill','Unity, XR Toolkit','Practises evacuation decisions safely in VR.','Scenario engine > interactions > scoring','VR comfort, scenario design','Corporate training'],
  [14,'Personal Finance','Beginner','FinTech','Hostel Expense Splitter','React, SQLite','Splits shared bills and shows who owes whom.','Groups > expenses > settlement algorithm','Graph simplification','Premium exports'],
  [14,'Learning','Intermediate','EdTech','Spaced Repetition Flashcards','JavaScript, IndexedDB','Schedules revision so topics come back before they fade.','Cards > scheduling algorithm > review stats','Scheduling, offline-first design','Shared premium decks'],
  [14,'Assessment','Advanced','EdTech','Online Coding Judge','Docker, Node.js, PostgreSQL','Runs submissions safely against hidden tests.','API > queue > sandboxed container > verdict','Isolation, queues','Contest hosting for colleges']
];

export function seed() {
  if (get("SELECT 1 FROM settings WHERE key='seeded'")) return;
  db.exec('BEGIN');
  for (const [c, sub, diff, domain, title, stack, overview, arch, outcomes, money] of PROJECTS) {
    run(`INSERT INTO projects(title,category,subcategory,difficulty,domain,stack,overview,architecture,outcomes,monetization)
      VALUES(?,?,?,?,?,?,?,?,?,?)`, title, CATEGORIES[c], sub, diff, domain, stack, overview, arch, outcomes, money);
  }
  // Starter subjects (names only). Admins should check them against the official syllabus and add resources.
  const first = ['Matrices and Calculus', 'Applied Physics', 'Programming for Problem Solving', 'Engineering Workshop'];
  for (const [branch] of BRANCHES) for (const name of first)
    run("INSERT OR IGNORE INTO subjects(branch,regulation,semester,name) VALUES(?,'R22',1,?)", branch, name);

  const product = `INSERT INTO products(name,brand,category,description,price,mrp,url,featured) VALUES(?,?,?,?,?,?,?,?)`;
  run(product, 'Premium Study Planner', 'Notion', 'Study Tools', 'A compact planner for assignments, exams, and daily revision.', 499, 699, 'https://www.amazon.in/s?k=student+study+planner', 1);
  run(product, 'Scientific Calculator', 'Casio', 'Scientific Calculators', 'A reliable calculator for engineering and mathematics coursework.', 1299, 1599, 'https://www.amazon.in/s?k=casio+scientific+calculator', 0);
  run("INSERT INTO settings(key,value) VALUES('seeded','1')");
  db.exec('COMMIT');
}
