import io
import json
import os
from typing import Any, Dict, List, Optional

import torch
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from google import genai
from google.genai import types
from PIL import Image
from pydantic import BaseModel

try:
    from transformers import AutoImageProcessor, AutoModelForImageClassification

    TRANSFORMERS_AVAILABLE = True
except Exception as import_err:
    print("Transformers unavailable (skipping local ViT model):", repr(import_err))
    AutoImageProcessor = None
    AutoModelForImageClassification = None
    TRANSFORMERS_AVAILABLE = False

load_dotenv()

app = FastAPI(title="HarvestIQ Leaf Disease Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =========================================================
# 1. GEMINI CLIENT INITIALIZATION (WITH MULTI-KEY FAILOVER)
# =========================================================


def _collect_gemini_keys() -> List[str]:
    keys: List[str] = []
    primary = (os.getenv("GEMINI_API_KEY") or "").strip()
    if primary:
        keys.append(primary)
    for idx in range(1, 10):
        val = (os.getenv(f"GEMINI_API_KEY_{idx}") or "").strip()
        if val and val not in keys:
            keys.append(val)
    return keys


GEMINI_KEYS = _collect_gemini_keys()
ai_clients: List[genai.Client] = [genai.Client(api_key=k) for k in GEMINI_KEYS]

if not ai_clients:
    print("Warning: No GEMINI_API_KEY found. Gemini diagnostics/enrichment disabled.")


def _generate_with_failover(contents: Any) -> Optional[str]:
    for i, client in enumerate(ai_clients):
        try:
            response = client.models.generate_content(
                model="gemini-3.5-flash-lite",
                contents=contents,
                config={"response_mime_type": "application/json"},
            )
            if response.text:
                return response.text
        except Exception as err:
            print(f"Gemini key #{i + 1} failed: {err}")
    return None


# =========================================================
# 2. LOCAL VISION MODEL INITIALIZATION (OPTIONAL FALLBACK)
# =========================================================

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
MODEL_ID = "wambugu71/crop_leaf_diseases_vit"

processor: Optional[Any] = None
model: Optional[Any] = None

if TRANSFORMERS_AVAILABLE:
    print(f"Loading HarvestIQ AI Vision Engine on device: {DEVICE}...")
    try:
        processor = AutoImageProcessor.from_pretrained(MODEL_ID)
        model = AutoModelForImageClassification.from_pretrained(MODEL_ID)

        if os.path.exists("model.pth"):
            state_dict = torch.load("model.pth", map_location=DEVICE)
            try:
                model.load_state_dict(state_dict)
                print("Local model weights loaded successfully from model.pth.")
            except Exception as weight_err:
                print("Skipping incompatible model.pth weights:", repr(weight_err))

        model.to(DEVICE)
        model.eval()
        print("Local vision model loaded successfully.")
    except Exception as error:
        print("Local model initialization failed:", repr(error))
        processor = None
        model = None


def normalize_lang(language: Optional[str]) -> str:
    val = (language or "").strip().lower()
    if val.startswith("bn") or "bengali" in val or "bangla" in val or "বাংলা" in val:
        return "bn"
    if val.startswith("hi") or "hindi" in val or "हिन्दी" in val or "हिंदी" in val:
        return "hi"
    return "en"


LANG_DISPLAY_NAMES = {
    "en": "English",
    "hi": "Hindi (हिन्दी)",
    "bn": "Bengali (বাংলা)",
}


# =========================================================
# 3. GEMINI DIAGNOSIS, TRANSLATION & ENRICHMENT HELPERS
# =========================================================


def diagnose_with_gemini(
    image_bytes: bytes,
    mime_type: str = "image/jpeg",
    language: str = "en",
) -> Optional[Dict[str, Any]]:
    if not ai_clients:
        return None

    lang = normalize_lang(language)
    lang_label = LANG_DISPLAY_NAMES[lang]

    prompt = f"""
You are an expert plant pathologist and botanist.

Analyze the uploaded image.

Write ALL human-readable text values in clear, natural {lang_label}, while keeping the exact English JSON keys.

Strict rules for unknown, unclear, or non-leaf images:
- If the image is NOT a plant, crop, tree, or leaf (for example, a person, gadget, room, animal, document, or unrelated object), set:
  "plantName": localized "Not a Plant Leaf",
  "conditionName": localized "Unrecognized Specimen",
  "healthStatus": "Inconclusive",
  "pathogenType": "None",
  "confidenceScore": 0.0,
  "severityRating": "None",
  "diseaseRegions": []
- If the leaf is too blurry, dark, or ambiguous to identify reliably, set "healthStatus": "Inconclusive", "confidenceScore": 0.0, "severityRating": "None", and "diseaseRegions": []. Do not guess a random crop or invent a disease.
- Do not confuse healthy foliage with infected foliage. When healthy, set "healthStatus": "Healthy" and "diseaseRegions": [].
- When "healthStatus" is "Infected", identify up to 4 visible lesion/spot regions on the leaf and return their normalized bounding boxes (0.0 to 1.0 relative to image width and height) in "diseaseRegions", e.g.:
  {{"x": 0.22, "y": 0.30, "width": 0.18, "height": 0.20, "label": "Lesion"}}

Return ONLY a raw JSON object with this exact structure:

{{
  "plantName": "Common plant/tree name",
  "conditionName": "Specific disease or health status",
  "healthStatus": "Healthy, Infected, or Inconclusive",
  "pathogenType": "Fungal, Bacterial, Viral, Pest, Nutritional, or None",
  "confidenceScore": 95.0,
  "severityRating": "None or Mild or Moderate or Severe",
  "diseaseRegions": [
    {{"x": 0.2, "y": 0.25, "width": 0.15, "height": 0.15, "label": "Spot"}}
  ],
  "symptoms": ["Detailed visual symptom 1", "Detailed visual symptom 2", "Detailed visual symptom 3"],
  "causes": ["Pathogen name or abiotic root cause 1", "Cause 2"],
  "treatments": ["Immediate chemical/physical action 1", "Action 2", "Action 3"],
  "organicRemedies": ["Organic/eco-friendly remedy 1", "Remedy 2"],
  "preventions": ["Long-term prevention protocol 1", "Protocol 2", "Protocol 3"]
}}
"""
    try:
        image_part = types.Part.from_bytes(
            data=image_bytes,
            mime_type=mime_type or "image/jpeg",
        )
        raw_text = _generate_with_failover([prompt, image_part])
        if not raw_text:
            return None
        parsed = json.loads(raw_text)
        if not isinstance(parsed.get("diseaseRegions"), list):
            parsed["diseaseRegions"] = []
        return parsed
    except Exception as err:
        print(f"Gemini Universal Diagnostics Error: {err}")
        return None


def enrich_local_prediction(
    plant: str,
    disease: str,
    is_healthy: bool,
    language: str = "en",
) -> Dict[str, Any]:
    lang = normalize_lang(language)
    lang_label = LANG_DISPLAY_NAMES[lang]

    if is_healthy:
        if lang == "bn":
            return {
                "symptoms": [
                    "পাতার কলা স্বাভাবিক সতেজ, ক্লোরোফিলের বণ্টন সুষম এবং কিনারা সুস্থ রয়েছে।"
                ],
                "causes": [
                    "পর্যাপ্ত আলো, মাটিতে সুষম আর্দ্রতা এবং সঠিক পুষ্টি।"
                ],
                "treatments": [
                    "নিয়মিত জলসেচ এবং সুষম এন-পি-কে (N-P-K) সার প্রয়োগ বজায় রাখুন।"
                ],
                "organicRemedies": [
                    "কম্পোস্ট টি বা সামুদ্রিক কেল্প স্প্রে জৈব উদ্দীপক হিসেবে ব্যবহার করতে পারেন।"
                ],
                "preventions": [
                    "নিয়মিত পাতা পরীক্ষা করুন এবং গাছের গোড়া আগাছামুক্ত রাখুন।"
                ],
            }
        if lang == "hi":
            return {
                "symptoms": [
                    "पत्ती के ऊतक सामान्य और ताज़ा हैं, क्लोरोफिल का वितरण संतुलित है और किनारे स्वस्थ हैं।"
                ],
                "causes": [
                    "पर्याप्त धूप, मिट्टी में संतुलित नमी और उचित पोषण।"
                ],
                "treatments": [
                    "नियमित सिंचाई और संतुलित एन-पी-के (N-P-K) उर्वरक चक्र जारी रखें।"
                ],
                "organicRemedies": [
                    "जैविक वृद्धि के लिए कम्पोस्ट टी या समुद्री शैवाल (सी-केल्प) स्प्रे का उपयोग करें।"
                ],
                "preventions": [
                    "कीटों के लिए पत्तियों की नियमित जांच करें और पौधे के आसपास खरपतवार न होने दें।"
                ],
            }
        return {
            "symptoms": [
                "Leaf tissue exhibits normal turgor, uniform chlorophyll distribution, and healthy blade margins."
            ],
            "causes": [
                "Adequate light intensity, balanced soil hydration, and optimal nutrition."
            ],
            "treatments": [
                "Continue standard irrigation and balanced seasonal N-P-K feeding cycles."
            ],
            "organicRemedies": [
                "Apply compost tea or foliar sea-kelp spray as an organic growth enhancer."
            ],
            "preventions": [
                "Routinely inspect foliage for pest introduction and keep tree basins weed-free."
            ],
        }

    if ai_clients:
        prompt = f"""
You are an expert agricultural scientist.

Provide a practical treatment prescription for:

Plant: {plant}
Detected condition: {disease}

Write every string value in natural {lang_label}, keeping the exact English JSON keys.

Strictly return JSON with these keys:

{{
  "symptoms": ["3 bullet items"],
  "causes": ["2 root causes"],
  "treatments": ["3 actionable treatments"],
  "organicRemedies": ["2 organic cures"],
  "preventions": ["3 preventive steps"]
}}
"""
        try:
            raw_text = _generate_with_failover(prompt)
            if raw_text:
                return json.loads(raw_text)
        except Exception as err:
            print(f"Gemini Enrichment Error: {err}")

    if lang == "bn":
        return {
            "symptoms": [
                "পাতায় দাগ, শুকিয়ে যাওয়া ক্ষত বা কিনারায় হলুদাভাব দেখা যাচ্ছে।"
            ],
            "causes": [
                "আর্দ্রতা ও পাতার ভেজা ভাবের কারণে ছত্রাক বা জীবাণুর সংক্রমণ।"
            ],
            "treatments": [
                "আক্রান্ত পাতা বা ডাল ছাঁটাই করুন এবং অনুমোদিত কপার হাইড্রোক্সাইড বা ছত্রাকনাশক ব্যবহার করুন।"
            ],
            "organicRemedies": [
                "০.৫% কোল্ড-প্রেসড নিম তেল বা পটাশিয়াম বাইকার্বোনেট স্প্রে করুন।"
            ],
            "preventions": [
                "ড্রিপ ইরিগেশন ব্যবহার করুন এবং গাছে পর্যাপ্ত বায়ু চলাচলের জায়গা রাখুন।"
            ],
        }

    if lang == "hi":
        return {
            "symptoms": [
                "पत्तियों पर धब्बे, सूखे घाव या किनारों पर पीलापन दिखाई दे रहा है।"
            ],
            "causes": [
                "नमी और पत्तियों के गीले रहने के कारण फफूंद या जीवाणु संक्रमण।"
            ],
            "treatments": [
                "प्रभावित पत्तियों या टहनियों की छंटाई करें और अनुमोदित कॉपर हाइड्रॉक्साइड या फफूंदनाशक का छिड़काव करें।"
            ],
            "organicRemedies": [
                "0.5% कोल्ड-प्रेस्ड नीम तेल या पोटैशियम बाइकार्बोनेट घोल का छिड़काव करें।"
            ],
            "preventions": [
                "ड्रिप सिंचाई अपनाएं और हवा के संचार के लिए पौधों के बीच उचित दूरी रखें।"
            ],
        }

    return {
        "symptoms": [
            "Visible lesions, necrotic leaf spots, or chlorotic foliage margins."
        ],
        "causes": [
            "Fungal spore incubation accelerated by moisture and leaf humidity."
        ],
        "treatments": [
            "Prune affected branches. Apply registered copper hydroxide or systemic fungicide."
        ],
        "organicRemedies": [
            "Spray cold-pressed emulsified neem oil (0.5%) or potassium bicarbonate."
        ],
        "preventions": [
            "Transition to drip irrigation; maintain canopy spacing for optimal air circulation."
        ],
    }


def _inconclusive_fallback(lang: str) -> Dict[str, Any]:
    if lang == "bn":
        return {
            "plantName": "অশনাক্ত উদ্ভিদ / নমুনা",
            "conditionName": "নমুনাটি মডেলের আওতার বাইরে",
            "healthStatus": "Inconclusive",
            "pathogenType": "None",
            "confidenceScore": 0.0,
            "severityRating": "None",
            "diseaseRegions": [],
            "symptoms": [
                "ছবিটি কোনো উদ্ভিদের পাতা হিসেবে স্পষ্টভাবে শনাক্ত করা যায়নি।"
            ],
            "causes": [
                "নমুনাটি পাতা নয় অথবা ছবিটি অস্পষ্ট ও ডায়াগনসিস পরিষেবা অনুপলব্ধ।"
            ],
            "treatments": [
                "স্পষ্ট আলোয় পুরো পাতা ও দৃশ্যমান লক্ষণসহ অন্য একটি ছবি দিয়ে চেষ্টা করুন।"
            ],
            "organicRemedies": [
                "নির্ভরযোগ্য রোগ নির্ণয় ছাড়া কোনো চিকিৎসা পরামর্শ দেওয়া সম্ভব নয়।"
            ],
            "preventions": [
                "স্বাভাবিক প্রাকৃতিক আলোয় পাতাটি মাঝখানে রেখে ছবি তুলুন।"
            ],
        }

    if lang == "hi":
        return {
            "plantName": "अज्ञात पौधा / नमूना",
            "conditionName": "अस्पष्ट या अमान्य नमूना",
            "healthStatus": "Inconclusive",
            "pathogenType": "None",
            "confidenceScore": 0.0,
            "severityRating": "None",
            "diseaseRegions": [],
            "symptoms": [
                "अपलोड की गई छवि को पौधे की पत्ती के रूप में स्पष्ट रूप से पहचाना नहीं जा सका।"
            ],
            "causes": [
                "छवि पत्ती की नहीं है या धुंधली है, अथवा डायग्नोसिस सेवा उपलब्ध नहीं है।"
            ],
            "treatments": [
                "स्पष्ट रोशनी में पूरी पत्ती और लक्षणों की दूसरी स्पष्ट तस्वीर अपलोड करें।"
            ],
            "organicRemedies": [
                "सटीक पहचान के बिना उपचार की सिफारिश उपलब्ध नहीं है।"
            ],
            "preventions": [
                "प्राकृतिक रोशनी में पत्ती को केंद्र में रखकर फोटो लें।"
            ],
        }

    return {
        "plantName": "Unrecognized Specimen",
        "conditionName": "Specimen Out of Model Scope",
        "healthStatus": "Inconclusive",
        "pathogenType": "None",
        "confidenceScore": 0.0,
        "severityRating": "None",
        "diseaseRegions": [],
        "symptoms": [
            "The uploaded image could not be reliably identified as a plant leaf."
        ],
        "causes": [
            "The image may not show foliage, is too blurry, or diagnosis services are unavailable."
        ],
        "treatments": [
            "Upload a clear close-up photo showing the leaf blade and visible symptoms."
        ],
        "organicRemedies": [
            "No treatment recommendation is available without a reliable diagnosis."
        ],
        "preventions": [
            "Ensure leaves are centered under clear natural lighting."
        ],
    }


# =========================================================
# 4. DIAGNOSIS & POST-REPORT TRANSLATION ENDPOINTS
# =========================================================


@app.post("/api/diagnose")
async def diagnose_leaf(
    leafImage: UploadFile = File(...),
    language: str = Form("en"),
):
    lang = normalize_lang(language)

    if not leafImage.content_type or not leafImage.content_type.startswith("image/"):
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is not a valid image.",
        )

    image_bytes = await leafImage.read()
    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded image is empty.",
        )

    try:
        pil_image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Unable to read the uploaded image.",
        )

    # Step 1: Universal Gemini diagnosis first (handles all crops, unknown images, and lesion boxes)
    if ai_clients:
        print("Routing specimen to Gemini Universal Diagnostician first...")
        gemini_result = diagnose_with_gemini(
            image_bytes,
            leafImage.content_type,
            language=lang,
        )
        if gemini_result:
            return JSONResponse(content=gemini_result)

    # Step 2: Local Vision Transformer fallback when Gemini is unavailable/fails
    if model is not None and processor is not None:
        try:
            inputs = processor(images=pil_image, return_tensors="pt").to(DEVICE)

            with torch.no_grad():
                outputs = model(**inputs)
                probs = torch.nn.functional.softmax(outputs.logits[0], dim=0)
                confidence, predicted_idx = torch.max(probs, dim=0)

            raw_label = model.config.id2label[predicted_idx.item()]
            conf_percentage = round(confidence.item() * 100, 1)

            print(f"Fallback local prediction: {raw_label} | Confidence: {conf_percentage}%")

            if raw_label.strip().lower() != "invalid" and conf_percentage >= 85.0:
                parts = raw_label.split("___")
                plant_name = parts[0].replace("_", " ").title()
                disease_name = (
                    parts[1].replace("_", " ").title()
                    if len(parts) > 1
                    else "Healthy"
                )
                is_healthy = "healthy" in disease_name.lower()

                enriched = enrich_local_prediction(
                    plant_name,
                    disease_name,
                    is_healthy,
                    language=lang,
                )

                return JSONResponse(
                    content={
                        "plantName": plant_name,
                        "conditionName": disease_name,
                        "healthStatus": "Healthy" if is_healthy else "Infected",
                        "pathogenType": "None" if is_healthy else "Fungal/Bacterial",
                        "confidenceScore": conf_percentage,
                        "severityRating": (
                            "None"
                            if is_healthy
                            else ("Severe" if conf_percentage > 85 else "Moderate")
                        ),
                        "diseaseRegions": (
                            []
                            if is_healthy
                            else [{"x": 0.25, "y": 0.25, "width": 0.5, "height": 0.5, "label": disease_name}]
                        ),
                        "symptoms": enriched.get("symptoms", []),
                        "causes": enriched.get("causes", []),
                        "treatments": enriched.get("treatments", []),
                        "organicRemedies": enriched.get("organicRemedies", []),
                        "preventions": enriched.get("preventions", []),
                    }
                )
        except Exception as err:
            print("Local model fallback error:", err)

    # Step 3: Final fallback response for unknown/unrecognized images
    return JSONResponse(content=_inconclusive_fallback(lang))


class TranslateReportRequest(BaseModel):
    report: Dict[str, Any]
    target_language: str = "en"


@app.post("/api/translate-report")
async def translate_report(payload: TranslateReportRequest):
    target_lang = normalize_lang(payload.target_language)
    report_data = payload.report or {}

    if not ai_clients:
        print("Translate skipped: no Gemini clients configured.")
        return JSONResponse(content=report_data)

    target_label = LANG_DISPLAY_NAMES[target_lang]
    script_rule = (
        "Every string value in plantName, conditionName, healthStatus, pathogenType, severityRating, symptoms, causes, treatments, organicRemedies, preventions, and diseaseRegions[].label MUST be written in Bengali script (বাংলা). Do NOT leave sentences or headings in English."
        if target_lang == "bn"
        else f"Every human-readable string value MUST be written in {target_label}."
    )

    prompt = f"""
Translate the following JSON plant pathology report into {target_label}.

{script_rule}

Rules:
- Keep the exact JSON keys and structure unchanged.
- Keep numbers (confidenceScore, x, y, width, height) unchanged.
- Do not re-analyze an image or add extra commentary outside the JSON object.
- Return ONLY raw JSON.

Input JSON:
{json.dumps(report_data, ensure_ascii=False)}
"""
    raw_text = _generate_with_failover(prompt)
    if not raw_text:
        print("Translate failed: empty response from Gemini failover.")
        return JSONResponse(content=report_data)

    try:
        cleaned = raw_text.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.split("\n", 1)[-1]
            if cleaned.endswith("```"):
                cleaned = cleaned.rsplit("```", 1)[0]
        translated = json.loads(cleaned.strip())
        if not isinstance(translated, dict):
            return JSONResponse(content=report_data)
        if not isinstance(translated.get("diseaseRegions"), list):
            translated["diseaseRegions"] = report_data.get("diseaseRegions", [])
        return JSONResponse(content=translated)
    except Exception as err:
        print(f"Report translation parse error: {err} | Raw: {raw_text[:300]}")
        return JSONResponse(content=report_data)


# =========================================================
# 5. SERVE FRONTEND
# =========================================================

app.mount("/", StaticFiles(directory="public", html=True), name="public")


# =========================================================
# 6. START SERVER
# =========================================================

if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("server:app", host="0.0.0.0", port=port, reload=False)
