import os
from dotenv import load_dotenv 
load_dotenv() 

import psycopg2 # CHANGE: Import PostgreSQL library
from fastapi import FastAPI, Depends, HTTPException # Added HTTPException
from fastapi.responses import StreamingResponse 
from pydantic import BaseModel 
from fastapi_clerk_auth import ClerkConfig, ClerkHTTPBearer, HTTPAuthorizationCredentials 
from openai import OpenAI  
from fastapi.middleware.cors import CORSMiddleware
# REMOVED: from pathlib import Path 
# REMOVED: from fastapi.staticfiles import StaticFiles

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # allow all origins for local dev
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 3. Ensure the JWKS URL is loaded safely
jwks_url = os.getenv("CLERK_JWKS_URL")
if not jwks_url:
    raise ValueError("CLERK_JWKS_URL environment variable is missing!")

clerk_config = ClerkConfig(jwks_url=jwks_url)
clerk_guard = ClerkHTTPBearer(clerk_config)

# --- NEW DATABASE CONNECTION SETUP ---
DATABASE_URL = os.getenv("DATABASE_URL") # Get connection string from .env or Vercel ENV
if not DATABASE_URL:
    # Warning for local dev, Vercel will handle the environment injection
    print("WARNING: DATABASE_URL environment variable is missing!")

def get_db_conn():
    """Establishes a connection to PostgreSQL using the DATABASE_URL."""
    if not DATABASE_URL:
        # Raise a proper error if the function is called without a database configured
        raise RuntimeError("DATABASE_URL is not configured.")
    # Note: Psycopg2 uses %s placeholders for parameter substitution in queries.
    return psycopg2.connect(DATABASE_URL)

def create_db():
    """Initializes the database schema if it doesn't exist."""
    if not DATABASE_URL:
        return 

    conn = None
    try:
        conn = get_db_conn()
        cursor = conn.cursor()
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS visits (
                id SERIAL PRIMARY KEY, 
                user_id TEXT,
                patient_name TEXT,
                visit_date TEXT,
                notes TEXT,
                summary TEXT
            )
        """)
        conn.commit()
    except Exception as e:
        print(f"Error creating database table: {e}")
    finally:
        if conn:
            conn.close()

create_db()


class Visit(BaseModel):
    patient_name: str
    date_of_visit: str
    notes: str
    template: str
    tone: str

class SaveVisit(BaseModel):
    patient_name: str
    visit_date: str
    notes: str
    summary: str

def build_prompt(visit: Visit) -> str:

    TEMPLATE_MAP = {
        "standard": "Write a standard medical visit summary with assessment and follow-up.",
        "diagnostic": "Create a diagnostic plan with differential diagnoses, tests, and follow-up.",
        "patient_letter": "Write a simple, friendly letter explaining the visit and next steps.",
        "billing": "Create a detailed medical billing summary including CPT-like procedures.",
        "insurance": "Write a formal insurance summary explaining medical necessity and findings.",
        "post_op": "Write post-operative instructions including medications, red flags, follow-up schedule.",
        "custom": visit.notes  # doctor uses notes as template if 'custom'
    }

    TONE_MAP = {
        "professional": "Use a formal, professional medical tone.",
        "friendly": "Use a warm, compassionate, friendly tone.",
        "legal": "Use a strict legal and insurance-oriented tone.",
        "concise": "Write extremely concisely with minimal words.",
        "academic": "Write in a detailed academic tone with high-level clinical detail."
    }

    return f"""
You are a medical documentation assistant.

Patient name: {visit.patient_name}
Date of visit: {visit.date_of_visit}

Doctor's notes:
{visit.notes}

Task: {TEMPLATE_MAP.get(visit.template, TEMPLATE_MAP["standard"])}

Tone: {TONE_MAP.get(visit.tone, TONE_MAP["professional"])}

Write a clean, structured output appropriate for the template.
### Summary of visit for the doctor's records
### Next steps for the doctor
### Draft of email to patient in patient-friendly language
"""

@app.post("/api")
def consultation_summary(
    visit: Visit,
    creds: HTTPAuthorizationCredentials = Depends(clerk_guard),
):
    user_id = creds.decoded["sub"] 
    client = OpenAI()

    prompt_text = build_prompt(visit)

    prompt = [
        {"role": "system", "content": "You are a helpful medical assistant."},
        {"role": "user", "content": prompt_text},
    ]

    stream = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=prompt,
        stream=True,
    )

    def event_stream():
        for chunk in stream:
            text = chunk.choices[0].delta.content
            if text:
                lines = text.split("\n")
                for line in lines[:-1]:
                    yield f"data: {line}\n\n"
                    yield "data:  \n"
                yield f"data: {lines[-1]}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")

@app.post("/api/save-summary")
def save_summary(
    data: SaveVisit,
    creds: HTTPAuthorizationCredentials = Depends(clerk_guard)
):
    user_id = creds.decoded["sub"]

    conn = None
    try:
        conn = get_db_conn()
        cursor = conn.cursor()
        # CHANGE: Parameter substitution to %s for PostgreSQL
        cursor.execute("""
            INSERT INTO visits (user_id, patient_name, visit_date, notes, summary)
            VALUES (%s, %s, %s, %s, %s) 
        """, (user_id, data.patient_name, data.visit_date, data.notes, data.summary))
        conn.commit()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database save failed: {str(e)}")
    finally:
        if conn:
            conn.close()

    return {"status": "saved"}


# -----------------------
# 3) List Visits
# -----------------------
@app.get("/api/visits")
def list_visits(
    creds: HTTPAuthorizationCredentials = Depends(clerk_guard)
):
    user_id = creds.decoded["sub"]

    conn = None
    try:
        conn = get_db_conn()
        cursor = conn.cursor()
        # CHANGE: Parameter substitution to %s for PostgreSQL
        cursor.execute("""
            SELECT id, patient_name, visit_date 
            FROM visits WHERE user_id = %s
            ORDER BY id DESC
        """, (user_id,))
        rows = cursor.fetchall()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database query failed: {str(e)}")
    finally:
        if conn:
            conn.close()

    return [{"id": r[0], "patient_name": r[1], "visit_date": r[2]} for r in rows]


# -----------------------
# 4) Single Visit Details
# -----------------------
@app.get("/api/visits/{visit_id}")
def get_visit(
    visit_id: int,
    creds: HTTPAuthorizationCredentials = Depends(clerk_guard)
):
    user_id = creds.decoded["sub"]

    conn = None
    row = None
    try:
        conn = get_db_conn()
        cursor = conn.cursor()
        # CHANGE: Parameter substitution to %s for PostgreSQL
        cursor.execute("""
            SELECT patient_name, visit_date, notes, summary 
            FROM visits WHERE id = %s AND user_id = %s
        """, (visit_id, user_id))
        row = cursor.fetchone()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database query failed: {str(e)}")
    finally:
        if conn:
            conn.close()

    if not row:
        raise HTTPException(status_code=404, detail="Visit not found or unauthorized")

    return {
        "patient_name": row[0],
        "visit_date": row[1],
        "notes": row[2],
        "summary": row[3],
    }


# -----------------------
# 5) Delete Visit
# -----------------------
@app.delete("/api/visits/{visit_id}")
def delete_visit(
    visit_id: int,
    creds: HTTPAuthorizationCredentials = Depends(clerk_guard)
):
    user_id = creds.decoded["sub"]

    conn = None
    try:
        conn = get_db_conn()
        cursor = conn.cursor()
        # CHANGE: Parameter substitution to %s for PostgreSQL
        cursor.execute("""
            DELETE FROM visits WHERE id = %s AND user_id = %s
        """, (visit_id, user_id))
        conn.commit()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database delete failed: {str(e)}")
    finally:
        if conn:
            conn.close()

    return {"status": "deleted"}