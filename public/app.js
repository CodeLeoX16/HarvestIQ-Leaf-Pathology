let currentFile = null;
let cameraStream = null;
let pendingDiseaseRegions = [];

// UI DOM Handles
const langSelect = document.getElementById('langSelect');
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const dropzonePrompt = document.getElementById('dropzonePrompt');
const previewArea = document.getElementById('previewArea');
const leafPreview = document.getElementById('leafPreview');
const diseaseOverlay = document.getElementById('diseaseOverlay');
const scanLaser = document.getElementById('scanLaser');
const btnClearImage = document.getElementById('btnClearImage');
const btnDiagnose = document.getElementById('btnDiagnose');
const btnCamera = document.getElementById('btnCamera');

// Camera Modal Handles
const cameraModal = document.getElementById('cameraModal');
const cameraVideo = document.getElementById('cameraVideo');
const btnTakeSnap = document.getElementById('btnTakeSnap');
const btnCancelCamera = document.getElementById('btnCancelCamera');

// Result View Handles
const emptyState = document.getElementById('emptyState');
const diagnosticContent = document.getElementById('diagnosticContent');
const resPlant = document.getElementById('resPlant');
const resCondition = document.getElementById('resCondition');
const resStatusPill = document.getElementById('resStatusPill');
const resPathogen = document.getElementById('resPathogen');
const resConfidence = document.getElementById('resConfidence');
const resSeverity = document.getElementById('resSeverity');
const resSymptoms = document.getElementById('resSymptoms');
const resCauses = document.getElementById('resCauses');
const resTreatments = document.getElementById('resTreatments');
const resOrganic = document.getElementById('resOrganic');
const resPreventions = document.getElementById('resPreventions');
const btnExport = document.getElementById('btnExport');

function getSelectedLanguage() {
  return langSelect && langSelect.value === 'bn' ? 'bn' : 'en';
}

leafPreview.addEventListener('load', () => {
  renderDiseaseRegions(pendingDiseaseRegions);
});

// Sample Generators for Immediate Testing
const sampleDrawers = {
  apple: (ctx) => {
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 0, 300, 300);
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(120, 110, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(190, 180, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 4;
    ctx.stroke();
  },
  tomato: (ctx) => {
    ctx.fillStyle = '#3f6212';
    ctx.fillRect(0, 0, 300, 300);
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(130, 140, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 5;
    ctx.stroke();
  },
  corn: (ctx) => {
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(0, 0, 300, 300);
    ctx.fillStyle = '#c2410c';
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.arc(50 + i * 22, 60 + (i % 3) * 60, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  healthy: (ctx) => {
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, 300, 300);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(150, 150, 95, 0, Math.PI * 2);
    ctx.fill();
  }
};

// Dropzone file handling
dropzone.addEventListener('click', () => {
  if (!currentFile) fileInput.click();
});

fileInput.addEventListener('change', (e) => {
  if (e.target.files && e.target.files[0]) {
    loadImage(e.target.files[0]);
  }
});

dropzone.addEventListener('dragover', (e) => e.preventDefault());
dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
    loadImage(e.dataTransfer.files[0]);
  }
});

btnClearImage.addEventListener('click', (e) => {
  e.stopPropagation();
  currentFile = null;
  fileInput.value = '';
  previewArea.classList.add('hidden');
  diseaseOverlay.replaceChildren();
  pendingDiseaseRegions = [];
  dropzonePrompt.classList.remove('hidden');
  btnDiagnose.disabled = true;
  btnDiagnose.classList.remove('ready');
});

function loadImage(file) {
  currentFile = file;
  const reader = new FileReader();
  reader.onload = (e) => {
    leafPreview.src = e.target.result;
    diseaseOverlay.replaceChildren();
    pendingDiseaseRegions = [];
    dropzonePrompt.classList.add('hidden');
    previewArea.classList.remove('hidden');
    btnDiagnose.disabled = false;
    btnDiagnose.classList.add('ready');
  };
  reader.readAsDataURL(file);
}

// Sample Card triggers
document.querySelectorAll('.sample-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const type = btn.dataset.type;
    const drawer = sampleDrawers[type];
    if (!drawer) return;
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 300;
    drawer(canvas.getContext('2d'));
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `${type}_specimen.png`, { type: 'image/png' });
      loadImage(file);
    }, 'image/png');
  });
});

// Camera stream triggers
btnCamera.addEventListener('click', async () => {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' }
    });
    cameraVideo.srcObject = cameraStream;
    cameraModal.classList.remove('hidden');
  } catch (err) {
    alert('Camera permission denied or camera unavailable: ' + err.message);
  }
});

btnCancelCamera.addEventListener('click', () => {
  if (cameraStream) {
    cameraStream.getTracks().forEach((t) => t.stop());
    cameraStream = null;
  }
  cameraModal.classList.add('hidden');
});

btnTakeSnap.addEventListener('click', () => {
  const canvas = document.createElement('canvas');
  canvas.width = cameraVideo.videoWidth || 640;
  canvas.height = cameraVideo.videoHeight || 480;
  canvas.getContext('2d').drawImage(cameraVideo, 0, 0, canvas.width, canvas.height);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const file = new File([blob], 'camera_specimen.jpg', { type: 'image/jpeg' });
    loadImage(file);
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      cameraStream = null;
    }
    cameraModal.classList.add('hidden');
  }, 'image/jpeg');
});

// Run Diagnosis
btnDiagnose.addEventListener('click', async () => {
  if (!currentFile) return;

  const lang = getSelectedLanguage();
  scanLaser.classList.remove('hidden');
  btnDiagnose.disabled = true;
  btnDiagnose.textContent = lang === 'bn' ? 'পাতার রোগ বিশ্লেষণ হচ্ছে...' : 'Analyzing Leaf Pathology...';

  const fd = new FormData();
  fd.append('leafImage', currentFile);
  fd.append('language', lang);

  try {
    const res = await fetch('/api/diagnose', { method: 'POST', body: fd });
    if (!res.ok) {
      throw new Error(lang === 'bn' ? 'ডায়াগনসিস সার্ভার থেকে সঠিক সাড়া পাওয়া যায়নি।' : 'Diagnosis server response failed.');
    }

    const data = await res.json();
    renderDiagnosis(data, lang);
  } catch (err) {
    alert(err.message);
  } finally {
    scanLaser.classList.add('hidden');
    btnDiagnose.disabled = false;
    btnDiagnose.innerHTML = '<span class="btn-icon">🪄</span> Diagnose Leaf';
  }
});

function renderDiagnosis(data, lang = getSelectedLanguage()) {
  emptyState.classList.add('hidden');
  diagnosticContent.classList.remove('hidden');

  const isBn = lang === 'bn';
  resPlant.textContent = data.plantName || (isBn ? 'অজানা উদ্ভিদ' : 'Unknown Host');
  resCondition.textContent = data.conditionName || (isBn ? 'প্যাথলজিক্যাল নমুনা' : 'Pathological Specimen');
  resPathogen.textContent = data.pathogenType || (isBn ? 'নেই' : 'None');
  resConfidence.textContent = data.confidenceScore !== undefined ? `${data.confidenceScore}%` : '--';
  resSeverity.textContent = data.severityRating || (isBn ? 'নেই' : 'None');

  const rawStatus = (data.healthStatus || '').toLowerCase();
  const isHealthy = rawStatus === 'healthy' || rawStatus === 'সুস্থ';
  const isInconclusive = rawStatus === 'inconclusive' || rawStatus === 'অনিশ্চিত';

  if (isHealthy) {
    resStatusPill.textContent = isBn ? 'সুস্থ' : 'Healthy';
    resStatusPill.className = 'status-pill healthy';
  } else if (isInconclusive) {
    resStatusPill.textContent = isBn ? 'অনিশ্চিত' : 'Inconclusive';
    resStatusPill.className = 'status-pill';
  } else {
    resStatusPill.textContent = isBn ? 'সংক্রমিত' : 'Infected';
    resStatusPill.className = 'status-pill infected';
  }

  pendingDiseaseRegions = isHealthy
    ? []
    : (data.diseaseRegions || data.disease_regions || data.regions || []);
  renderDiseaseRegions(pendingDiseaseRegions);

  fillList(resSymptoms, data.symptoms, isBn);
  fillList(resCauses, data.causes, isBn);
  fillList(resTreatments, data.treatments, isBn);
  fillList(resOrganic, data.organicRemedies, isBn);
  fillList(resPreventions, data.preventions, isBn);
}

function renderDiseaseRegions(regions) {
  diseaseOverlay.replaceChildren();

  const imageWidth = leafPreview.naturalWidth;
  const imageHeight = leafPreview.naturalHeight;
  if (!imageWidth || !imageHeight || !Array.isArray(regions)) return;

  diseaseOverlay.setAttribute('viewBox', `0 0 ${imageWidth} ${imageHeight}`);
  diseaseOverlay.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  regions
    .filter((region) => (
      region &&
      Number.isFinite(Number(region.x)) &&
      Number.isFinite(Number(region.y)) &&
      Number.isFinite(Number(region.width)) &&
      Number.isFinite(Number(region.height))
    ))
    .forEach((region) => {
      const x = Math.max(0, Math.min(1, Number(region.x))) * imageWidth;
      const y = Math.max(0, Math.min(1, Number(region.y))) * imageHeight;
      const width = Math.max(0, Math.min(1 - x / imageWidth, Number(region.width))) * imageWidth;
      const height = Math.max(0, Math.min(1 - y / imageHeight, Number(region.height))) * imageHeight;

      if (width < 2 || height < 2) return;

      const box = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      box.setAttribute('x', x);
      box.setAttribute('y', y);
      box.setAttribute('width', width);
      box.setAttribute('height', height);
      box.setAttribute('rx', Math.min(width, height) * 0.18);
      box.classList.add('disease-region');
      diseaseOverlay.appendChild(box);

      if (region.label) {
        const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        label.setAttribute('x', x + 8);
        label.setAttribute('y', Math.max(18, y - 6));
        label.textContent = region.label;
        label.classList.add('disease-region-label');
        diseaseOverlay.appendChild(label);
      }
    });
}

function fillList(el, items, isBn = false) {
  el.replaceChildren();
  if (!Array.isArray(items) || items.length === 0) {
    const li = document.createElement('li');
    li.textContent = isBn ? 'কোনো কিছুর প্রয়োজন নেই বা শনাক্ত হয়নি।' : 'None required or detected.';
    el.appendChild(li);
    return;
  }
  items.forEach((text) => {
    const li = document.createElement('li');
    li.textContent = text;
    el.appendChild(li);
  });
}

btnExport.addEventListener('click', () => {
  window.print();
});
