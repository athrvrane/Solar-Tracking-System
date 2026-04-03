// dummy_data_generator.js
const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: "https://solar-tracker-project-default-rtdb.firebaseio.com"
});

const db = admin.database();
const ref = db.ref('sensor_readings');

function generateReading(timestamp, hoursSince6AM) {
    let intensity = 0;
    let angle = 90;
    
    if (hoursSince6AM >= 0 && hoursSince6AM <= 12.5) {
        const peakHour = 6.5;
        const offset = Math.abs(hoursSince6AM - peakHour);
        const sunFactor = Math.max(0, 1 - Math.pow(offset / 6.5, 1.5));
        intensity = Math.floor(sunFactor * 1000);
        angle = Math.floor((hoursSince6AM / 12.5) * 180);
        angle = Math.min(180, Math.max(0, angle));
    } else {
        intensity = 0;
        angle = 90;
    }
    
    const variation = 0.95 + Math.random() * 0.1;
    intensity = Math.min(980, Math.floor(intensity * variation));
    
    const voltage = 12 + (intensity / 1000) * 10;
    const alignmentFactor = 1 - Math.abs(angle - 90) / 180;
    const power = Math.floor(intensity * 0.18 * (0.7 + alignmentFactor * 0.3));
    
    const maxLDR = Math.min(950, Math.floor(500 + intensity * 0.5));
    const minLDR = Math.max(20, Math.floor(50 - intensity * 0.05));
    const angleNormalized = angle / 180;
    
    let leftLDR, rightLDR;
    if (angleNormalized < 0.5) {
        const factor = (0.5 - angleNormalized) / 0.5;
        leftLDR = Math.floor(minLDR + (maxLDR - minLDR) * (0.6 + factor * 0.4));
        rightLDR = Math.floor(minLDR + (maxLDR - minLDR) * (0.4 - factor * 0.3));
    } else {
        const factor = (angleNormalized - 0.5) / 0.5;
        rightLDR = Math.floor(minLDR + (maxLDR - minLDR) * (0.6 + factor * 0.4));
        leftLDR = Math.floor(minLDR + (maxLDR - minLDR) * (0.4 - factor * 0.3));
    }
    
    leftLDR = Math.min(1023, Math.max(0, leftLDR));
    rightLDR = Math.min(1023, Math.max(0, rightLDR));
    
    if (intensity < 50) {
        leftLDR = 30 + Math.floor(Math.random() * 20);
        rightLDR = 30 + Math.floor(Math.random() * 20);
    }
    
    return {
        timestamp: timestamp,
        voltage: parseFloat(voltage.toFixed(1)),
        intensity: intensity,
        angle: angle,
        power: power,
        leftLDR: leftLDR,
        rightLDR: rightLDR
    };
}

async function generateDummyData() {
    console.log('🌞 Generating dummy solar data...\n');
    
    const startTime = new Date();
    startTime.setHours(6, 0, 0, 0);
    
    const readings = [];
    
    for (let i = 0; i <= 144; i++) {
        const minutesOffset = i * 5;
        const hoursOffset = minutesOffset / 60;
        const timestamp = new Date(startTime.getTime() + minutesOffset * 60000);
        const reading = generateReading(timestamp.toISOString(), hoursOffset);
        readings.push(reading);
    }
    
    console.log(`📊 Generated ${readings.length} readings`);
    console.log('☁️ Uploading to Firebase...\n');
    
    for (let i = 0; i < readings.length; i++) {
        const readingRef = ref.push();
        await readingRef.set(readings[i]);
        
        if ((i + 1) % 20 === 0) {
            console.log(`   Uploaded ${i + 1}/${readings.length} readings...`);
        }
    }
    
    console.log('\n✅ Upload complete!');
    console.log(`📈 Total readings: ${readings.length}`);
}

generateDummyData().catch(console.error);
