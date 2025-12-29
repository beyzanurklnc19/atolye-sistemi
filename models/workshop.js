const mongoose = require('mongoose');

const WorkshopSchema = new mongoose.Schema({
    title: { type: String, required: true },
    category: { 
        type: String, 
        required: true,
        enum: [
            "Seramik Boyama Atölyesi",
            "Seramikten Obje Yapımı",
            "Tuval Boyama Resim Atölyesi",
            "Mum Boyama ve Dekoratif Mum Tasarımı",
            "Makrome & İp Sanatı",
            "Cam Boyama",
            "Vitray Atölyesi",
            "Ahşap Boyama",
            "Saksı Süsleme & Bitki Tasarımı"
        ]
    },
    date: { type: Date, required: true }, // Tarih ve Saat
    city: { type: String, required: true },
    details: { type: String },
    quota: { type: Number, required: true },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // Katılanların ID listesi
    instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // İlanı açan yönetici
    attendanceStarted: { type: Boolean, default: false } // Yoklama başladı mı?
});

module.exports = mongoose.model('Workshop', WorkshopSchema);