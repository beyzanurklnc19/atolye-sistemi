const socket = io(); // Socket.io bağlantısını başlat

// --- ŞEHİR LİSTESİ (81 İL) ---
const sehirler = ["Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Amasya", "Ankara", "Antalya", "Artvin", "Aydın", "Balıkesir", "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa", "Çanakkale", "Çankırı", "Çorum", "Denizli", "Diyarbakır", "Edirne", "Elazığ", "Erzincan", "Erzurum", "Eskişehir", "Gaziantep", "Giresun", "Gümüşhane", "Hakkari", "Hatay", "Isparta", "Mersin", "İstanbul", "İzmir", "Kars", "Kastamonu", "Kayseri", "Kırklareli", "Kırşehir", "Kocaeli", "Konya", "Kütahya", "Malatya", "Manisa", "Kahramanmaraş", "Mardin", "Muğla", "Muş", "Nevşehir", "Niğde", "Ordu", "Rize", "Sakarya", "Samsun", "Siirt", "Sinop", "Sivas", "Tekirdağ", "Tokat", "Trabzon", "Tunceli", "Şanlıurfa", "Uşak", "Van", "Yozgat", "Zonguldak", "Aksaray", "Bayburt", "Karaman", "Kırıkkale", "Batman", "Şırnak", "Bartın", "Ardahan", "Iğdır", "Yalova", "Karabük", "Kilis", "Osmaniye", "Düzce"];

// --- SAYFA YÜKLENDİĞİNDE ÇALIŞACAKLAR ---
document.addEventListener('DOMContentLoaded', () => {
    const citySelect = document.getElementById('filter-city');
    if (citySelect) {
        sehirler.sort().forEach(il => {
            const option = document.createElement('option');
            option.value = il;
            option.textContent = il;
            citySelect.appendChild(option);
        });
    }

    loadWorkshops();
    loadMyWorkshops();

    const username = localStorage.getItem('workshopUser');
    const welcomeArea = document.getElementById('welcome-user');
    if (welcomeArea && username) {
        welcomeArea.innerText = `Hoş geldin, ${username} ✨`;
    }
});

// --- 1. KAYIT VE GİRİŞ İŞLEMLERİ ---

async function handleRegister(event) {
    event.preventDefault();
    const form = event.target;
    const data = {
        username: form.elements[0].value,
        email: form.elements[1].value,
        password: form.elements[2].value,
        role: form.elements[3].value
    };

    try {
        const response = await fetch('/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        const result = await response.json();
        if (response.ok) {
            alert(result.mesaj);
            if (typeof toggleForm === 'function') toggleForm(); 
        } else {
            alert(result.hata);
        }
    } catch (err) { alert("Bir hata oluştu."); }
}

async function handleLogin(event) {
    event.preventDefault();
    const username = event.target.elements[0].value;
    const password = event.target.elements[1].value;

    try {
        const response = await fetch('/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const result = await response.json();
        if (response.ok) {
            // İSİM KARIŞIKLIĞI FİX: Önceki kullanıcıdan kalan her şeyi temizle
            localStorage.clear();
            
            localStorage.setItem('workshopUser', result.username);
            localStorage.setItem('userRole', result.role);
            window.location.href = result.role === 'yonetici' ? "/admin" : "/user";
        } else { alert(result.hata); }
    } catch (err) { alert("Giriş sırasında bir hata oluştu."); }
}

function logout() {
    localStorage.clear(); // Tüm veriyi temizle
    window.location.href = "/";
}

// --- 2. WORKSHOP VE FİLTRELEME İŞLEMLERİ ---

function handleFilter() {
    const city = document.getElementById('filter-city').value;
    const category = document.getElementById('filter-category').value;
    loadWorkshops(city, category);
}

async function loadWorkshops(filterCity = '', filterCategory = '') {
    const container = document.getElementById('available-workshops');
    if (!container) return;

    try {
        const currentAdmin = localStorage.getItem('workshopUser');
        const userRole = localStorage.getItem('userRole');
        
        let url = '/api/workshops';
        if (window.location.pathname === '/admin' && userRole === 'yonetici') {
            url += `?admin=${currentAdmin}`;
        }

        const response = await fetch(url);
        let workshops = await response.json();

        if (filterCity) workshops = workshops.filter(w => w.city === filterCity);
        if (filterCategory) workshops = workshops.filter(w => w.category === filterCategory);

        if (workshops.length === 0) {
            container.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--orta-kahve);">Aranan kriterlerde ilan bulunamadı.</p>`;
            return;
        }

        container.innerHTML = workshops.map(w => {
            const isFull = w.participants.length >= w.quota;
            const isJoined = w.participants.includes(localStorage.getItem('workshopUser'));

            return `
                <div class="workshop-card" style="${(isFull) ? 'opacity: 0.8;' : ''}">
                    <span class="status-tag" style="background: ${isFull ? '#999' : 'var(--accent-pink)'}; color: white;">
                        ${isFull ? 'Kontenjan Dolu' : 'Aktif'}
                    </span>
                    <h3>${w.title}</h3>
                    <p style="font-size: 0.85rem;">📍 ${w.city} | 📅 ${new Date(w.date).toLocaleDateString()}</p>
                    <p style="font-size: 0.8rem; margin: 10px 0;">${w.details}</p>
                    <p><strong>Kontenjan: ${w.participants.length}/${w.quota}</strong></p>
                    
                    ${window.location.pathname === '/admin' ? `
                        <div style="margin-top:10px; display:flex; gap:5px;">
                            <button onclick="startAttendance('${w._id}')" style="background:#A3B18A; flex:1; font-size: 0.75rem; padding: 5px;">Yoklama</button>
                            <button onclick="deleteWorkshop('${w._id}')" style="background:#E29595; flex:1; font-size: 0.75rem; padding: 5px;">Sil</button>
                        </div>
                    ` : `
                        <button onclick="joinWorkshop('${w._id}')" style="width:100%;" ${isJoined || isFull ? 'disabled style="background:#ccc;"' : ''}>
                            ${isJoined ? 'Katıldınız ✓' : (isFull ? 'Dolu' : 'Etkinliğe Katıl')}
                        </button>
                    `}
                </div>
            `;
        }).join('');
    } catch (err) { console.error(err); }
}

async function loadMyWorkshops() {
    const container = document.getElementById('my-workshops');
    if (!container) return;

    const username = localStorage.getItem('workshopUser');
    try {
        const response = await fetch('/api/workshops');
        const workshops = await response.json();
        const myWorkshops = workshops.filter(w => w.participants.includes(username));

        if (myWorkshops.length === 0) {
            container.innerHTML = `<div style="background: var(--input-bg); padding: 20px; border-radius: 12px; border-left: 5px solid var(--accent-pink); width: 100%; opacity: 0.8;"><p style="margin: 0; font-size: 0.9rem; color: var(--orta-kahve);">Henüz kayıtlı bir etkinliğiniz bulunmuyor.</p></div>`;
            return;
        }

        container.innerHTML = myWorkshops.map(w => `
            <div style="background: #fff; padding: 20px; border-radius: 12px; border-left: 5px solid #A3B18A; box-shadow: 0 4px 10px rgba(0,0,0,0.05);">
                <h4 style="margin: 0; color: var(--koyu-kahve);">${w.title}</h4>
                <p style="margin: 5px 0 0 0; font-size: 0.85rem; color: var(--orta-kahve);">📅 ${new Date(w.date).toLocaleDateString()} | 📍 ${w.city}</p>
            </div>
        `).join('');
    } catch (err) { console.error(err); }
}

async function joinWorkshop(workshopId) {
    const username = localStorage.getItem('workshopUser');
    if (!username) return alert("Lütfen önce giriş yapın!");

    try {
        const response = await fetch(`/api/workshops/${workshopId}/join`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username })
        });
        const result = await response.json();
        if (response.ok) {
            alert("Harika! Atölyeye kaydınız yapıldı. ✨");
            loadWorkshops();
            loadMyWorkshops();
        } else { alert(result.hata); }
    } catch (err) { alert("Bağlantı hatası."); }
}

// --- 3. YÖNETİCİ ÖZEL İŞLEMLERİ ---

async function handleCreateWorkshop(event) {
    event.preventDefault();
    const form = event.target;
    const currentAdmin = localStorage.getItem('workshopUser');

    const data = {
        title: form.elements[0].value,
        date: form.elements[1].value + "T" + form.elements[2].value,
        city: form.elements[3].value,
        category: form.elements[4].value,
        details: form.elements[5].value,
        quota: parseInt(form.elements[6].value),
        createdBy: currentAdmin
    };

    try {
        const response = await fetch('/api/workshops', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (response.ok) {
            alert("İlan başarıyla yayınlandı! 🎨");
            location.reload();
        }
    } catch (err) { alert("Hata oluştu."); }
}

async function deleteWorkshop(workshopId) {
    if (!confirm("Bu ilanı silmek istediğinize emin misiniz?")) return;
    try {
        const response = await fetch(`/api/workshops/${workshopId}`, { method: 'DELETE' });
        if (response.ok) {
            alert("İlan silindi.");
            loadWorkshops();
        }
    } catch (err) { alert("Silme hatası."); }
}

// --- 4. ANLIK YOKLAMA SİSTEMİ (FİXED) ---

function startAttendance(workshopId) {
    socket.emit('startAttendance', workshopId);
    alert("Yoklama başlatıldı! Sadece kayıtlı katılımcılar bildirim alacak.");
    
    const panel = document.getElementById('attendance-panel');
    if (panel) {
        panel.style.display = 'block';
        document.getElementById('attendance-status').innerText = "Katılımcılar bekleniyor...";
        document.getElementById('marked-users').innerHTML = ""; 
    }
}

// Hüdanur kontrolü burada: Sadece kayıtlıysa bildirim kutusu açılır
socket.on('attendanceStarted', async (workshopId) => {
    const currentUser = localStorage.getItem('workshopUser');
    
    try {
        const response = await fetch('/api/workshops');
        const workshops = await response.json();
        const currentWorkshop = workshops.find(w => w._id === workshopId);

        // HÜDANUR FİX: Eğer kullanıcı ismi katılımcı listesinde VARSA kutuyu göster
        if (currentWorkshop && currentWorkshop.participants.includes(currentUser)) {
            const alertBox = document.getElementById('attendance-alert');
            if (alertBox) {
                alertBox.style.display = 'block';
                alertBox.dataset.workshopId = workshopId;
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
    } catch (err) { console.error("Yoklama kontrol hatası:", err); }
});

function stopAttendance() {
    const list = document.getElementById('marked-users');
    const count = list.children.length;
    document.getElementById('attendance-status').innerText = `Yoklama tamamlandı. Toplam ${count} katılımcı burada. ✅`;
    alert("Yoklama sonlandırıldı.");
}

function confirmAttendance() {
    // İSİM FİX: Hafızadaki güncel ismi al (Elanur karışıklığını önler)
    const currentRealUser = localStorage.getItem('workshopUser');
    const workshopId = document.getElementById('attendance-alert').dataset.workshopId;
    
    socket.emit('confirmPresence', { workshopId, username: currentRealUser });
    
    document.getElementById('attendance-alert').style.background = "#D4EDDA";
    document.getElementById('attendance-alert').innerHTML = `<p style='color:#155724'>✔ Katılımınız iletildi, ${currentRealUser}!</p>`;
    
    setTimeout(() => { document.getElementById('attendance-alert').style.display = 'none'; }, 3000);
}

socket.on('userConfirmed', (data) => {
    const list = document.getElementById('marked-users');
    if (list) {
        // MÜKERRER KAYIT ENGELİ: Aynı kişinin birden fazla eklenmesini engelle
        const existingUsers = Array.from(list.querySelectorAll('strong')).map(el => el.innerText.replace('✔ ', ''));
        if (existingUsers.includes(data.username)) return;

        const li = document.createElement('li');
        li.style.padding = "8px"; li.style.marginBottom = "5px"; li.style.background = "var(--input-bg)";
        li.style.borderRadius = "8px"; li.style.fontSize = "0.9rem"; li.style.borderLeft = "4px solid #A3B18A";
        li.innerHTML = `<strong>✔ ${data.username}</strong> şu an burada.`;
        list.appendChild(li);
    }
});