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
                model="gemini-2.5-flash",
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
    return "bn" if language and str(language).strip().lower().startswith("bn") else "en"


# =========================================================
# 3. GEMINI DIAGNOSIS & ENRICHMENT HELPERS
# =========================================================

def diagnose_with_gemini(
    image_bytes: bytes,
    mime_type: str = "image/jpeg",
    language: str = "en",
) -> Optional[Dict[str, Any]]:
    if not ai_clients:
        return None

    lang = normalize_lang(language)
    lang_instruction = (
        "Write ALL text values in clear, natural Bengali (বাংলা), while keeping the exact English JSON keys."
        if lang == "bn"
        else "Write ALL text values in clear English, keeping the exact JSON keys."
    )

    prompt = f"""
You are an expert plant pathologist and botanist.

Analyze the uploaded leaf image from any tree, agricultural
crop, fruit, or plant.

Identify the host plant and diagnose any visible pathology,
pests, nutritional deficiencies, or healthy condition.

{lang_instruction}

Important:
- Do not invent a disease if visual evidence is insufficient.
- Do not confuse healthy foliage with infected foliage.
- If the image is not a recognizable plant leaf, return
  an inconclusive result.
- Provide practical and scientifically responsible advice.
- Do not claim certainty based only on an unclear image.

Return ONLY a raw JSON object with this exact structure:

{{
  "plantName": "Common plant/tree name",
  "conditionName": "Specific disease or health status",
  "healthStatus": "Healthy, Infected, or Inconclusive",
  "pathogenType": "Fungal, Bacterial, Viral, Pest, Nutritional, or None",
  "confidenceScore": 95.0,
  "severityRating": "None or Mild or Moderate or Severe",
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
        return json.loads(raw_text)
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
        lang_rule = (
            "Write every string value in natural Bengali (বাংলা), keeping the exact English JSON keys."
            if lang == "bn"
            else "Write every string value in clear English, keeping the exact English JSON keys."
        )
        prompt = f"""
You are an expert agricultural scientist.

Provide a practical treatment prescription for:

Plant: {plant}
Detected condition: {disease}

{lang_rule}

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


# =========================================================
# 4. DIAGNOSIS ENDPOINT (GEMINI FIRST, LOCAL MODEL FALLBACK)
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
            detail="আপলোড করা ফাইলটি বৈধ ছবি নয়।" if lang == "bn" else "The uploaded file is not a valid image.",
        )

    image_bytes = await leafImage.read()
    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="আপলোড করা ছবিটি খালি।" if lang == "bn" else "Uploaded image is empty.",
        )

    try:
        pil_image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="আপলোড করা ছবিটি পড়া যাচ্ছে না।" if lang == "bn" else "Unable to read the uploaded image.",
        )

    # Step 1: Universal Gemini diagnosis first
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
                        "symptoms": enriched.get("symptoms", []),
                        "causes": enriched.get("causes", []),
                        "treatments": enriched.get("treatments", []),
                        "organicRemedies": enriched.get("organicRemedies", []),
                        "preventions": enriched.get("preventions", []),
                    }
                )
        except Exception as err:
            print("Local model fallback error:", err)

    # Step 3: Final fallback response
    if lang == "bn":
        return JSONResponse(
            content={
                "plantName": "অশনাক্ত উদ্ভিদ / নমুনা",
                "conditionName": "নমুনাটি মডেলের আওতার বাইরে",
                "healthStatus": "Inconclusive",
                "pathogenType": "None",
                "confidenceScore": 0.0,
                "severityRating": "None",
                "symptoms": [
                    "স্থানীয় মডেল বা জেমিনি এই নমুনাটি শনাক্ত করতে পারেনি।"
                ],
                "causes": [
                    "নমুনাটি অসমর্থিত হতে পারে অথবা ডায়াগনসিস পরিষেবা সাময়িকভাবে অনুপলব্ধ।"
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
        )

    return JSONResponse(
        content={
            "plantName": "Unrecognized Tree / Specimen",
            "conditionName": "Specimen Out of Model Scope",
            "healthStatus": "Inconclusive",
            "pathogenType": "None",
            "confidenceScore": 0.0,
            "severityRating": "None",
            "symptoms": [
                "The uploaded specimen could not be classified by the local model or Gemini."
            ],
            "causes": [
                "The specimen may be unsupported or the diagnosis services may be unavailable."
            ],
            "treatments": [
                "Try another clear image showing the entire leaf and its visible symptoms."
            ],
            "organicRemedies": [
                "No treatment recommendation is available without a reliable diagnosis."
            ],
            "preventions": [
                "Ensure leaves are centered under clear natural lighting."
            ],
        }
    )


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
