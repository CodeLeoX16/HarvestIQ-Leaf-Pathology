let currentLang = localStorage.getItem('harvestiq_home_lang') || 'en';
if (currentLang !== 'en' && currentLang !== 'hi' && currentLang !== 'bn') {
  currentLang = 'en';
}

let currentFile = null;
let cameraStream = null;
let pendingDiseaseRegions = [];
let lastDiagnosisData = null;
let lastDiagnosisLang = null;

// UI DOM Handles
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const dropzonePrompt = document.getElementById('dropzonePrompt');
const previewArea = document.getElementById('previewArea');
const leafPreview = document.getElementById('leafPreview');
const diseaseOverlay = document.getElementById('diseaseOverlay');
const scanLaser = document.getElementById('scanLaser');
const btnClearImage = document.getElementById('btnClearImage');
const btnDiagnose = document.getElementById('btnDiagnose');
const btnDiagnoseLabel = document.getElementById('btnDiagnoseLabel');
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

// Floating Voice Assistant Handles (matching Home Portal)
const voicePanel = document.getElementById('voicePanel');
const voiceFabBtn = document.getElementById('voiceFabBtn');
const voiceFabIcon = document.getElementById('voiceFabIcon');
const voiceFabLabel = document.getElementById('voiceFabLabel');
const voiceOrb = document.getElementById('voiceOrb');
const voiceWaveBar = document.getElementById('voiceWaveBar');
const voiceInlineMicBtn = document.getElementById('voiceInlineMicBtn');
const navVoiceBtn = document.getElementById('navVoiceBtn');
const voicePanelClose = document.getElementById('voicePanelClose');
const voiceStatusText = document.getElementById('voiceStatusText');
const voiceCommandForm = document.getElementById('voiceCommandForm');
const voiceCommandInput = document.getElementById('voiceCommandInput');
const voiceChipsContainer = document.getElementById('voiceChipsContainer');
const vaLangCycleBtn = document.getElementById('vaLangCycleBtn');

const UI_I18N = {
  en: {
    logoSub: 'AI POWERED',
    navHome: 'Home',
    navFeatures: 'Features',
    navDiseaseAI: 'Disease AI',
    navInsights: 'Insights',
    navGuide: 'Guide',
    navTeam: 'Team',
    navGuides: 'Guides',
    statusLive: 'Diagnostic Ready',
    navVoice: 'Voice',
    navPortal: 'Portal',
    heroTitle: 'Identify Plant Diseases in <span class="highlight">Seconds</span>',
    heroDesc: 'Upload or take a photo of an affected plant leaf. Our vision AI detects fungi, bacteria, viruses, nutrient deficiencies, and provides actionable remedies.',
    cardLeafPhoto: 'Leaf Photo',
    dropTitle: 'Click to upload or drag leaf image here',
    dropSub: 'Snap a clear, well-lit close up of the affected or healthy leaf surface.',
    btnUseCamera: 'Use Camera',
    diagnoseBtn: 'Diagnose Leaf',
    analyzing: 'Analyzing Leaf Pathology...',
    sampleHeader: 'NEED A TEST SAMPLE?',
    clickHint: 'Click to load',
    awaitingTitle: 'Awaiting Leaf Specimen',
    awaitingDesc: 'Select a sample above or upload your own leaf image, then click <strong>Diagnose Leaf</strong> to run deep pathology analysis.',
    lblPathogen: 'Pathogen Class',
    lblConfidence: 'Confidence',
    lblSeverity: 'Severity',
    secSymptoms: 'Observed Symptoms',
    secCauses: 'Etiology & Causes',
    secTreatments: 'Immediate Chemical / Field Treatments',
    secOrganic: 'Eco-Friendly & Organic Remedies',
    secPreventions: 'Long-Term Prevention Plan',
    btnPdf: 'Print / Save PDF Report',
    readBtn: 'Read Report Aloud',
    stopReadBtn: 'Stop Reading',
    translating: 'Converting report language without re-analysis...',
    translatedDone: 'Report converted to English.',
    unknownPlant: 'Unknown Host',
    unknownCondition: 'Pathological Specimen',
    none: 'None',
    healthy: 'Healthy',
    infected: 'Infected',
    inconclusive: 'Inconclusive',
    emptyItem: 'None required or detected.',
    vaTitle: 'HarvestIQ Voice Guide',
    vaSubtitle: 'English, हिन्दी & বাংলা Pathology Assistant',
    vaFabIdle: 'Voice Assistant',
    vaFabListening: 'Listening...',
    vaPlaceholder: 'Say or type command...',
    vaRunBtn: 'Run',
    vaQuickLabel: 'Quick Voice Commands',
    vaWelcome: 'Tap the mic and say e.g. "Open camera", "Upload from gallery", "Diagnose leaf", "Read report", or "বাংলায় অনুবাদ করুন".',
    vaListeningMsg: 'Listening (EN / HI / BN)... Speak a command or click a quick chip below.',
    nothingToRead: 'Please run a leaf diagnosis first before reading the report.',
    chips: [
      { label: '📷 Open Camera', cmd: 'open camera' },
      { label: '🖼️ Gallery', cmd: 'open gallery' },
      { label: '🪄 Diagnose Leaf', cmd: 'diagnose leaf' },
      { label: '🔊 Read Report', cmd: 'read report' },
      { label: '📄 Save PDF', cmd: 'save pdf' },
      { label: '🌐 हिन्दी', cmd: 'switch to hindi' },
      { label: '🌐 বাংলা', cmd: 'switch to bengali' },
      { label: '🏠 HarvestIQ Home', cmd: 'go home' }
    ]
  },
  hi: {
    logoSub: 'एआई संचालित',
    navHome: 'होम',
    navFeatures: 'विशेषताएं',
    navDiseaseAI: 'रोग पहचान',
    navInsights: 'इनसाइट्स',
    navGuide: 'मेंटर',
    navTeam: 'टीम',
    navGuides: 'गाइड',
    statusLive: 'जांच के लिए तैयार',
    navVoice: 'वॉइस',
    navPortal: 'पोर्टल',
    heroTitle: 'सेकंडों में पौधों की <span class="highlight">बीमारियों की पहचान</span> करें',
    heroDesc: 'प्रभावित पत्ती की फोटो अपलोड करें या कैमरे से लें। हमारा विज़न एआई फफूंद, बैक्टीरिया, वायरस और पोषक तत्वों की कमी का पता लगाता है।',
    cardLeafPhoto: 'पत्ती की फोटो',
    dropTitle: 'पत्ती की छवि अपलोड करने के लिए क्लिक करें या खींचें',
    dropSub: 'प्रभावित या स्वस्थ पत्ती की स्पष्ट और अच्छी रोशनी वाली क्लोज़-अप फोटो लें।',
    btnUseCamera: 'कैमरा खोलें',
    diagnoseBtn: 'पत्ती की जांच करें',
    analyzing: 'पत्ती की बीमारी का विश्लेषण हो रहा है...',
    sampleHeader: 'परीक्षण नमूना चाहिए?',
    clickHint: 'लोड करने के लिए क्लिक करें',
    awaitingTitle: 'पत्ती के नमूने की प्रतीक्षा है',
    awaitingDesc: 'ऊपर से कोई नमूना चुनें या अपनी पत्ती की छवि अपलोड करें, फिर <strong>पत्ती की जांच करें</strong> पर क्लिक करें।',
    lblPathogen: 'रोगजनक वर्ग',
    lblConfidence: 'सटीकता',
    lblSeverity: 'गंभीरता',
    secSymptoms: 'देखे गए लक्षण',
    secCauses: 'कारण और उत्पत्ति',
    secTreatments: 'तत्काल रासायनिक / खेत उपचार',
    secOrganic: 'पर्यावरण-अनुकूल और जैविक उपाय',
    secPreventions: 'दीर्घकालिक रोकथाम योजना',
    btnPdf: 'प्रिंट / पीडीएफ रिपोर्ट सेव करें',
    readBtn: 'रिपोर्ट पढ़कर सुनाएं',
    stopReadBtn: 'पढ़ना रोकें',
    translating: 'बिना दोबारा जांच के रिपोर्ट की भाषा बदली जा रही है...',
    translatedDone: 'रिपोर्ट हिन्दी में बदल दी गई है।',
    unknownPlant: 'अज्ञात पौधा',
    unknownCondition: 'पैथोलॉजिकल नमूना',
    none: 'कोई नहीं',
    healthy: 'स्वस्थ',
    infected: 'संक्रमित',
    inconclusive: 'अनिश्चित',
    emptyItem: 'कोई आवश्यकता नहीं या कुछ नहीं मिला।',
    vaTitle: 'HarvestIQ वॉइस गाइड',
    vaSubtitle: 'English, हिन्दी और বাংলা स्मार्ट सहायक',
    vaFabIdle: 'वॉइस असिस्टेंट',
    vaFabListening: 'सुन रहा है...',
    vaPlaceholder: 'कमांड बोलें या लिखें...',
    vaRunBtn: 'चलाएं',
    vaQuickLabel: 'त्वरित वॉइस कमांड',
    vaWelcome: 'माइक दबाएं और बोलें: "कैमरा खोलो", "गैलरी", "जांच करो", "रिपोर्ट पढ़ो", या "বাংলায় অনুবাদ করুন"।',
    vaListeningMsg: 'सुन रहा है (अंग्रेज़ी / हिन्दी / बांग्ला)... कमांड बोलें।',
    nothingToRead: 'रिपोर्ट सुनने के लिए पहले पत्ती की जांच करें।',
    chips: [
      { label: '📷 कैमरा खोलें', cmd: 'कैमरा खोलो' },
      { label: '🖼️ गैलरी', cmd: 'गैलरी' },
      { label: '🪄 जांच करें', cmd: 'जांच करो' },
      { label: '🔊 रिपोर्ट पढ़ें', cmd: 'रिपोर्ट पढ़ो' },
      { label: '📄 पीडीएफ सेव', cmd: 'पीडीएफ' },
      { label: '🌐 English', cmd: 'switch to english' },
      { label: '🌐 বাংলা', cmd: 'switch to bengali' },
      { label: '🏠 होम पेज', cmd: 'go home' }
    ]
  },
  bn: {
    logoSub: 'এআই চালিত',
    navHome: 'হোম',
    navFeatures: 'বৈশিষ্ট্য',
    navDiseaseAI: 'রোগ শনাক্তকরণ',
    navInsights: 'তথ্যচিত্র',
    navGuide: 'মেন্টর',
    navTeam: 'টিম',
    navGuides: 'গাইড',
    statusLive: 'পরীক্ষার জন্য প্রস্তুত',
    navVoice: 'ভয়েস',
    navPortal: 'পোর্টাল',
    heroTitle: 'কয়েক সেকেন্ডে উদ্ভিদের <span class="highlight">রোগ শনাক্ত করুন</span>',
    heroDesc: 'আক্রান্ত পাতার ছবি আপলোড করুন বা ক্যামেরায় তুলুন। আমাদের ভিশন এআই ছত্রাক, ব্যাকটেরিয়া, ভাইরাস ও পুষ্টির ঘাটতি শনাক্ত করে প্রতিকার দেয়।',
    cardLeafPhoto: 'পাতার ছবি',
    dropTitle: 'পাতার ছবি আপলোড করতে ক্লিক করুন বা টেনে আনুন',
    dropSub: 'আক্রান্ত বা সুস্থ পাতার স্পষ্ট ও পর্যাপ্ত আলোয় তোলা ছবি দিন।',
    btnUseCamera: 'ক্যামেরা ব্যবহার করুন',
    diagnoseBtn: 'পাতা পরীক্ষা করুন',
    analyzing: 'পাতার রোগ বিশ্লেষণ হচ্ছে...',
    sampleHeader: 'পরীক্ষার নমুনা প্রয়োজন?',
    clickHint: 'লোড করতে ক্লিক করুন',
    awaitingTitle: 'পাতার নমুনার অপেক্ষায়',
    awaitingDesc: 'উপর থেকে একটি নমুনা বেছে নিন বা নিজের পাতার ছবি আপলোড করে <strong>পাতা পরীক্ষা করুন</strong> বাটনে ক্লিক করুন।',
    lblPathogen: 'রোগজীবাণুর ধরন',
    lblConfidence: 'নির্ভুলতা',
    lblSeverity: 'তীব্রতা',
    secSymptoms: 'দৃশ্যমান লক্ষণসমূহ',
    secCauses: 'রোগের কারণ',
    secTreatments: 'তাৎক্ষণিক রাসায়নিক ও মাঠ পর্যায়ের চিকিৎসা',
    secOrganic: 'পরিবেশবান্ধব ও জৈব প্রতিকার',
    secPreventions: 'দীর্ঘমেয়াদী প্রতিরোধ পরিকল্পনা',
    btnPdf: 'প্রিন্ট / পিডিএফ রিপোর্ট সংরক্ষণ',
    readBtn: 'রিপোর্ট পড়ে শোনান',
    stopReadBtn: 'পড়া বন্ধ করুন',
    translating: 'পুনরায় পরীক্ষা ছাড়াই রিপোর্টের ভাষা পরিবর্তন করা হচ্ছে...',
    translatedDone: 'রিপোর্টটি বাংলায় রূপান্তরিত হয়েছে।',
    unknownPlant: 'অজানা উদ্ভিদ',
    unknownCondition: 'প্যাথলজিক্যাল নমুনা',
    none: 'নেই',
    healthy: 'সুস্থ',
    infected: 'সংক্রমিত',
    inconclusive: 'অনিশ্চিত',
    emptyItem: 'কোনো কিছুর প্রয়োজন নেই বা শনাক্ত হয়নি।',
    vaTitle: 'HarvestIQ ভয়েস গাইড',
    vaSubtitle: 'English, हिन्दी ও বাংলা স্মার্ট সহকারী',
    vaFabIdle: 'ভয়েস অ্যাসিস্ট্যান্ট',
    vaFabListening: 'শুনছি...',
    vaPlaceholder: 'কমান্ড বলুন বা লিখুন...',
    vaRunBtn: 'চালান',
    vaQuickLabel: 'দ্রুত ভয়েস কমান্ড',
    vaWelcome: 'মাইকে চাপ দিন এবং বলুন যেমন "ক্যামেরা খোলো", "গ্যালারি", "রোগ দেখো", "রিপোর্ট পড়ো", বা "Switch to English"।',
    vaListeningMsg: 'শুনছে (ইংরেজি / হিন্দি / বাংলা)... কমান্ড বলুন।',
    nothingToRead: 'রিপোর্ট শোনার আগে প্রথমে পাতা পরীক্ষা করুন।',
    chips: [
      { label: '📷 ক্যামেরা খোলো', cmd: 'ক্যামেরা খোলো' },
      { label: '🖼️ গ্যালারি', cmd: 'গ্যালারি' },
      { label: '🪄 পাতা পরীক্ষা', cmd: 'রোগ দেখো' },
      { label: '🔊 রিপোর্ট পড়ো', cmd: 'রিপোর্ট পড়ো' },
      { label: '📄 পিডিএফ সেভ', cmd: 'পিডিএফ' },
      { label: '🌐 English', cmd: 'switch to english' },
      { label: '🌐 हिन्दी', cmd: 'switch to hindi' },
      { label: '🏠 হোম পেজ', cmd: 'go home' }
    ]
  }
};

const SPEECH_LOCALE = {
  en: 'en-IN',
  hi: 'hi-IN',
  bn: 'bn-IN'
};

function setStatus(message) {
  if (voiceStatusText) voiceStatusText.textContent = message;
}

function speak(text, lang = currentLang) {
  if (!('speechSynthesis' in window) || !text) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = SPEECH_LOCALE[lang] || 'en-IN';
  const voices = window.speechSynthesis.getVoices();
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith(lang)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  if (matchedVoice) utterance.voice = matchedVoice;
  window.speechSynthesis.speak(utterance);
}

function updateReadButtonLabel(isSpeaking = false) {
  const dict = UI_I18N[currentLang] || UI_I18N.en;
  if (readBtnLabel) {
    readBtnLabel.textContent = isSpeaking ? dict.stopReadBtn : dict.readBtn;
  }
}

function renderChips(lang) {
  if (!voiceChipsContainer) return;
  const chips = (UI_I18N[lang] || UI_I18N.en).chips;
  voiceChipsContainer.innerHTML = chips
    .map((c) => `<button type="button" class="voice-chip" data-cmd="${c.cmd}">${c.label}</button>`)
    .join('');

  voiceChipsContainer.querySelectorAll('.voice-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const cmd = chip.getAttribute('data-cmd') || '';
      if (voiceCommandInput) voiceCommandInput.value = cmd;
      processCommand(cmd);
    });
  });
}

// Convert existing report language WITHOUT re-analyzing the leaf image
async function convertExistingReportLanguage(targetLang, autoSpeakAfter = false) {
  if (!lastDiagnosisData || diagnosticContent.classList.contains('hidden')) return;
  if (targetLang === lastDiagnosisLang) {
    if (autoSpeakAfter) speakReport(targetLang);
    return;
  }

  const dict = UI_I18N[targetLang] || UI_I18N.en;
  setStatus(dict.translating);

  try {
    const res = await fetch('/api/translate-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        report: lastDiagnosisData,
        target_language: targetLang
      })
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const translated = await res.json();
    lastDiagnosisData = translated;
    lastDiagnosisLang = targetLang;
    renderDiagnosis(translated, targetLang);
    setStatus(dict.translatedDone);
    if (autoSpeakAfter) {
      speakReport(targetLang);
    }
  } catch (err) {
    console.error('Report translation error:', err);
  }
}

function setAppLanguage(lang, autoSpeakAfter = false) {
  currentLang = lang === 'hi' || lang === 'bn' ? lang : 'en';
  localStorage.setItem('harvestiq_home_lang', currentLang);
  document.documentElement.lang = currentLang;

  const dict = UI_I18N[currentLang];

  document.querySelectorAll('[data-ui]').forEach((el) => {
    const key = el.getAttribute('data-ui');
    if (dict[key]) el.textContent = dict[key];
  });

  document.querySelectorAll('[data-ui-html]').forEach((el) => {
    const key = el.getAttribute('data-ui-html');
    if (dict[key]) el.innerHTML = dict[key];
  });

  document.querySelectorAll('.lang-pill-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-lang') === currentLang);
  });

  if (btnDiagnoseLabel) btnDiagnoseLabel.textContent = dict.diagnoseBtn;
  if (voiceCommandInput) voiceCommandInput.placeholder = dict.vaPlaceholder;
  if (voiceFabLabel && !isListening) voiceFabLabel.textContent = dict.vaFabIdle;
  updateReadButtonLabel(false);
  renderChips(currentLang);

  if (recognition) {
    recognition.lang = SPEECH_LOCALE[currentLang] || 'en-IN';
  }

  if (lastDiagnosisData && !diagnosticContent.classList.contains('hidden')) {
    convertExistingReportLanguage(currentLang, autoSpeakAfter);
  } else {
    setStatus(dict.vaWelcome);
  }
}

document.querySelectorAll('.lang-pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    setAppLanguage(btn.getAttribute('data-lang') || 'en', false);
  });
});

if (vaLangCycleBtn) {
  vaLangCycleBtn.addEventListener('click', () => {
    const order = ['en', 'hi', 'bn'];
    const next = order[(order.indexOf(currentLang) + 1) % order.length];
    setAppLanguage(next, false);
  });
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

// Camera controls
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

// Run Diagnosis
async function runDiagnosis() {
  if (!currentFile) return;

  const dict = UI_I18N[currentLang] || UI_I18N.en;
  scanLaser.classList.remove('hidden');
  btnDiagnose.disabled = true;
  if (btnDiagnoseLabel) btnDiagnoseLabel.textContent = dict.analyzing;

  const fd = new FormData();
  fd.append('leafImage', currentFile);
  fd.append('language', currentLang);

  try {
    const res = await fetch('/api/diagnose', { method: 'POST', body: fd });
    if (!res.ok) throw new Error('Diagnosis server response failed.');

    const data = await res.json();
    lastDiagnosisData = data;
    lastDiagnosisLang = currentLang;
    renderDiagnosis(data, currentLang);
  } catch (err) {
    alert(err.message);
  } finally {
    scanLaser.classList.add('hidden');
    btnDiagnose.disabled = false;
    if (btnDiagnoseLabel) btnDiagnoseLabel.textContent = dict.diagnoseBtn;
  }
}

btnDiagnose.addEventListener('click', runDiagnosis);

function renderDiagnosis(data, lang = currentLang) {
  emptyState.classList.add('hidden');
  diagnosticContent.classList.remove('hidden');

  const dict = UI_I18N[lang] || UI_I18N.en;
  updateReadButtonLabel(false);

  resPlant.textContent = data.plantName || dict.unknownPlant;
  resCondition.textContent = data.conditionName || dict.unknownCondition;
  resPathogen.textContent = data.pathogenType || dict.none;
  resConfidence.textContent = data.confidenceScore !== undefined ? `${data.confidenceScore}%` : '--';
  resSeverity.textContent = data.severityRating || dict.none;

  const rawStatus = (data.healthStatus || '').toLowerCase();
  const isHealthy = rawStatus === 'healthy' || rawStatus === 'সুস্থ' || rawStatus === 'स्वस्थ';
  const isInconclusive =
    rawStatus === 'inconclusive' || rawStatus === 'অনিশ্চিত' || rawStatus === 'अनिश्चित';

  if (isHealthy) {
    resStatusPill.textContent = dict.healthy;
    resStatusPill.className = 'status-pill healthy';
  } else if (isInconclusive) {
    resStatusPill.textContent = dict.inconclusive;
    resStatusPill.className = 'status-pill';
  } else {
    resStatusPill.textContent = dict.infected;
    resStatusPill.className = 'status-pill infected';
  }

  pendingDiseaseRegions =
    isHealthy || isInconclusive
      ? []
      : (data.diseaseRegions || data.disease_regions || data.regions || []);
  renderDiseaseRegions(pendingDiseaseRegions);

  fillList(resSymptoms, data.symptoms, dict.emptyItem);
  fillList(resCauses, data.causes, dict.emptyItem);
  fillList(resTreatments, data.treatments, dict.emptyItem);
  fillList(resOrganic, data.organicRemedies, dict.emptyItem);
  fillList(resPreventions, data.preventions, dict.emptyItem);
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
  const targetLang = overrideLang || currentLang;
  const dict = UI_I18N[targetLang] || UI_I18N.en;

  if (!lastDiagnosisData || diagnosticContent.classList.contains('hidden')) {
    setStatus(dict.nothingToRead);
    speak(dict.nothingToRead, targetLang);
    return;
  }
  if (!('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(buildSpokenReportText(lastDiagnosisData, targetLang));
  utterance.lang = SPEECH_LOCALE[targetLang] || 'en-IN';

  const voices = window.speechSynthesis.getVoices();
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith(targetLang)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  if (matchedVoice) utterance.voice = matchedVoice;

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
// VOICE COMMAND ASSISTANT (MATCHING HOME PORTAL + LEAF TOOLS)
// =========================================================

const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isListening = false;

function updateListeningUI(active) {
  isListening = active;
  const dict = UI_I18N[currentLang];
  if (voiceFabBtn) voiceFabBtn.classList.toggle('listening', active);
  if (navVoiceBtn) navVoiceBtn.classList.toggle('listening', active);
  if (voiceOrb) voiceOrb.classList.toggle('active', active);
  if (voiceWaveBar) voiceWaveBar.classList.toggle('active', active);
  if (voiceInlineMicBtn) voiceInlineMicBtn.classList.toggle('listening', active);
  if (voiceFabIcon) {
    voiceFabIcon.className = active ? 'fas fa-waveform-lines' : 'fas fa-microphone';
  }
  if (voiceFabLabel) {
    voiceFabLabel.textContent = active ? dict.vaFabListening : dict.vaFabIdle;
  }
}

function processCommand(rawText) {
  const raw = (rawText || '').trim();
  const lower = raw.toLowerCase();
  if (!lower) return;

  const wantsRead =
    lower.includes('read') ||
    lower.includes('speak') ||
    raw.includes('पढ़') ||
    raw.includes('सुना') ||
    raw.includes('পড়') ||
    raw.includes('শোনা');

  // Switch language & translate existing report without re-analyzing
  if (lower.includes('hindi') || raw.includes('हिन्दी') || raw.includes('हिंदी')) {
    setAppLanguage('hi', wantsRead);
    return;
  }
  if (lower.includes('bengali') || lower.includes('bangla') || raw.includes('বাংলা')) {
    setAppLanguage('bn', wantsRead);
    return;
  }
  if (lower.includes('english') || lower.includes('अंग्रेजी') || raw.includes('ইংরেজি')) {
    setAppLanguage('en', wantsRead);
    return;
  }

  // Navigate back to HarvestIQ Home Portal
  if (lower.includes('home') || lower.includes('portal') || raw.includes('होम') || raw.includes('হোম')) {
    window.location.href = 'https://smartfarmingwithcodoliox16.netlify.app/';
    return;
  }

  // Snap photo if camera modal is open
  if (
    !cameraModal.classList.contains('hidden') &&
    (lower.includes('snap') || lower.includes('capture') || raw.includes('खींच') || raw.includes('তোলো'))
  ) {
    captureCameraPhoto();
    return;
  }

  // Open camera
  if (lower.includes('camera') || lower.includes('photo') || raw.includes('कैमरा') || raw.includes('ক্যামেরা')) {
    openCameraModal();
    return;
  }

  // Open gallery / file picker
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

  // Save / print PDF in current language
  if (lower.includes('pdf') || lower.includes('print') || raw.includes('पीडीएफ') || raw.includes('পিডিএফ')) {
    window.print();
    return;
  }

  setStatus(`"${raw}"`);
}

if (SpeechRecognitionAPI) {
  recognition = new SpeechRecognitionAPI();
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    updateListeningUI(true);
    setStatus(UI_I18N[currentLang].vaListeningMsg);
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0]?.[0]?.transcript || '';
    if (voiceCommandInput) voiceCommandInput.value = transcript;
    setStatus(`${currentLang === 'bn' ? 'শোনা গেছে:' : currentLang === 'hi' ? 'सुना गया:' : 'Heard:'} "${transcript}"`);
    processCommand(transcript);
  };

  recognition.onerror = (event) => {
    updateListeningUI(false);
    setStatus(`Mic notice (${event.error}). Tap mic again or type a command below.`);
  };

  recognition.onend = () => {
    updateListeningUI(false);
  };
}

function startVoiceAssistant() {
  if (voicePanel) {
    voicePanel.classList.add('open');
    voicePanel.setAttribute('aria-hidden', 'false');
  }
  if (!recognition) {
    setStatus('Speech recognition is not supported in this browser. Type a command or click a chip below.');
    return;
  }
  if (isListening) {
    recognition.stop();
  } else {
    recognition.lang = SPEECH_LOCALE[currentLang] || 'en-IN';
    try {
      recognition.start();
    } catch (_) {}
  }
}

if (voiceFabBtn) voiceFabBtn.addEventListener('click', startVoiceAssistant);
if (navVoiceBtn) navVoiceBtn.addEventListener('click', startVoiceAssistant);
if (voiceInlineMicBtn) voiceInlineMicBtn.addEventListener('click', startVoiceAssistant);

if (voicePanelClose && voicePanel) {
  voicePanelClose.addEventListener('click', () => {
    if (recognition && isListening) recognition.stop();
    voicePanel.classList.remove('open');
    voicePanel.setAttribute('aria-hidden', 'true');
  });
}

if (voiceCommandForm && voiceCommandInput) {
  voiceCommandForm.addEventListener('submit', (e) => {
    e.preventDefault();
    processCommand(voiceCommandInput.value);
  });
}

btnExport.addEventListener('click', () => {
  window.print();
});

// Initialize synced language on page load
setAppLanguage(currentLang, false);
