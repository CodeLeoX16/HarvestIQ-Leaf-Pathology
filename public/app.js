let currentFile = null;
let cameraStream = null;
let pendingDiseaseRegions = [];
let lastDiagnosisData = null;
let lastDiagnosisLang = null;

// UI DOM Handles
const langSelect = document.getElementById('langSelect');
const btnVoiceToggle = document.getElementById('btnVoiceToggle');
const voiceBtnLabel = document.getElementById('voiceBtnLabel');
const voiceStatusBar = document.getElementById('voiceStatusBar');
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
const btnReadReport = document.getElementById('btnReadReport');
const readBtnLabel = document.getElementById('readBtnLabel');
const btnExport = document.getElementById('btnExport');

const UI_STRINGS = {
  en: {
    analyzing: 'Analyzing Leaf Pathology...',
    translating: 'Converting report language without re-analysis...',
    translatedDone: 'Report converted to English.',
    unknownPlant: 'Unknown Host',
    unknownCondition: 'Pathological Specimen',
    none: 'None',
    healthy: 'Healthy',
    infected: 'Infected',
    inconclusive: 'Inconclusive',
    emptyItem: 'None required or detected.',
    voiceListening: 'Listening (EN / HI / BN)... Say "open camera", "gallery", "diagnose", "read report", or "PDF".',
    voiceStopped: 'Voice assistant paused.',
    voiceUnsupported: 'Speech recognition is not supported in this browser.',
    nothingToRead: 'Please run a leaf diagnosis first before reading the report.',
    readBtn: 'Read Report Aloud',
    stopReadBtn: 'Stop Reading'
  },
  hi: {
    analyzing: 'पत्ती की बीमारी का विश्लेषण हो रहा है...',
    translating: 'बिना दोबारा जांच के रिपोर्ट की भाषा बदली जा रही है...',
    translatedDone: 'रिपोर्ट हिन्दी में बदल दी गई है।',
    unknownPlant: 'अज्ञात पौधा',
    unknownCondition: 'पैथोलॉजिकल नमूना',
    none: 'कोई नहीं',
    healthy: 'स्वस्थ',
    infected: 'संक्रमित',
    inconclusive: 'अनिश्चित',
    emptyItem: 'कोई आवश्यकता नहीं या कुछ नहीं मिला।',
    voiceListening: 'सुन रहा है (अंग्रेज़ी / हिन्दी / बांग्ला)... बोलें: "कैमरा खोलो", "गैलरी", "जांच करो", "रिपोर्ट पढ़ो", या "पीडीएफ"।',
    voiceStopped: 'वॉइस असिस्टेंट बंद किया गया।',
    voiceUnsupported: 'इस ब्राउज़र में स्पीच रिकग्निशन समर्थित नहीं है।',
    nothingToRead: 'रिपोर्ट सुनने के लिए पहले पत्ती की जांच करें।',
    readBtn: 'रिपोर्ट पढ़कर सुनाएं',
    stopReadBtn: 'पढ़ना रोकें'
  },
  bn: {
    analyzing: 'পাতার রোগ বিশ্লেষণ হচ্ছে...',
    translating: 'পুনরায় পরীক্ষা ছাড়াই রিপোর্টের ভাষা পরিবর্তন করা হচ্ছে...',
    translatedDone: 'রিপোর্টটি বাংলায় রূপান্তরিত হয়েছে।',
    unknownPlant: 'অজানা উদ্ভিদ',
    unknownCondition: 'প্যাথলজিক্যাল নমুনা',
    none: 'নেই',
    healthy: 'সুস্থ',
    infected: 'সংক্রমিত',
    inconclusive: 'অনিশ্চিত',
    emptyItem: 'কোনো কিছুর প্রয়োজন নেই বা শনাক্ত হয়নি।',
    voiceListening: 'শুনছে (ইংরেজি / হিন্দি / বাংলা)... বলুন: "ক্যামেরা খোলো", "গ্যালারি", "রোগ দেখো", "রিপোর্ট পড়ো", বা "পিডিএফ"।',
    voiceStopped: 'ভয়েস অ্যাসিস্ট্যান্ট বন্ধ করা হয়েছে।',
    voiceUnsupported: 'এই ব্রাউজারে ভয়েস রিকগনিশন সমর্থিত নয়।',
    nothingToRead: 'রিপোর্ট শোনার আগে প্রথমে পাতা পরীক্ষা করুন।',
    readBtn: 'রিপোর্ট পড়ে শোনান',
    stopReadBtn: 'পড়া বন্ধ করুন'
  }
};

const SPEECH_LOCALE = {
  en: 'en-IN',
  hi: 'hi-IN',
  bn: 'bn-IN'
};

function getSelectedLanguage() {
  const val = langSelect ? langSelect.value : 'en';
  if (val === 'hi' || val === 'bn') return val;
  return 'en';
}

function updateReadButtonLabel(isSpeaking = false) {
  const strings = UI_STRINGS[getSelectedLanguage()] || UI_STRINGS.en;
  if (readBtnLabel) {
    readBtnLabel.textContent = isSpeaking ? strings.stopReadBtn : strings.readBtn;
  }
}

function setVoiceStatus(msg) {
  if (!voiceStatusBar) return;
  voiceStatusBar.textContent = msg;
  voiceStatusBar.classList.remove('hidden');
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

// Camera stream helpers
async function openCameraModal() {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' }
    });
    cameraVideo.srcObject = cameraStream;
    cameraModal.classList.remove('hidden');
  } catch (err) {
    alert('Camera permission denied or camera unavailable: ' + err.message);
  }
}

function closeCameraModal() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((t) => t.stop());
    cameraStream = null;
  }
  cameraModal.classList.add('hidden');
}

function captureCameraPhoto() {
  if (cameraModal.classList.contains('hidden')) return;
  const canvas = document.createElement('canvas');
  canvas.width = cameraVideo.videoWidth || 640;
  canvas.height = cameraVideo.videoHeight || 480;
  canvas.getContext('2d').drawImage(cameraVideo, 0, 0, canvas.width, canvas.height);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const file = new File([blob], 'camera_specimen.jpg', { type: 'image/jpeg' });
    loadImage(file);
    closeCameraModal();
  }, 'image/jpeg');
}

btnCamera.addEventListener('click', openCameraModal);
btnCancelCamera.addEventListener('click', closeCameraModal);
btnTakeSnap.addEventListener('click', captureCameraPhoto);

// Run Diagnosis (first time or when analyzing a new image)
async function runDiagnosis() {
  if (!currentFile) return;

  const lang = getSelectedLanguage();
  const strings = UI_STRINGS[lang] || UI_STRINGS.en;
  scanLaser.classList.remove('hidden');
  btnDiagnose.disabled = true;
  btnDiagnose.textContent = strings.analyzing;

  const fd = new FormData();
  fd.append('leafImage', currentFile);
  fd.append('language', lang);

  try {
    const res = await fetch('/api/diagnose', { method: 'POST', body: fd });
    if (!res.ok) {
      throw new Error('Diagnosis server response failed.');
    }

    const data = await res.json();
    lastDiagnosisData = data;
    lastDiagnosisLang = lang;
    renderDiagnosis(data, lang);
  } catch (err) {
    alert(err.message);
  } finally {
    scanLaser.classList.add('hidden');
    btnDiagnose.disabled = false;
    btnDiagnose.innerHTML = '<span class="btn-icon">🪄</span> Diagnose Leaf';
  }
}

btnDiagnose.addEventListener('click', runDiagnosis);

// Convert an already-generated report to another language WITHOUT re-analyzing the image
async function convertExistingReportLanguage(targetLang, autoSpeakAfter = false) {
  if (!lastDiagnosisData || diagnosticContent.classList.contains('hidden')) return;
  if (targetLang === lastDiagnosisLang) {
    if (autoSpeakAfter) speakReport(targetLang);
    return;
  }

  const strings = UI_STRINGS[targetLang] || UI_STRINGS.en;
  setVoiceStatus(strings.translating);

  try {
    const res = await fetch('/api/translate-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        report: lastDiagnosisData,
        target_language: targetLang
      })
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const translated = await res.json();
    lastDiagnosisData = translated;
    lastDiagnosisLang = targetLang;
    renderDiagnosis(translated, targetLang);
    setVoiceStatus(strings.translatedDone);
    if (autoSpeakAfter) {
      speakReport(targetLang);
    }
  } catch (err) {
    console.error('Report translation error:', err);
    setVoiceStatus(`Translation error: ${err.message}`);
  }
}
langSelect.addEventListener('change', () => {
  const newLang = getSelectedLanguage();
  updateReadButtonLabel(false);
  if (recognition) {
    recognition.lang = SPEECH_LOCALE[newLang] || 'en-IN';
  }
  if (lastDiagnosisData && !diagnosticContent.classList.contains('hidden')) {
    convertExistingReportLanguage(newLang, false);
  }
});

function renderDiagnosis(data, lang = getSelectedLanguage()) {
  emptyState.classList.add('hidden');
  diagnosticContent.classList.remove('hidden');

  const strings = UI_STRINGS[lang] || UI_STRINGS.en;
  updateReadButtonLabel(false);

  resPlant.textContent = data.plantName || strings.unknownPlant;
  resCondition.textContent = data.conditionName || strings.unknownCondition;
  resPathogen.textContent = data.pathogenType || strings.none;
  resConfidence.textContent = data.confidenceScore !== undefined ? `${data.confidenceScore}%` : '--';
  resSeverity.textContent = data.severityRating || strings.none;

  const rawStatus = (data.healthStatus || '').toLowerCase();
  const isHealthy = rawStatus === 'healthy' || rawStatus === 'সুস্থ' || rawStatus === 'स्वस्थ';
  const isInconclusive =
    rawStatus === 'inconclusive' || rawStatus === 'অনিশ্চিত' || rawStatus === 'अनिश्चित';

  if (isHealthy) {
    resStatusPill.textContent = strings.healthy;
    resStatusPill.className = 'status-pill healthy';
  } else if (isInconclusive) {
    resStatusPill.textContent = strings.inconclusive;
    resStatusPill.className = 'status-pill';
  } else {
    resStatusPill.textContent = strings.infected;
    resStatusPill.className = 'status-pill infected';
  }

  pendingDiseaseRegions =
    isHealthy || isInconclusive
      ? []
      : (data.diseaseRegions || data.disease_regions || data.regions || []);
  renderDiseaseRegions(pendingDiseaseRegions);

  fillList(resSymptoms, data.symptoms, strings.emptyItem);
  fillList(resCauses, data.causes, strings.emptyItem);
  fillList(resTreatments, data.treatments, strings.emptyItem);
  fillList(resOrganic, data.organicRemedies, strings.emptyItem);
  fillList(resPreventions, data.preventions, strings.emptyItem);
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

function fillList(el, items, emptyText) {
  el.replaceChildren();
  if (!Array.isArray(items) || items.length === 0) {
    const li = document.createElement('li');
    li.textContent = emptyText;
    el.appendChild(li);
    return;
  }
  items.forEach((text) => {
    const li = document.createElement('li');
    li.textContent = text;
    el.appendChild(li);
  });
}

// =========================================================
// VOICE READ-ALOUD (ENGLISH / HINDI / BENGALI)
// =========================================================

function buildSpokenReportText(data, lang) {
  const joinItems = (arr) => (Array.isArray(arr) && arr.length ? arr.join('. ') : '');
  if (lang === 'hi') {
    return [
      `पौधा: ${data.plantName || ''}`,
      `स्थिति: ${data.conditionName || ''}`,
      `स्वास्थ्य: ${data.healthStatus || ''}`,
      `लक्षण: ${joinItems(data.symptoms)}`,
      `कारण: ${joinItems(data.causes)}`,
      `उपचार: ${joinItems(data.treatments)}`,
      `जैविक उपाय: ${joinItems(data.organicRemedies)}`,
      `रोकथाम: ${joinItems(data.preventions)}`
    ].filter(Boolean).join('। ');
  }
  if (lang === 'bn') {
    return [
      `উদ্ভিদ: ${data.plantName || ''}`,
      `অবস্থা: ${data.conditionName || ''}`,
      `স্বাস্থ্য অবস্থা: ${data.healthStatus || ''}`,
      `লক্ষণ: ${joinItems(data.symptoms)}`,
      `কারণ: ${joinItems(data.causes)}`,
      `প্রতিকার: ${joinItems(data.treatments)}`,
      `জৈব সমাধান: ${joinItems(data.organicRemedies)}`,
      `প্রতিরোধ: ${joinItems(data.preventions)}`
    ].filter(Boolean).join('। ');
  }
  return [
    `Plant: ${data.plantName || ''}`,
    `Condition: ${data.conditionName || ''}`,
    `Status: ${data.healthStatus || ''}`,
    `Symptoms: ${joinItems(data.symptoms)}`,
    `Causes: ${joinItems(data.causes)}`,
    `Treatments: ${joinItems(data.treatments)}`,
    `Organic remedies: ${joinItems(data.organicRemedies)}`,
    `Preventions: ${joinItems(data.preventions)}`
  ].filter(Boolean).join('. ');
}

function speakReport(overrideLang = null) {
  const targetLang = overrideLang || getSelectedLanguage();
  const strings = UI_STRINGS[targetLang] || UI_STRINGS.en;

  if (!lastDiagnosisData || diagnosticContent.classList.contains('hidden')) {
    alert(strings.nothingToRead);
    return;
  }
  if (!('speechSynthesis' in window)) {
    alert('Text-to-speech is not supported in this browser.');
    return;
  }

  window.speechSynthesis.cancel();
  const locale = SPEECH_LOCALE[targetLang] || 'en-IN';
  const utterance = new SpeechSynthesisUtterance(buildSpokenReportText(lastDiagnosisData, targetLang));
  utterance.lang = locale;

  const voices = window.speechSynthesis.getVoices();
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith(targetLang)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  if (matchedVoice) {
    utterance.voice = matchedVoice;
  }

  utterance.onstart = () => updateReadButtonLabel(true);
  utterance.onend = () => updateReadButtonLabel(false);
  utterance.onerror = () => updateReadButtonLabel(false);

  window.speechSynthesis.speak(utterance);
}

btnReadReport.addEventListener('click', () => {
  if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
    updateReadButtonLabel(false);
    return;
  }
  speakReport();
});

// =========================================================
// VOICE COMMAND ASSISTANT (ENGLISH / HINDI / BENGALI)
// =========================================================

const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isVoiceListening = false;

function handleVoiceCommand(transcript) {
  const raw = (transcript || '').trim();
  const lower = raw.toLowerCase();
  if (!lower) return;

  setVoiceStatus(`"${raw}"`);

  const wantsRead =
    lower.includes('read') ||
    lower.includes('speak') ||
    raw.includes('पढ़') ||
    raw.includes('सुना') ||
    raw.includes('পড়') ||
    raw.includes('শোনা');

  // Switch language & convert existing report without re-analyzing image
  if (lower.includes('hindi') || raw.includes('हिन्दी') || raw.includes('हिंदी')) {
    langSelect.value = 'hi';
    if (recognition) recognition.lang = 'hi-IN';
    convertExistingReportLanguage('hi', wantsRead);
    return;
  }
  if (lower.includes('bengali') || lower.includes('bangla') || raw.includes('বাংলা')) {
    langSelect.value = 'bn';
    if (recognition) recognition.lang = 'bn-IN';
    convertExistingReportLanguage('bn', wantsRead);
    return;
  }
  if (lower.includes('english') || lower.includes('अंग्रेजी') || raw.includes('ইংরেজি')) {
    langSelect.value = 'en';
    if (recognition) recognition.lang = 'en-IN';
    convertExistingReportLanguage('en', wantsRead);
    return;
  }

  // Snap photo if camera is already open
  if (
    !cameraModal.classList.contains('hidden') &&
    (lower.includes('snap') || lower.includes('capture') || raw.includes('खींच') || raw.includes('তোলো'))
  ) {
    captureCameraPhoto();
    return;
  }

  // Open camera
  if (
    lower.includes('camera') ||
    lower.includes('photo') ||
    raw.includes('कैमरा') ||
    raw.includes('ক্যামেরা')
  ) {
    openCameraModal();
    return;
  }

  // Add image from gallery / file picker
  if (
    lower.includes('gallery') ||
    lower.includes('upload') ||
    lower.includes('file') ||
    raw.includes('गैलरी') ||
    raw.includes('গ্যালারি') ||
    raw.includes('ছবি')
  ) {
    fileInput.click();
    return;
  }

  // Run diagnosis
  if (
    lower.includes('diagnose') ||
    lower.includes('analyze') ||
    lower.includes('check') ||
    raw.includes('जांच') ||
    raw.includes('দেখো') ||
    raw.includes('পরীক্ষা')
  ) {
    runDiagnosis();
    return;
  }

  // Read report aloud
  if (wantsRead) {
    speakReport();
    return;
  }

  // Download / print PDF report in active language
  if (
    lower.includes('pdf') ||
    lower.includes('print') ||
    lower.includes('download') ||
    raw.includes('पीडीएफ') ||
    raw.includes('পিডিএফ')
  ) {
    window.print();
  }
}

if (SpeechRecognitionAPI) {
  recognition = new SpeechRecognitionAPI();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = SPEECH_LOCALE[getSelectedLanguage()] || 'en-IN';

  recognition.onstart = () => {
    isVoiceListening = true;
    voiceBtnLabel.textContent = 'Listening...';
    const strings = UI_STRINGS[getSelectedLanguage()] || UI_STRINGS.en;
    setVoiceStatus(strings.voiceListening);
  };

  recognition.onresult = (event) => {
    const result = event.results[0] && event.results[0][0] ? event.results[0][0].transcript : '';
    handleVoiceCommand(result);
  };

  recognition.onerror = (event) => {
    console.warn('Speech recognition error:', event.error);
  };

  recognition.onend = () => {
    isVoiceListening = false;
    voiceBtnLabel.textContent = 'Voice Assistant';
  };
}

btnVoiceToggle.addEventListener('click', () => {
  const strings = UI_STRINGS[getSelectedLanguage()] || UI_STRINGS.en;
  if (!recognition) {
    alert(strings.voiceUnsupported);
    return;
  }
  if (isVoiceListening) {
    recognition.stop();
    setVoiceStatus(strings.voiceStopped);
  } else {
    recognition.lang = SPEECH_LOCALE[getSelectedLanguage()] || 'en-IN';
    recognition.start();
  }
});

btnExport.addEventListener('click', () => {
  window.print();
});
