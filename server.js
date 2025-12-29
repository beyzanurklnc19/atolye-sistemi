const express = require('express');
const path = require('path');
const http = require('http'); 
const socketIo = require('socket.io'); 
const mongoose = require('mongoose');
require('dotenv').config();

const app = express();
const server = http.createServer(app); 

// SOCKET.IO AYARI: Yayına alındığında tarayıcı erişim hatalarını önlemek için CORS eklendi.
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// PORT AYARI: Render veya benzeri platformların atayacağı portu otomatik tanır.
const PORT = process.env.PORT || 3000;

// --- VERİTABANI BAĞLANTISI ---
const dbURI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/workshopDB';

// Hata Payını Azaltmak ve Bağlantıyı Canlı Tutmak İçin Ayarlar
mongoose.connect(dbURI, {
    serverSelectionTimeoutMS: 5000, 
    socketTimeoutMS: 45000,
})
    .then(() => {
        console.log("--------------------------------------------------");
        console.log("MongoDB: Bulut veritabanına toprak tonlarında bağlanıldı!");
        console.log("--------------------------------------------------");
    })
    .catch(err => {
        console.error("MongoDB bağlantı hatası!:", err.message);
        console.log("İpucu: MongoDB Atlas'ta IP Access List (0.0.0.0/0) açık mı kontrol edin.");
    });

// --- MODELLER ---
const User = mongoose.model('User', new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['katilimci', 'yonetici'], required: true }
}));

const Workshop = mongoose.model('Workshop', new mongoose.Schema({
    title: String,
    category: String,
    date: Date,
    city: String,
    details: String,
    quota: Number,
    participants: [String], 
    markedParticipants: [String], 
    attendanceStarted: { type: Boolean, default: false },
    createdBy: String 
}));

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- SOCKET.IO (GERÇEK ZAMANLI YOKLAMA SİSTEMİ) ---
io.on('connection', (socket) => {
    // Yoklama Başlatma
    socket.on('startAttendance', async (workshopId) => {
        try {
            // Yoklama başlarken eski işaretli kişileri temizle (Hocan tekrar denerse sorun olmaz)
            await Workshop.findByIdAndUpdate(workshopId, { 
                attendanceStarted: true,
                markedParticipants: [] 
            });
            io.emit('attendanceStarted', workshopId);
        } catch (err) {
            console.error("Yoklama başlatma hatası:", err);
        }
    });

    // Katılımcı Onayı
    socket.on('confirmPresence', async (data) => {
        try {
            await Workshop.findByIdAndUpdate(data.workshopId, { 
                $addToSet: { markedParticipants: data.username } 
            });
            io.emit('userConfirmed', data); 
        } catch (err) {
            console.error("Yoklama onay hatası:", err);
        }
    });
});

// --- ROTALAR (VIEWS) ---
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'views', 'index.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'views', 'admin-panel.html')));
app.get('/user', (req, res) => res.sendFile(path.join(__dirname, 'views', 'user-panel.html')));

// --- API ROTALARI ---

// Giriş Yapma
app.post('/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const user = await User.findOne({ username, password });

        if (user) {
            res.json({ 
                mesaj: "Giriş başarılı", 
                username: user.username, 
                role: user.role 
            });
        } else {
            res.status(401).json({ hata: "Kullanıcı adı veya şifre hatalı!" });
        }
    } catch (err) {
        res.status(500).json({ hata: "Giriş sırasında bir hata oluştu." });
    }
});

// Kayıt Olma
app.post('/auth/register', async (req, res) => {
    try {
        const { username, email, password, role } = req.body;
        const newUser = new User({ username, email, password, role });
        await newUser.save();
        res.status(201).json({ mesaj: "Kayıt başarılı! Giriş yapabilirsiniz." });
    } catch (err) {
        res.status(400).json({ hata: "Kayıt başarısız: Bilgiler kullanımda olabilir." });
    }
});

// Workshop Oluşturma (Yönetici)
app.post('/api/workshops', async (req, res) => {
    try {
        const newWorkshop = new Workshop(req.body);
        await newWorkshop.save();
        res.status(201).json(newWorkshop);
    } catch (err) {
        res.status(400).json({ hata: "Oluşturma hatası." });
    }
});

// Workshop Listeleme (Dinamik Filtreleme)
app.get('/api/workshops', async (req, res) => {
    try {
        let query = {};
        if (req.query.admin) {
            query.createdBy = req.query.admin;
        }
        const workshops = await Workshop.find(query).sort({ date: 1 });
        res.json(workshops);
    } catch (err) {
        res.status(500).json({ hata: "Listeleme hatası." });
    }
});

// Workshopa Katılma
app.post('/api/workshops/:id/join', async (req, res) => {
    try {
        const { username } = req.body;
        const workshop = await Workshop.findById(req.params.id);
        if (!workshop) return res.status(404).json({ hata: "Atölye bulunamadı." });
        if (workshop.participants.length >= workshop.quota) return res.status(400).json({ hata: "Kontenjan dolu!" });
        if (workshop.participants.includes(username)) return res.status(400).json({ hata: "Zaten kayıtlısınız." });

        workshop.participants.push(username);
        await workshop.save();
        res.json({ mesaj: "Atölyeye başarıyla katıldınız!" });
    } catch (err) {
        res.status(500).json({ hata: "Katılım hatası." });
    }
});

// Workshop Silme
app.delete('/api/workshops/:id', async (req, res) => {
    try {
        await Workshop.findByIdAndDelete(req.params.id);
        res.json({ mesaj: "İlan başarıyla silindi." });
    } catch (err) {
        res.status(500).json({ hata: "Silme hatası." });
    }
});

// SUNUCU BAŞLATMA
server.listen(PORT, () => {
    console.log(`--------------------------------------------------`);
    console.log(`🚀 Atölye Sistemi yayına hazır!`);
    console.log(`🌍 Port: ${PORT}`);
    console.log(`--------------------------------------------------`);
});