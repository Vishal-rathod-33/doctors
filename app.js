// Utility: read/write availability and doctor info in localStorage
const LS_NEW_DOCTORS = "docweb_new_doctors"; // NEW: Key for simulated additions
const LS_KEY = "docweb_availability";
const LS_INFO_KEY = "docweb_info_updates";

function getAvailabilityMap(){
  const raw = localStorage.getItem(LS_KEY);
  return raw ? JSON.parse(raw) : {};
}
function setAvailability(id, status){
  const map = getAvailabilityMap();
  map[id] = { status, updatedAt: new Date().toISOString() };
  localStorage.setItem(LS_KEY, JSON.stringify(map));
}
function getInfoUpdates(){
  const raw = localStorage.getItem(LS_INFO_KEY);
  return raw ? JSON.parse(raw) : {};
}
function setInfoUpdate(id, updates){
  const map = getInfoUpdates();
  map[id] = { ...(map[id]||{}), ...updates, updatedAt: new Date().toISOString() };
  localStorage.setItem(LS_INFO_KEY, JSON.stringify(map));
}

// NEW: Functions for Add Doctor Simulation and Unified Data Access
function getNewDoctorsMap(){
  const raw = localStorage.getItem(LS_NEW_DOCTORS);
  return raw ? JSON.parse(raw) : [];
}

function addDoctorSimulation(newDoc){
    const newDoctors = getNewDoctorsMap();
    newDoctors.push(newDoc);
    localStorage.setItem(LS_NEW_DOCTORS, JSON.stringify(newDoctors));
}

function getDoctorData(){
    // Uses the base data and appends simulated new doctor data
    const baseDocs = window.DocData && window.DocData.doctors ? window.DocData.doctors : [];
    const newDocs = getNewDoctorsMap();
    return [...baseDocs, ...newDocs];
}

function mergeDoctorData(doc){
  const avMap = getAvailabilityMap();
  const infoMap = getInfoUpdates();
  const av = avMap[doc.id];
  const info = infoMap[doc.id];
  return {
    ...doc,
    ...(info || {}),
    availability: av?.status || doc.availability,
    updatedAt: av?.updatedAt || info?.updatedAt || null
  };
}

function availabilityBadge(status){
  const s = (status||"Offline").toLowerCase();
  const cls = s==="available" ? "green" : s==="busy" ? "yellow" : "red";
  const label = s.charAt(0).toUpperCase() + s.slice(1);
  return `<span class="badge ${cls}"><span style="width:10px;height:10px;border-radius:999px;background:currentColor;display:inline-block"></span>${label}</span>`;
}

function cityOptions(){
  const cities = [...new Set(getDoctorData().map(d=>d.city))].sort(); // Uses getDoctorData()
  return cities.map(c=>`<option value="${c}">${c}</option>`).join("");
}

// Listing rendering
function renderListing(targetId, cityFilter){
  const el = document.getElementById(targetId);
  const docs = getDoctorData().map(mergeDoctorData) // Uses getDoctorData()
    .filter(d => cityFilter ? d.city.toLowerCase() === cityFilter.toLowerCase() : true);

  // UPDATED: Card is wrapped in <a> for smooth hover animation from style.css
  el.innerHTML = docs.map(d=>`
    <a href="./profile.html?id=${encodeURIComponent(d.id)}">
      <div class="card">
        <div class="row">
          <img class="avatar" src="${d.photo}" alt="${d.name}">
          <div style="flex:1">
            <div class="title">${d.name}</div>
            <div class="small">${d.qualifications} • ${d.specialty}</div>
            <div style="margin:8px 0">${availabilityBadge(d.availability)}</div>
            <div><strong>Clinic:</strong> ${d.clinic}</div>
            <div><strong>Address:</strong> ${d.address}</div>
            <div class="small">📞 ${d.phone} • ✉️ ${d.email}</div>
            <div class="small">🕒 ${d.hours}</div>
            ${d.updatedAt ? `<div class="timestamp">Last update: ${new Date(d.updatedAt).toLocaleString()}</div>` : ""}
            <div style="margin-top:10px">
              <span class="btn secondary">View Profile</span>
            </div>
          </div>
        </div>
      </div>
    </a>
  `).join("");
}

// Profile rendering
function renderProfile(){
  const params = new URLSearchParams(location.search);
  const id = params.get("id");
  const doc = getDoctorData().find(d=>d.id===id); // Uses getDoctorData()
  const d = doc ? mergeDoctorData(doc) : null;
  if(!d){
    document.getElementById("profile").innerHTML = `<div class="card">Doctor not found.</div>`;
    return;
  }
  document.getElementById("profile").innerHTML = `
    <div class="card">
      <div class="row">
        <img class="avatar" src="${d.photo}" alt="${d.name}" style="width:120px;height:120px">
        <div style="flex:1">
          <h2 style="margin:0">${d.name}</h2>
          <div class="small">${d.qualifications}</div>
          <div style="margin:8px 0">${availabilityBadge(d.availability)}</div>
          <div class="kv">
            <div><strong>Specialty</strong></div><div>${d.specialty}</div>
            <div><strong>Clinic</strong></div><div>${d.clinic}</div>
            <div><strong>Address</strong></div><div>${d.address}</div>
            <div><strong>City</strong></div><div>${d.city}</div>
            <div><strong>Contact</strong></div><div>📞 ${d.phone} • ✉️ ${d.email}</div>
            <div><strong>Working hours</strong></div><div>${d.hours}</div>
          </div>
          ${d.updatedAt ? `<div class="timestamp" style="margin-top:8px">Last update: ${new Date(d.updatedAt).toLocaleString()}</div>` : ""}
        </div>
      </div>
      <div style="margin-top:16px">
        <iframe class="map"
          src="https://www.openstreetmap.org/export/embed.html?bbox=${d.lon-0.01}%2C${d.lat-0.01}%2C${d.lon+0.01}%2C${d.lat+0.01}&layer=mapnik&marker=${d.lat}%2C${d.lon}"
          allowfullscreen title="Clinic location"></iframe>
      </div>
    </div>
  `;
}

// Receptionist dashboard logic
function receptionistInit(){
  // Uses getDoctorData()
  const select = document.getElementById("doc-select");
  select.innerHTML = getDoctorData().map(d=>`<option value="${d.id}">${d.name} — ${d.specialty}</option>`).join("");

  const statusBtns = document.querySelectorAll("[data-status]");
  statusBtns.forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const id = select.value;
      const status = btn.getAttribute("data-status");
      setAvailability(id, status);
      updateStatusPreview();
    });
  });

  function updateStatusPreview(){
    const id = select.value;
    const doc = getDoctorData().find(d=>d.id===id); // Uses getDoctorData()
    const d = mergeDoctorData(doc);
    document.getElementById("status-preview").innerHTML = `
      ${availabilityBadge(d.availability)}
      ${d.updatedAt ? `<div class="timestamp" style="margin-top:6px">Last update: ${new Date(d.updatedAt).toLocaleString()}</div>` : ""}
    `;
  }
  select.addEventListener("change", updateStatusPreview);
  updateStatusPreview();

  // Info form
  const form = document.getElementById("info-form");
  form.addEventListener("submit", (e)=>{
    e.preventDefault();
    const id = select.value;
    const phone = form.phone.value.trim();
    const email = form.email.value.trim();
    const hours = form.hours.value.trim();
    setInfoUpdate(id, { phone, email, hours });
    updateStatusPreview();
    document.getElementById("form-status").textContent = "Saved changes.";
    setTimeout(()=>document.getElementById("form-status").textContent="", 1500);
  });
  
  // --- New Doctor Addition Simulation Logic ---
    const addDocForm = document.getElementById("add-doctor-form");
    if (addDocForm) { 
      addDocForm.addEventListener("submit", (e)=>{
        e.preventDefault();
        const statusDiv = document.getElementById("add-doc-status");
        
        const newId = 'new_' + Date.now().toString(36);
        
        const newDoc = {
          id: newId,
          name: addDocForm.name.value.trim(),
          specialty: addDocForm.specialty.value.trim(),
          clinic: addDocForm.clinic.value.trim(),
          city: addDocForm.city.value.trim(),
          // Placeholder lat/lon for new doctors for map function not to crash
          lat: parseFloat(addDocForm.lat.value) || 12.971, 
          lon: parseFloat(addDocForm.lon.value) || 77.594,
          qualifications: "N/A (Pending Verification)",
          address: "Address Pending",
          phone: "N/A",
          email: "N/A",
          hours: "N/A",
          photo: "default_doc.jpg",
          availability: "Offline"
        };

        addDoctorSimulation(newDoc);
        
        // Re-initialize the dropdown and status preview to include the new doctor
        receptionistInit(); 
        
        statusDiv.textContent = `SUCCESS: Doctor ${newDoc.name} added (ID: ${newId}). Please select from the dropdown to manage status.`;
        addDocForm.reset();
        
        setTimeout(()=>statusDiv.textContent="", 5000);
      });
    }
  // --- End New Doctor Addition Simulation Logic ---
}

// Simple login (demo only)
function receptionistLogin(){
  const form = document.getElementById("login-form");
  form.addEventListener("submit",(e)=>{
    e.preventDefault();
    const user = form.user.value.trim();
    const pass = form.pass.value.trim();
    if(user && pass){ // demo: any credentials work
      sessionStorage.setItem("docweb_logged_in", "1");
      location.href = "./receptionist.html#dashboard";
    }else{
      document.getElementById("login-status").textContent = "Invalid credentials.";
    }
  });

  // If logged in and hash present, show dashboard
  if(sessionStorage.getItem("docweb_logged_in")==="1" && location.hash==="#dashboard"){
    document.getElementById("login-view").style.display="none";
    document.getElementById("dashboard-view").style.display="block";
    receptionistInit();
  }
}

// Homepage search redirect
function homepageSearch(){
  const form = document.getElementById("home-search");
  if(!form) return;
  form.addEventListener("submit",(e)=>{
    e.preventDefault();
    const city = form.city.value.trim();
    const q = city ? `?city=${encodeURIComponent(city)}` : "";
    location.href = "./doctors.html"+q;
  });
}

// Doctors page: filters
function doctorsPageInit(){
  const citySelect = document.getElementById("city-select");
  citySelect.innerHTML = `<option value="">All cities</option>` + cityOptions();

  const params = new URLSearchParams(location.search);
  const city = params.get("city") || "";
  citySelect.value = city;
  renderListing("listing", city);

  citySelect.addEventListener("change", ()=>{
    renderListing("listing", citySelect.value || "");
  });
}

// === DRY Header Rendering Logic ===
function generateHeaderHTML(currentPage) {
    let homeClass = currentPage === 'home' ? 'active' : '';
    let doctorsClass = currentPage === 'doctors' ? 'active' : '';

    const logoSrc = './logo1.png'; // Assuming logo is in the root directory
    
    return `
    <header class="header">
        <div class="container nav">
            <div class="nav-left">
                <img src="${logoSrc}" alt="DocWeb logo" height="80">
                <nav class="nav-links">
                    <a class="${homeClass}" href="./index.html">Home</a>
                    <a class="${doctorsClass}" href="./doctors.html">Search Doctors</a>
                    <a href="./index.html#about">About</a>
                    <a href="./index.html#contact">Contact</a>
                </nav>
            </div>
            <a class="btn green" href="./receptionist.html">Receptionist Portal</a>
        </div>
    </header>
    `;
}

function renderHeader(page){
    const headerPlaceholder = document.getElementById("header-placeholder");
    if(headerPlaceholder){
        headerPlaceholder.innerHTML = generateHeaderHTML(page);
    }
}
// === End Header Rendering Logic ===

// Boot by page
document.addEventListener("DOMContentLoaded", ()=>{
  const page = document.body.getAttribute("data-page");
  renderHeader(page); // Always render the header first

  if(page==="home") homepageSearch();
  if(page==="doctors") doctorsPageInit();
  if(page==="profile") renderProfile();
  if(page==="receptionist") receptionistLogin();
});